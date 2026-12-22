import { settings, window as appWindow } from "herdr";
import type { ComponentTreeNodeReference } from "@/devtools/services/component-tree";
import type { ObservationRecordingSnapshot } from "@/devtools/services/recorder";
import { publishedTrees } from "@/devtools/services/devtools-reference";
import type { DevtoolsStore } from "@/devtools/models/types";
import {
  actionsOf,
  BRIDGE_ALIVE_MS,
  BRIDGE_EVENT_LIMIT,
  BRIDGE_START_GRACE_MS,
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
} from "@/devtools/services/devtools-bridge";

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
let startGeneration = 0;

export function stopDevtoolsPublisher(): void {
  startGeneration += 1;
  running?.();
}

const published = publishedTrees();

function treePayload(store: DevtoolsStore) {
  const tree = store.collector.snapshot();
  published.remember(tree);
  return { at: Date.now(), tree, pick: store.actions.lastPick?.() };
}

function recentRecording(recording: ObservationRecordingSnapshot) {
  return { ...recording, events: recording.events.slice(-BRIDGE_EVENT_LIMIT) };
}

function extrasPayload(store: DevtoolsStore) {
  return {
    at: Date.now(),
    console: store.source.consoleEntries(),
    recording: recentRecording(store.source.recording()),
    layout: store.source.layout(),
    state: store.source.sharedState(),
    stateWrites: store.source.stateWrites(),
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

export function applyAction(store: DevtoolsStore, { name, args }: BridgeAction): boolean {
  const { collector, actions } = store;
  if (name === "closed") return false;
  if (name === "highlight") {
    if (isReference(args[0])) actions.highlight(published.resolve(args[0], collector.snapshot()));
  } else if (name === "setPicking") {
    const enabled = args[0] === true;
    if (collector.snapshot().picker.enabled === enabled) return true;
    collector.setPicking(enabled);
    if (actions.refreshPickTargets) actions.refreshPickTargets();
    else actions.refreshTargets();
    return true;
  } else if (name === "setRecording") collector.setRecording(args[0] === true);
  else if (ACTION_NAMES.includes(name)) {
    const handler: unknown = Reflect.get(actions, name);
    if (typeof handler === "function") Reflect.apply(handler, actions, args);
  }
  return true;
}

function resetInspection(store: DevtoolsStore): void {
  store.collector.setPicking(false);
  store.collector.setRecording(false);
  store.actions.clearHighlights();
}

function snapshotScheduler(
  bridge: string,
  store: DevtoolsStore,
): BridgeTask & { push(): void; pushPick(): void; clear(): void } {
  const writeTree = jsonWriter(`${bridge}/tree.json`);
  const writeExtras = jsonWriter(`${bridge}/extras.json`);
  let timer: BridgeTask | undefined;
  let armedAt = 0;
  return {
    pushPick() {
      writeTree(() => treePayload(store)).catch(reportError("Orca DevTools tree"));
    },
    push() {
      if (timer && Date.now() - armedAt < BRIDGE_TICK_MS * 2) return;
      timer?.cancel();
      armedAt = Date.now();
      timer = bridgeAfter(SNAPSHOT_THROTTLE_MS, () => {
        timer = undefined;
        store.actions.rescueStuckViews?.();
        writeTree(() => treePayload(store)).catch(reportError("Orca DevTools tree"));
        writeExtras(() => extrasPayload(store)).catch(reportError("Orca DevTools extras"));
      });
    },
    cancel() {
      timer?.cancel();
    },
    clear() {
      writeExtras(() => ({ at: Date.now() })).catch(reportError("Orca DevTools extras"));
    },
  };
}

type BridgeHeartbeat = { startedAt: number; bridgeAt: number; sawHeartbeat: boolean };

function newBridgeHeartbeat(): BridgeHeartbeat {
  const now = Date.now();
  return { startedAt: now, bridgeAt: now, sawHeartbeat: false };
}

function subscribeAll(store: DevtoolsStore, push: () => void): Array<() => void> {
  return [
    store.collector.subscribe(push),
    store.source.subscribeConsole(push),
    store.source.subscribeRecording(push),
    store.source.subscribeStateWrites(push),
  ];
}

function bridgeHeartbeatStale(state: BridgeHeartbeat, heartbeatAt: number): boolean {
  if (heartbeatAt > state.startedAt - BRIDGE_ALIVE_MS) {
    state.sawHeartbeat = true;
    state.bridgeAt = Math.max(state.bridgeAt, heartbeatAt);
  }
  const staleMs = state.sawHeartbeat ? BRIDGE_STALE_MS : BRIDGE_START_GRACE_MS;
  return Date.now() - state.bridgeAt > staleMs;
}

function pickChangeTracker(store: DevtoolsStore) {
  let lastPickSeq = store.actions.lastPick?.()?.seq ?? 0;
  let lastPicking = store.collector.snapshot().picker.enabled;
  return (): boolean => {
    const pickSeq = store.actions.lastPick?.()?.seq ?? 0;
    const picking = store.collector.snapshot().picker.enabled;
    if (pickSeq === lastPickSeq && picking === lastPicking) return false;
    lastPickSeq = pickSeq;
    lastPicking = picking;
    return true;
  };
}

export async function startDevtoolsPublisher(bridge: string, store: DevtoolsStore): Promise<void> {
  stopDevtoolsPublisher();
  const generation = startGeneration;
  const writeMain = jsonWriter(`${bridge}/main.json`);
  const actionsPath = `${bridge}/actions.json`;
  const heartbeat = newBridgeHeartbeat();
  let lastApplied = highestSeq(actionsOf(await readJson(actionsPath)));
  if (generation !== startGeneration) return;
  let stopped = false;
  const snapshots = snapshotScheduler(bridge, store);

  function stop(): void {
    if (stopped) return;
    stopped = true;
    tick.cancel();
    snapshots.cancel();
    snapshots.clear();
    watcher.cancel();
    for (const unsubscribe of unsubscribers) unsubscribe();
    resetInspection(store);
    if (running === stop) running = undefined;
  }

  const pickChanged = pickChangeTracker(store);
  let dirty = true;
  function pushSnapshot(): void {
    if (stopped) return;
    dirty = false;
    if (pickChanged()) snapshots.pushPick();
    snapshots.push();
  }

  async function applyNewActions(): Promise<void> {
    for (const action of actionsOf(await readJson(actionsPath))) {
      if (stopped || action.seq <= lastApplied) continue;
      lastApplied = action.seq;
      if (!applyAction(store, action)) stop();
    }
  }

  async function checkBridge(): Promise<void> {
    const heartbeatAt = timestampOf(await readJson(`${bridge}/devtools.json`));
    const stale = bridgeHeartbeatStale(heartbeat, heartbeatAt);
    if (stale) stop();
  }

  function beat(): void {
    writeMain(() => ({ open: true, at: Date.now() })).catch(reportError("Orca DevTools heartbeat"));
    if (dirty) pushSnapshot();
    checkBridge().catch(reportError("Orca DevTools bridge check"));
    applyNewActions().catch(reportError("Orca DevTools actions"));
  }

  const unsubscribers = subscribeAll(store, pushSnapshot);
  const watcher = watchFolderLoop(bridge, applyNewActions);
  const tick = bridgeEvery(BRIDGE_TICK_MS, beat);
  running = stop;
  beat();
}
