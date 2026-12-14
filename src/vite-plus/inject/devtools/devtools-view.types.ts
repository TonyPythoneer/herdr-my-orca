import type { Context, NativeElement } from "gpui-kit";
import { ComponentTreeNodeReference } from "@/vite-plus/inject/observability/component-tree";

export type DevtoolsMode = "components" | "builders" | "events" | "console" | "state" | "registry";

export type DevtoolsEditTarget = Readonly<{ kind: "jsx" | "builder"; sourceId: string }>;

export type DevtoolsConsoleRow = Readonly<{ sequence: number; level: string; text: string }>;

type ObservedTarget = ComponentTreeNodeReference & {
  builderSourceId?: string;
  semanticId?: string;
};

export type DevtoolsSelection =
  | (ObservedTarget & { kind: "jsx"; instanceId: number; jsxSourceId?: string })
  | (ObservedTarget & { kind: "builder" })
  | (ComponentTreeNodeReference & { kind: "layout"; layoutId: string });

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
  toggleOnly?: boolean;
  revealsNativeTerminal?: boolean;
  viewIds?: readonly number[];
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
  builder?: DevtoolsRow;
  style?: string;
  props?: readonly string[];
  state?: readonly string[];
  styles?: readonly string[];
  items?: readonly string[];
  slots?: readonly string[];
  form?: readonly string[];
  editTarget?: DevtoolsEditTarget;
}>;

export type DevtoolsStateRow = Readonly<{ key: string; value: string; parsed: boolean }>;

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
  selectedRow?: DevtoolsRow;
  details?: DevtoolsDetails;
  events: readonly DevtoolsEventRow[];
  picker: Readonly<{ enabled: boolean; candidates: readonly DevtoolsCandidate[] }>;
  console: readonly DevtoolsConsoleRow[];
  stateRows: readonly DevtoolsStateRow[];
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
  pagination: TreePagination;
  searchInput: NativeElement;
  editInput: NativeElement;
  onApplyEdit(cx: Context): void;
  onClearEdits(cx: Context): void;
  onModeChange(mode: DevtoolsMode, cx: Context): void;
  onSelect(selection: DevtoolsSelection, cx: Context): void;
  onToggleExpanded(treeKey: string, cx: Context): void;
  onPickToggle(cx: Context): void;
  onConfirmPick(reference: ComponentTreeNodeReference, cx: Context): void;
  onCopySource(sourceId: string, cx: Context): void;
  onOpenInEditor(sourceId: string, cx: Context): void;
  onClose(cx: Context): void;
};

export type TreePagination = Readonly<{
  page: number;
  selectPage(page: number, cx: Context): void;
}>;
