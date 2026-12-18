import type { VirtualListScrollHandle } from "gpui-base";
import type { Context, NativeElement } from "gpui-kit";
import type { ComponentTreeNodeReference } from "@/devtools/observability/component-tree";

export const DEVTOOLS_MODES = [
  "components",
  "builders",
  "events",
  "console",
  "state",
  "timeline",
  "registry",
] as const;

export type DevtoolsMode = (typeof DEVTOOLS_MODES)[number];

export type DevtoolsEditTarget = Readonly<{ kind: "jsx" | "builder"; sourceId: string }>;

export type DevtoolsConsoleRow = Readonly<{ sequence: number; level: string; text: string }>;

type ObservedTarget = ComponentTreeNodeReference & {
  builderSourceId?: string;
  semanticId?: string;
};

export type DevtoolsSelection =
  | (ObservedTarget & { kind: "jsx"; instanceId: number; jsxSourceId?: string })
  | (ObservedTarget & { kind: "builder" })
  | (ComponentTreeNodeReference & { kind: "layout"; layoutId: string; layoutKey?: string });

export type DevtoolsRow = Readonly<{
  id: string;
  selection: DevtoolsSelection;
  group: string;
  label: string;
  description: string;
  depth: number;
  coverage: string;
  sourceId?: string;
  semanticId?: string;
  nodeId: number;
  treeKey?: string;
  expandable?: boolean;
  expanded?: boolean;
  childCount?: number;
  toggleOnly?: boolean;
  highlightNote?: string;
  viewIds?: readonly number[];
}>;

export type DevtoolsValueKind =
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "object"
  | "array"
  | "function"
  | "undefined"
  | "other";

export type DevtoolsValueRow = Readonly<{
  key: string;
  text: string;
  kind: DevtoolsValueKind;
  changed?: boolean;
  note?: string;
  copyText: string;
}>;

export type DevtoolsDetails = Readonly<{
  title: string;
  sourceId?: string;
  builderSourceId?: string;
  semanticId?: string;
  nodeId: number;
  coverage: string;
  bounds?: Readonly<{ x: number; y: number; width: number; height: number }>;
  childIds: readonly number[];
  linkedRows: readonly DevtoolsRow[];
  linkedTitle?: string;
  builder?: DevtoolsRow;
  style?: string;
  props?: readonly DevtoolsValueRow[];
  state?: readonly DevtoolsValueRow[];
  stateCopyText?: string;
  styles?: readonly DevtoolsValueRow[];
  items?: readonly DevtoolsValueRow[];
  slots?: readonly DevtoolsValueRow[];
  form?: readonly DevtoolsValueRow[];
  editTarget?: DevtoolsEditTarget;
}>;

export type DevtoolsStateRow = Readonly<{
  key: string;
  value: string;
  parsed: boolean;
  writtenBy?: string;
  expandable?: boolean;
  expanded?: boolean;
}>;

export type DevtoolsStateStore = Readonly<{
  key: string;
  label: string;
  group: string;
  source: string;
  summary: string;
  registered: boolean;
  parsed: boolean;
  writtenBy?: string;
  selected: boolean;
}>;

export type DevtoolsSelectedStateInfo = Readonly<{
  key: string;
  group: string;
  source: string;
  summary: string;
  registered: boolean;
}>;

export type DevtoolsStateTreeNode = Readonly<{
  path: string;
  label: string;
  depth: number;
  kind: "object" | "array" | "string" | "number" | "boolean" | "null" | "other";
  value: string;
  expandable: boolean;
  expanded: boolean;
  editable: boolean;
  editText?: string;
  copyText: string;
}>;

export type DevtoolsTimelineWrite = Readonly<{
  sequence: number;
  key: string;
  changes: string;
}>;

export type DevtoolsTimelineGroup = Readonly<{
  id: string;
  time: string;
  cause: string;
  writes: readonly DevtoolsTimelineWrite[];
}>;

export type DevtoolsRegistryRow = Readonly<{
  name: string;
  file: string;
  uses: number;
  variants: string;
}>;

export type DevtoolsEventRow = Readonly<{
  sequence: number;
  title: string;
  detail: string;
  durationMs: number;
  outcome: string;
}>;

export type DevtoolsCandidate = Readonly<{
  reference: ComponentTreeNodeReference;
  pinned: boolean;
  label: string;
  sourceId?: string;
  bounds?: Readonly<{ x: number; y: number; width: number; height: number }>;
}>;

export type DevtoolsViewModel = Readonly<{
  mode: DevtoolsMode;
  query: string;
  collecting?: boolean;
  rows: readonly DevtoolsRow[];
  treeAllExpanded?: boolean;
  selectedRow?: DevtoolsRow;
  pickedRowId?: string;
  pickedPulse?: boolean;
  details?: DevtoolsDetails;
  events: readonly DevtoolsEventRow[];
  picker: Readonly<{ enabled: boolean; candidates: readonly DevtoolsCandidate[] }>;
  console: readonly DevtoolsConsoleRow[];
  stateRows: readonly DevtoolsStateRow[];
  stateStores: readonly DevtoolsStateStore[];
  stateStoreTotal?: number;
  stateStoreQuery?: string;
  selectedStateInfo?: DevtoolsSelectedStateInfo;
  selectedStateKey?: string;
  stateTree: readonly DevtoolsStateTreeNode[];
  editingStatePath?: string;
  timeline: readonly DevtoolsTimelineGroup[];
  selectedTimelineSequence?: number;
  registry: readonly DevtoolsRegistryRow[];
  dropped: Readonly<{
    views: number;
    nodes: number;
    attachments: number;
    jsxCallsites: number;
    pickCandidates: number;
    events: number;
  }>;
}>;

export type DevtoolsViewProps = {
  model: DevtoolsViewModel;
  copiedId?: string;
  treeScroll?: VirtualListScrollHandle;
  searchInput: NativeElement;
  timelineSearchInput: NativeElement;
  stateStoreSearchInput: NativeElement;
  stateSearchInput: NativeElement;
  stateEditInput: NativeElement;
  editInput: NativeElement;
  onApplyEdit(cx: Context): void;
  onClearEdits(cx: Context): void;
  onToggleStateExpanded(key: string, cx: Context): void;
  onSelectStateStore(key: string, cx: Context): void;
  onClearStateStoreSearch(cx: Context): void;
  onToggleStateTreeNode(path: string, cx: Context): void;
  onEditStateNode(editText: string, cx: Context): void;
  onStartStateEdit(
    path: string,
    editText: string,
    kind: DevtoolsStateTreeNode["kind"],
    cx: Context,
  ): void;
  onConfirmStateEdit(cx: Context): void;
  onCancelStateEdit(cx: Context): void;
  onSelectTimelineEvent(sequence: number, cx: Context): void;
  onModeChange(mode: DevtoolsMode, cx: Context): void;
  onSelect(selection: DevtoolsSelection, cx: Context): void;
  onRevealSelection?(selection: DevtoolsSelection, cx: Context): void;
  onToggleExpanded(treeKey: string, cx: Context): void;
  onToggleExpandAll(cx: Context): void;
  onPickToggle(cx: Context): void;
  onConfirmPick(reference: ComponentTreeNodeReference, cx: Context): void;
  onCopySource(sourceId: string, cx: Context): void;
  onCopyText(copyId: string, text: string, cx: Context): void;
  onOpenInEditor(sourceId: string, cx: Context): void;
  onClose(cx: Context): void;
};
