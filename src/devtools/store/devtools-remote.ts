import { run } from "herdr";
import type { ComponentTreeSnapshot } from "@/devtools/observability/component-tree";
import type { ConsoleEntry } from "@/devtools/observability/console-capture";
import type { StateInspection } from "@/devtools/observability/shared-state-inspection";
import type { StateWrite } from "@/devtools/observability/state-writes";
import {
  getObservationRecording,
  type ObservationRecordingSnapshot,
} from "@/devtools/observability/recorder";
import type {
  DevtoolsActions,
  DevtoolsCollector,
  DevtoolsPick,
  DevtoolsSource,
  DevtoolsStore,
} from "@/devtools/store/types";
import {
  ACTION_HISTORY,
  actionsOf,
  BRIDGE_FOLDER,
  BRIDGE_TICK_MS,
  bridgeEvery,
  DEVTOOLS_HOME_SUFFIX,
  fieldOf,
  highestSeq,
  jsonWriter,
  readJson,
  reportError,
  timestampOf,
  watchFolderLoop,
  type BridgeAction,
} from "@/devtools/store/devtools-bridge";

type BridgeTree = Readonly<{ tree: ComponentTreeSnapshot; pick?: DevtoolsPick }>;

export function pickTracker() {
  let seen: number | undefined;
  let pending: DevtoolsPick | undefined;
  return {
    update(pick: DevtoolsPick | undefined): void {
      const seq = pick?.seq ?? 0;
      if (seen === undefined) seen = seq;
      else if (pick && seq > seen) {
        seen = seq;
        pending = pick;
      }
    },
    apply(tree: ComponentTreeSnapshot): ComponentTreeSnapshot {
      if (!pending) return tree;
      return {
        ...tree,
        picker: { ...tree.picker, candidates: [{ reference: pending.reference, pinned: true }] },
      };
    },
    consume(): void {
      pending = undefined;
    },
  };
}

type BridgeExtras = Readonly<{
  console: readonly ConsoleEntry[];
  recording: ObservationRecordingSnapshot;
  layout: unknown;
  state: StateInspection;
  stateWrites: readonly StateWrite[];
}>;

const EMPTY_TREE: ComponentTreeSnapshot = Object.freeze({
  revision: 0,
  views: Object.freeze([]),
  droppedViews: 0,
  picker: Object.freeze({ enabled: false, candidates: Object.freeze([]), droppedCandidates: 0 }),
});

let started: DevtoolsStore | undefined;

export function isRemoteDevtools(input: unknown): boolean {
  return fieldOf(input, "remote") === true;
}

export function connectRemoteDevtools(home: string): DevtoolsStore {
  started ??= startRemoteDevtools(home);
  return started;
}

function createActionSender(
  actionsPath: string,
): (name: string, args: readonly unknown[]) => Promise<void> {
  const writeActions = jsonWriter(actionsPath);
  let history: BridgeAction[] = [];
  let seq = 0;
  const ready = readJson(actionsPath).then((value) => {
    history = actionsOf(value).slice(-ACTION_HISTORY);
    seq = highestSeq(history);
  });
  return (name, args) =>
    ready
      .then(() => {
        seq += 1;
        history = [...history, { seq, name, args }].slice(-ACTION_HISTORY);
        return writeActions(() => history);
      })
      .catch(reportError("Orca DevTools action"));
}

function remoteActions(
  send: (name: string, args: readonly unknown[]) => Promise<void>,
): DevtoolsActions {
  return {
    setOverride: (target, key, value) => void send("setOverride", [target, key, value]),
    clearOverrides: () => void send("clearOverrides", []),
    openInEditor: (sourceId) => void send("openInEditor", [sourceId]),
    setSharedState: (key, json) => void send("setSharedState", [key, json]),
    highlight: (reference) => void send("highlight", [reference]),
    clearHighlights: () => void send("clearHighlights", []),
    refreshTargets: () => {
      void send("refreshTargets", []);
      return 0;
    },
    refreshPickTargets: () => 0,
    rescueStuckViews: () => 0,
    clearPickHighlight: () => void send("clearPickHighlight", []),
    outlineLayout: (layoutId) => void send("outlineLayout", [layoutId]),
    warmupMs: () => 0,
  };
}

function startBridgeLoops(bridge: string, readSnapshot: () => Promise<void>): void {
  const writeStatus = jsonWriter(`${bridge}/devtools.json`);
  bridgeEvery(BRIDGE_TICK_MS, () => {
    writeStatus(() => ({ at: Date.now() })).catch(reportError("Orca DevTools status"));
    readJson(`${bridge}/main.json`)
      .then((value) => {
        if (fieldOf(value, "open") === false) run("app.quit");
      })
      .catch(reportError("Orca DevTools main check"));
  });
  watchFolderLoop(bridge, readSnapshot);
}

function mainHome(home: string): string {
  return home.endsWith(DEVTOOLS_HOME_SUFFIX) ? home.slice(0, -DEVTOOLS_HOME_SUFFIX.length) : home;
}

function listenerSet() {
  const listeners = new Set<() => void>();
  return {
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify: (): void => {
      for (const listener of [...listeners]) listener();
    },
  };
}

function remoteSource(
  send: (name: string, args: readonly unknown[]) => Promise<void>,
  subscribe: (listener: () => void) => () => void,
  read: Readonly<{
    consoleEntries(): readonly ConsoleEntry[];
    recording(): ObservationRecordingSnapshot | undefined;
    layout(): unknown;
    sharedState(): StateInspection;
    stateWrites(): readonly StateWrite[];
  }>,
): DevtoolsSource {
  return {
    consoleEntries: read.consoleEntries,
    subscribeConsole: subscribe,
    recording: () => read.recording() ?? getObservationRecording(),
    subscribeRecording: subscribe,
    layout: read.layout,
    layoutOutlines: false,
    sharedState: read.sharedState,
    stateWrites: read.stateWrites,
    subscribeStateWrites: subscribe,
    close: () => void send("closed", []).then(() => run("app.quit")),
    untracked: (op) => op(),
  };
}

function remoteCollector(
  send: (name: string, args: readonly unknown[]) => Promise<void>,
  picks: ReturnType<typeof pickTracker>,
  read: () => ComponentTreeSnapshot,
  clearShown: () => void,
  subscribe: DevtoolsCollector["subscribe"],
): DevtoolsCollector {
  return {
    snapshot: read,
    subscribe,
    setPicking: (enabled) => {
      if (!enabled) {
        picks.consume();
        clearShown();
      }
      void send("setPicking", [enabled]);
    },
    setRecording: (enabled) => void send("setRecording", [enabled]),
    clearPickCandidates: () => {
      picks.consume();
      clearShown();
    },
  };
}

function startRemoteDevtools(home: string): DevtoolsStore {
  const bridge = `${mainHome(home)}/${BRIDGE_FOLDER}`;
  const send = createActionSender(`${bridge}/actions.json`);
  const { subscribe, notify } = listenerSet();
  let tree = EMPTY_TREE;
  let shown = EMPTY_TREE;
  const picks = pickTracker();
  let consoleEntries: readonly ConsoleEntry[] = [];
  let recording: ObservationRecordingSnapshot | undefined;
  let layoutValue: unknown;
  let sharedStates: StateInspection = [];
  let stateWrites: readonly StateWrite[] = [];
  let lastStamp = "";

  async function readSnapshot(): Promise<void> {
    const [treeValue, extrasValue] = await Promise.all([
      readJson(`${bridge}/tree.json`),
      readJson(`${bridge}/extras.json`),
    ]);
    const stamp = `${timestampOf(treeValue)}:${timestampOf(extrasValue)}`;
    if (stamp === lastStamp) return;
    lastStamp = stamp;
    if (typeof treeValue === "object" && treeValue !== null) {
      tree = (treeValue as BridgeTree).tree ?? tree;
      picks.update((treeValue as BridgeTree).pick);
    }
    shown = picks.apply(tree);
    if (typeof extrasValue === "object" && extrasValue !== null) {
      const extras = extrasValue as BridgeExtras;
      consoleEntries = extras.console ?? consoleEntries;
      recording = extras.recording ?? recording;
      layoutValue = extras.layout ?? layoutValue;
      sharedStates = extras.state ?? sharedStates;
      stateWrites = Array.isArray(extras.stateWrites) ? extras.stateWrites : stateWrites;
    }
    notify();
  }

  const collector = remoteCollector(
    send,
    picks,
    () => shown,
    () => {
      shown = tree;
    },
    subscribe,
  );

  const actions = remoteActions(send);

  const source = remoteSource(send, subscribe, {
    consoleEntries: () => consoleEntries,
    recording: () => recording,
    layout: () => layoutValue,
    sharedState: () => sharedStates,
    stateWrites: () => stateWrites,
  });

  startBridgeLoops(bridge, readSnapshot);
  void readSnapshot();
  return { collector, actions, source };
}
