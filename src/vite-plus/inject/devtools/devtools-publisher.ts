import { layout, settings, window as appWindow } from "herdr";
import {
  getConsoleEntries,
  subscribeConsoleEntries,
} from "@/vite-plus/inject/observability/console-capture";
import {
  getObservationRecording,
  subscribeObservationRecording,
} from "@/vite-plus/inject/observability/recorder";
import type { ComponentTreeNodeReference } from "@/vite-plus/inject/observability/component-tree";
import { inspectSharedStates } from "@/vite-plus/inject/observability/shared-state-inspection";
import { publishedTrees } from "@/vite-plus/inject/devtools/devtools-reference";
import type {
  DevtoolsActions,
  DevtoolsCollector,
} from "@/vite-plus/inject/devtools/native-devtools";
import {
  actionsOf,
  BRIDGE_EVENT_LIMIT,
  BRIDGE_STALE_MS,
  BRIDGE_TICK_MS,
  fieldOf,
  bridgeAfter,
  bridgeEvery,
  type BridgeTask,
  highestSeq,
  jsonWriter,
  readJson,
  reportError,
  SNAPSHOT_THROTTLE_MS,
  timestampOf,
  watchFolderLoop,
  type BridgeAction,
} from "@/vite-plus/inject/devtools/devtools-bridge";

const ACTION_NAMES: readonly string[] = [
  "setOverride",
  "clearOverrides",
  "openInEditor",
  "setSharedState",
  "highlight",
  "clearHighlights",
  "refreshTargets",
  "rescueStuckViews",
  "clearPickHighlight",
  "outlineLayout",
];

let running: (() => void) | undefined;

export function stopDevtoolsPublisher(): void {
  running?.();
}

const published = publishedTrees();

function treePayload(collector: DevtoolsCollector, actions: DevtoolsActions) {
  const tree = collector.snapshot();
  published.remember(tree);
  return { at: Date.now(), tree, pick: actions.lastPick?.() };
}

function recentRecording() {
  const recording = getObservationRecording();
  return { ...recording, events: recording.events.slice(-BRIDGE_EVENT_LIMIT) };
}

function extrasPayload() {
  return {
    at: Date.now(),
    console: getConsoleEntries(),
    recording: recentRecording(),
    layout: layout(),
    state: inspectSharedStates(),
    settings: settings(),
    window: appWindow(),
  };
}

function isReference(value: unknown): value is ComponentTreeNodeReference {
  return (
    typeof fieldOf(value, "runtimeInstanceId") === "number" &&
    typeof fieldOf(value, "renderId") === "number" &&
    typeof fieldOf(value, "nodeId") === "number"
  );
}

export function applyAction(
  collector: DevtoolsCollector,
  actions: DevtoolsActions,
  { name, args }: BridgeAction,
): boolean {
  if (name === "closed") return false;
  if (name === "highlight") {
    if (isReference(args[0])) actions.highlight(published.resolve(args[0], collector.snapshot()));
  } else if (name === "setPicking") {
    const enabled = args[0] === true;
    if (collector.snapshot().picker.enabled === enabled) return true;
    collector.setPicking(enabled);
    actions.refreshTargets();
  } else if (name === "setRecording") collector.setRecording(args[0] === true);
  else if (ACTION_NAMES.includes(name)) {
    const handler: unknown = Reflect.get(actions, name);
    if (typeof handler === "function") Reflect.apply(handler, actions, args);
  }
  return true;
}

function resetInspection(collector: DevtoolsCollector, actions: DevtoolsActions): void {
  collector.setPicking(false);
  collector.setRecording(false);
  actions.clearHighlights();
}

function snapshotScheduler(
  bridge: string,
  collector: DevtoolsCollector,
  actions: DevtoolsActions,
): BridgeTask & { push(): void } {
  const writeTree = jsonWriter(`${bridge}/tree.json`);
  const writeExtras = jsonWriter(`${bridge}/extras.json`);
  let timer: BridgeTask | undefined;
  let armedAt = 0;
  return {
    push() {
      if (timer && Date.now() - armedAt < BRIDGE_TICK_MS * 2) return;
      timer?.cancel();
      armedAt = Date.now();
      timer = bridgeAfter(SNAPSHOT_THROTTLE_MS, () => {
        timer = undefined;
        actions.rescueStuckViews?.();
        writeTree(() => treePayload(collector, actions)).catch(reportError("Orca DevTools tree"));
        writeExtras(extrasPayload).catch(reportError("Orca DevTools extras"));
      });
    },
    cancel() {
      timer?.cancel();
    },
  };
}

export async function startDevtoolsPublisher(
  bridge: string,
  collector: DevtoolsCollector,
  actions: DevtoolsActions,
): Promise<void> {
  stopDevtoolsPublisher();
  const writeMain = jsonWriter(`${bridge}/main.json`);
  const actionsPath = `${bridge}/actions.json`;
  let bridgeAt = Date.now();
  let lastApplied = highestSeq(actionsOf(await readJson(actionsPath)));
  let stopped = false;
  const snapshots = snapshotScheduler(bridge, collector, actions);

  function stop(): void {
    if (stopped) return;
    stopped = true;
    tick.cancel();
    snapshots.cancel();
    watcher.cancel();
    for (const unsubscribe of unsubscribers) unsubscribe();
    resetInspection(collector, actions);
    if (running === stop) running = undefined;
  }

  function pushSnapshot(): void {
    if (!stopped) snapshots.push();
  }

  async function applyNewActions(): Promise<void> {
    for (const action of actionsOf(await readJson(actionsPath))) {
      if (stopped || action.seq <= lastApplied) continue;
      lastApplied = action.seq;
      if (!applyAction(collector, actions, action)) stop();
    }
  }

  async function checkBridge(): Promise<void> {
    bridgeAt = Math.max(bridgeAt, timestampOf(await readJson(`${bridge}/devtools.json`)));
    if (Date.now() - bridgeAt > BRIDGE_STALE_MS) stop();
  }

  function beat(): void {
    writeMain(() => ({ open: true, at: Date.now() })).catch(reportError("Orca DevTools heartbeat"));
    pushSnapshot();
    checkBridge().catch(reportError("Orca DevTools bridge check"));
    applyNewActions().catch(reportError("Orca DevTools actions"));
  }

  const unsubscribers = [
    collector.subscribe(pushSnapshot),
    subscribeConsoleEntries(pushSnapshot),
    subscribeObservationRecording(pushSnapshot),
  ];
  const watcher = watchFolderLoop(bridge, applyNewActions);
  const tick = bridgeEvery(BRIDGE_TICK_MS, beat);
  running = stop;
  beat();
}
