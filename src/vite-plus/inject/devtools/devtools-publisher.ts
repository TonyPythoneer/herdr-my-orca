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

function treePayload(collector: DevtoolsCollector) {
  const tree = collector.snapshot();
  published.remember(tree);
  return { at: Date.now(), tree };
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

function applyAction(
  collector: DevtoolsCollector,
  actions: DevtoolsActions,
  { name, args }: BridgeAction,
): boolean {
  if (name === "closed") return false;
  if (name === "highlight" && isReference(args[0]))
    actions.highlight(published.resolve(args[0], collector.snapshot()));
  else if (name === "setPicking") {
    collector.setPicking(args[0] === true);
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

export async function startDevtoolsPublisher(
  bridge: string,
  collector: DevtoolsCollector,
  actions: DevtoolsActions,
): Promise<void> {
  stopDevtoolsPublisher();
  const writeMain = jsonWriter(`${bridge}/main.json`);
  const writeTree = jsonWriter(`${bridge}/tree.json`);
  const writeExtras = jsonWriter(`${bridge}/extras.json`);
  const actionsPath = `${bridge}/actions.json`;
  let bridgeAt = Date.now();
  let lastApplied = highestSeq(actionsOf(await readJson(actionsPath)));
  let stopped = false;
  let snapshotTimer: BridgeTask | undefined;

  function stop(): void {
    if (stopped) return;
    stopped = true;
    tick.cancel();
    snapshotTimer?.cancel();
    watcher.cancel();
    for (const unsubscribe of unsubscribers) unsubscribe();
    resetInspection(collector, actions);
    if (running === stop) running = undefined;
  }

  function pushSnapshot(): void {
    if (stopped || snapshotTimer !== undefined) return;
    snapshotTimer = bridgeAfter(SNAPSHOT_THROTTLE_MS, () => {
      snapshotTimer = undefined;
      actions.rescueStuckViews?.();
      writeTree(() => treePayload(collector)).catch(reportError("Orca DevTools tree"));
      writeExtras(extrasPayload).catch(reportError("Orca DevTools extras"));
    });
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
