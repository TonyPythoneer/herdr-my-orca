import type {
  ComponentTreeNodeReference,
  createComponentTreeCollector,
} from "@/devtools/observability/component-tree";
import type { ConsoleEntry } from "@/devtools/observability/console-capture";
import type { ObservationRecordingSnapshot } from "@/devtools/observability/recorder";
import type { StateInspection } from "@/devtools/observability/shared-state-inspection";
import type { StateWrite } from "@/devtools/observability/state-writes";
import type { DevtoolsEditTarget } from "@/devtools/ui/devtools-view.types";

export type DevtoolsCollector = Pick<
  ReturnType<typeof createComponentTreeCollector>,
  "snapshot" | "subscribe" | "setPicking" | "setRecording" | "clearPickCandidates"
>;

export type DevtoolsSource = Readonly<{
  consoleEntries(): readonly ConsoleEntry[];
  subscribeConsole(listener: () => void): () => void;
  recording(): ObservationRecordingSnapshot;
  subscribeRecording(listener: () => void): () => void;
  layout(): unknown;
  layoutOutlines: boolean;
  sharedState(): StateInspection;
  stateWrites(): readonly StateWrite[];
  subscribeStateWrites(listener: () => void): () => void;
  close(overlay: string | undefined): void;
  untracked<T>(operation: () => T): T;
}>;

export type DevtoolsPick = Readonly<{ seq: number; reference: ComponentTreeNodeReference }>;

export type DevtoolsActions = Readonly<{
  setOverride(target: DevtoolsEditTarget, key: string, value: unknown): void;
  clearOverrides(): void;
  openInEditor?(sourceId: string): void;
  setSharedState?(key: string, json: string): void;
  highlight(reference: ComponentTreeNodeReference): void;
  clearHighlights(): void;
  refreshTargets(): number | void;
  refreshPickTargets?(): number | void;
  rescueStuckViews?(): number;
  clearPickHighlight?(): void;
  outlineLayout?(layoutId: string): void;
  lastPick?(): DevtoolsPick | undefined;
  warmupMs?(): number;
}>;

export type DevtoolsStore = Readonly<{
  collector: DevtoolsCollector;
  actions: DevtoolsActions;
  source: DevtoolsSource;
}>;
