import type { ConsoleEntry } from "@/devtools/services/console-capture";
import type { ValuePreview } from "@/devtools/models/value-preview";
import type { ComponentInspection } from "@/devtools/services/component-inspection";
import type { StateInspection } from "@/devtools/services/shared-state-inspection";
import type { StateWrite } from "@/devtools/services/state-writes";
import type {
  ComponentTreeNode,
  ComponentTreeSnapshot,
  ComponentTreeView,
} from "@/devtools/services/component-tree";
import type { ObservationRecordingSnapshot } from "@/devtools/services/recorder";
import { MOD__DEVTOOLS_ID } from "@/settings/definitions/mod-ids";
import {
  DEVTOOLS__BUILDER_ROW_ID_PREFIX,
  DEVTOOLS__COMPONENT_ROW_ID_PREFIX,
} from "@/settings/definitions/ui-ids/devtools-ids";
import { type AotTree, bundledAotTree } from "@/devtools/models/aot-tree";
import {
  aotLayoutTree,
  componentLabel as roleComponentLabel,
  roleLabel,
  layoutComponentRows,
  layoutSkeletonRows,
  type LayoutTreeNode,
} from "@/devtools/models/layout-tree";
import type {
  DevtoolsCandidate,
  DevtoolsDetails,
  DevtoolsEditTarget,
  DevtoolsEventRow,
  DevtoolsMode,
  DevtoolsRegistryRow,
  DevtoolsRow,
  DevtoolsSelection,
  DevtoolsStateRow,
  DevtoolsStateStore,
  DevtoolsStateTreeNode,
  DevtoolsTimelineGroup,
  DevtoolsTimelineWrite,
  DevtoolsValueKind,
  DevtoolsValueRow,
  DevtoolsViewModel,
} from "@/devtools/models/devtools-view.types";

type DevtoolsModelInput = {
  snapshot: ComponentTreeSnapshot;
  recording: ObservationRecordingSnapshot;
  mode: DevtoolsMode;
  query: string;
  selection?: DevtoolsSelection;
  pickedRowId?: string;
  pickedPulse?: boolean;
  console?: readonly ConsoleEntry[];
  expanded?: ReadonlySet<string>;
  layout?: unknown;
  collecting?: boolean;
  aot?: AotTree;
  state?: StateInspection;
  stateWrites?: readonly StateWrite[];
  expandedState?: ReadonlySet<string>;
  selectedStateKey?: string;
  stateStoreQuery?: string;
  stateQuery?: string;
  toggledStatePaths?: ReadonlySet<string>;
  timelineQuery?: string;
  editingStatePath?: string;
  selectedTimelineSequence?: number;
  layoutBounds?: Readonly<{ x: number; y: number; width: number; height: number }>;
};
const EVENT_LIMIT = 40;
const CONSOLE_LIMIT = 100;
const STATE_TREE_MAX_DEPTH = 32;
const STATE_TREE_MAX_NODES = 10000;
export function valueKind(text: string): DevtoolsValueKind {
  if (text.startsWith("[function ")) return "function";
  if (text.startsWith("[undefined")) return "undefined";
  if (text.startsWith('"')) return "string";
  if (text === "true" || text === "false") return "boolean";
  if (text === "null") return "null";
  if (text.startsWith("{")) return "object";
  if (text.startsWith("[")) return "array";
  if (/^-?\d/.test(text)) return "number";
  return "other";
}

function valueRow(key: string, text: string, changed = false, note?: string): DevtoolsValueRow {
  return {
    key,
    text,
    kind: valueKind(text),
    ...(changed ? { changed: true } : {}),
    ...(note ? { note } : {}),
    copyText: text,
  };
}

function valueRows(
  preview: ValuePreview | undefined,
  changed: readonly string[] | undefined,
  provenance: Readonly<Record<string, string>> = {},
): DevtoolsValueRow[] | undefined {
  if (!preview) return;
  const changedKeys = new Set(changed);
  return Object.entries(preview).map(([key, value]) =>
    valueRow(
      key,
      typeof value === "string" ? value : String(value),
      changedKeys.has(key),
      provenance[key],
    ),
  );
}

export function rowsCopyText(rows: readonly DevtoolsValueRow[]): string {
  const whole: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      whole[row.key] = JSON.parse(row.text);
    } catch {
      whole[row.key] = row.text;
    }
  }
  return JSON.stringify(whole, null, 2);
}

function styleInspectionRows(
  styles: ComponentInspection["styles"],
): DevtoolsValueRow[] | undefined {
  if (!styles) return undefined;
  const selection = Object.entries(styles.selection)
    .map(([group, value]) => `${group}=${value}`)
    .join(" ");
  const slotRows = Object.entries(styles.slots).flatMap(([slot, { value, layers }]) =>
    Object.entries(value).map(([property, text]) =>
      valueRow(`${slot}.${property}`, text, false, layers[property] ?? "component"),
    ),
  );
  return [
    valueRow("selection", selection),
    ...(styles.compounds.length > 0
      ? [valueRow("compounds", JSON.stringify(styles.compounds))]
      : []),
    ...slotRows,
  ];
}

function formInspectionRows(form: ComponentInspection["form"]): DevtoolsValueRow[] | undefined {
  if (!form) return undefined;
  return [
    ...(valueRows(form.state, undefined) ?? []),
    ...Object.entries(form.errors).map(([name, found]) =>
      valueRow(`error ${name}`, found.join("; ")),
    ),
    valueRow("submitting", String(form.submitting)),
  ];
}

function propInspectionRows(inspection: ComponentInspection): DevtoolsValueRow[] {
  const defaulted = Object.entries(inspection.styles?.selection ?? {})
    .filter(([group]) => inspection.provenance[group] === "default")
    .map(([group, value]) => valueRow(group, JSON.stringify(value), false, "default"));
  return [...(valueRows(inspection.props, undefined, inspection.provenance) ?? []), ...defaulted];
}

function inspectionLines(
  inspection: ComponentInspection | undefined,
): Pick<DevtoolsDetails, "props" | "styles" | "items" | "slots" | "form"> {
  if (!inspection) return {};
  const props = propInspectionRows(inspection);
  const styles = styleInspectionRows(inspection.styles);
  const form = formInspectionRows(inspection.form);
  const { items, slots } = inspection;
  return {
    ...(props.length > 0 ? { props } : {}),
    ...(styles ? { styles } : {}),
    ...(items ? { items: valueRows(items, undefined) ?? [] } : {}),
    ...(slots ? { slots: Object.entries(slots).map(([name, text]) => valueRow(name, text)) } : {}),
    ...(form ? { form } : {}),
  };
}

export function parseEdit(text: string): { key: string; value: unknown } | undefined {
  const trimmed = text.trim();
  const separator = trimmed.indexOf("=");
  const key = (separator < 0 ? trimmed : trimmed.slice(0, separator)).trim();
  if (!key) return;
  if (separator < 0) return { key, value: undefined };
  const raw = trimmed.slice(separator + 1).trim();
  try {
    return { key, value: JSON.parse(raw) };
  } catch {
    return { key, value: raw };
  }
}

function nodeLabel(node: ComponentTreeNode): string {
  return node.kind === "unobserved"
    ? `Unobserved node #${node.nodeId}`
    : `${node.kind} #${node.nodeId}`;
}

function groupLabel(view: ComponentTreeView): string {
  return `${view.roleId} · View ${view.runtimeInstanceId}`;
}

function componentLabel(instance: ComponentTreeView["jsxCallsites"][number]): string {
  if (instance.name) return instance.name;
  return instance.kind === "component"
    ? `Component #${instance.instanceId}`
    : `<${instance.kind}> #${instance.instanceId}`;
}

function highlightNoteFor(node: ComponentTreeNode | undefined): string | undefined {
  if (!node) return "no rendered element";
  if (node.kind === "unobserved") return "not observed yet";
  if (node.pickable === false) return "doesn't receive clicks";
  if (node.bounds && (node.bounds.width <= 0 || node.bounds.height <= 0))
    return "zero size on screen";
  return undefined;
}

function highlightNoteField(node: ComponentTreeNode | undefined) {
  const highlightNote = highlightNoteFor(node);
  return highlightNote ? { highlightNote } : {};
}

function componentRow(
  view: ComponentTreeView,
  instance: ComponentTreeView["jsxCallsites"][number],
  node: ComponentTreeNode | undefined,
  depth: number,
): DevtoolsRow {
  const kind = componentLabel(instance);
  const semanticId = node?.kind !== "unobserved" ? node?.semanticId : undefined;
  return {
    id: `${DEVTOOLS__COMPONENT_ROW_ID_PREFIX}${view.runtimeInstanceId}-${view.renderId}-${instance.instanceId}`,
    selection: {
      kind: "jsx",
      runtimeInstanceId: view.runtimeInstanceId,
      renderId: view.renderId,
      instanceId: instance.instanceId,
      nodeId: instance.nodeId,
      jsxSourceId: instance.sourceId,
      ...(node && node.kind !== "unobserved" ? { builderSourceId: node.sourceId } : {}),
      ...(semanticId ? { semanticId } : {}),
    },
    group: groupLabel(view),
    label: kind,
    description: `${instance.sourceId} → ${node ? nodeLabel(node) : "Builder unavailable"}${semanticId ? ` · ${semanticId}` : ""}`,
    depth,
    coverage: node?.coverage ?? "unobserved",
    sourceId: instance.sourceId,
    ...(semanticId ? { semanticId } : {}),
    ...highlightNoteField(node),
    nodeId: instance.nodeId,
  };
}

function builderRow(view: ComponentTreeView, node: ComponentTreeNode, depth: number): DevtoolsRow {
  const semanticId = node.kind === "unobserved" ? undefined : node.semanticId;
  return {
    id: `${DEVTOOLS__BUILDER_ROW_ID_PREFIX}${view.runtimeInstanceId}-${view.renderId}-${node.nodeId}`,
    selection: {
      kind: "builder",
      runtimeInstanceId: view.runtimeInstanceId,
      renderId: view.renderId,
      nodeId: node.nodeId,
      ...(node.kind !== "unobserved" ? { builderSourceId: node.sourceId } : {}),
      ...(semanticId ? { semanticId } : {}),
    },
    group: groupLabel(view),
    label: nodeLabel(node),
    description:
      node.kind === "unobserved"
        ? "Native builder provenance unavailable"
        : `${node.sourceId}${semanticId ? ` · ${semanticId}` : ""}`,
    depth,
    coverage: node.coverage,
    sourceId: node.kind === "unobserved" ? undefined : node.sourceId,
    ...(semanticId ? { semanticId } : {}),
    ...highlightNoteField(node),
    nodeId: node.nodeId,
  };
}

type JsxCallsiteList = ComponentTreeView["jsxCallsites"][number][];

function callsitesByNode(view: ComponentTreeView): Map<number, JsxCallsiteList> {
  const byNode = new Map<number, JsxCallsiteList>();
  for (const callsite of view.jsxCallsites) {
    const list = byNode.get(callsite.nodeId) ?? [];
    list.push(callsite);
    byNode.set(callsite.nodeId, list);
  }
  return byNode;
}

function viewComponentRows(view: ComponentTreeView): DevtoolsRow[] {
  const byNode = callsitesByNode(view);
  const nodes = new Map(view.nodes.map((node) => [node.nodeId, node]));
  const rows: DevtoolsRow[] = [];
  const visited = new Set<number>();
  const pending = [{ nodeId: view.rootId, depth: 0 }];
  for (let current = pending.pop(); current; current = pending.pop()) {
    if (visited.has(current.nodeId)) continue;
    visited.add(current.nodeId);
    const callsites = byNode.get(current.nodeId) ?? [];
    const node = nodes.get(current.nodeId);
    for (const callsite of callsites) rows.push(componentRow(view, callsite, node, current.depth));
    const childDepth = current.depth + (callsites.length > 0 ? 1 : 0);
    const childIds = node?.childIds ?? [];
    for (let index = childIds.length - 1; index >= 0; index--) {
      const childId = childIds[index];
      if (childId !== undefined) pending.push({ nodeId: childId, depth: childDepth });
    }
  }
  for (const callsite of view.jsxCallsites) {
    if (!visited.has(callsite.nodeId))
      rows.push(componentRow(view, callsite, nodes.get(callsite.nodeId), 0));
  }
  return rows;
}

function withTreeKeys(rows: readonly DevtoolsRow[]): DevtoolsRow[] {
  const path: string[] = [];
  const siblings: Map<string, number>[] = [new Map()];
  const childCounts = rows.map(() => 0);
  const ancestors: number[] = [];
  rows.forEach((row, index) => {
    while (ancestors.length > 0) {
      const parent = ancestors[ancestors.length - 1];
      if (parent === undefined || (rows[parent]?.depth ?? 0) < row.depth) break;
      ancestors.pop();
    }
    const parent = ancestors[ancestors.length - 1];
    if (parent !== undefined) childCounts[parent] = (childCounts[parent] ?? 0) + 1;
    ancestors.push(index);
  });
  return rows.map((row, index) => {
    path.length = row.depth;
    siblings.length = row.depth + 1;
    const seen = (siblings[row.depth] ??= new Map());
    const occurrence = seen.get(row.label) ?? 0;
    seen.set(row.label, occurrence + 1);
    path.push(`${row.label}@${occurrence}`);
    siblings.push(new Map());
    const next = rows[index + 1];
    const expandable = next !== undefined && next.depth > row.depth;
    return {
      ...row,
      treeKey: path.join("/"),
      expandable,
      ...(expandable ? { childCount: childCounts[index] ?? 0 } : {}),
    };
  });
}

function uniqueRowIds(rows: DevtoolsRow[]): DevtoolsRow[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const occurrence = seen.get(row.id) ?? 0;
    seen.set(row.id, occurrence + 1);
    return occurrence === 0 ? row : { ...row, id: `${row.id}-dup${occurrence}` };
  });
}

export class DevtoolsRows {
  readonly views: readonly ComponentTreeView[];
  private components?: DevtoolsRow[];
  private builders?: DevtoolsRow[];
  private skeleton?: DevtoolsRow[];

  constructor(
    snapshot: ComponentTreeSnapshot,
    private readonly layout: LayoutTreeNode,
    private readonly callsites: Readonly<Record<string, string>>,
  ) {
    this.views = snapshot.views;
  }

  componentRows(collecting: boolean): DevtoolsRow[] {
    if (collecting)
      return (this.skeleton ??= uniqueRowIds(withTreeKeys(layoutSkeletonRows(this.layout))));
    return (this.components ??= uniqueRowIds(
      withTreeKeys(layoutComponentRows(this.views, viewComponentRows, this.layout, this.callsites)),
    ));
  }

  builderRows(): DevtoolsRow[] {
    return (this.builders ??= uniqueRowIds(withTreeKeys(builderRows(this.views))));
  }
}

export function treeRowOpen(row: DevtoolsRow, expanded: ReadonlySet<string>): boolean {
  return row.treeKey !== undefined && expanded.has(row.treeKey);
}

export function expandableTreeKeys(rows: readonly DevtoolsRow[]): string[] {
  return rows.flatMap((row) => (row.expandable && row.treeKey ? [row.treeKey] : []));
}

export function ancestorKeys(key: string | undefined) {
  const keys = new Set<string>();
  if (!key) return keys;
  const parts = key.split("/");
  for (let length = 1; length < parts.length; length++) keys.add(parts.slice(0, length).join("/"));
  return keys;
}

function collapsedRows(rows: readonly DevtoolsRow[], expanded: ReadonlySet<string>): DevtoolsRow[] {
  const visible: DevtoolsRow[] = [];
  let hiddenBelow = Number.POSITIVE_INFINITY;
  for (const row of rows) {
    if (row.depth > hiddenBelow) continue;
    hiddenBelow = Number.POSITIVE_INFINITY;
    const isOpen = treeRowOpen(row, expanded);
    if (row.expandable && !isOpen) hiddenBelow = row.depth;
    visible.push(row.expandable ? { ...row, expanded: isOpen } : row);
  }
  return visible;
}

function searchRows(
  allRows: readonly DevtoolsRow[],
  matching: readonly DevtoolsRow[],
): DevtoolsRow[] {
  const matched = new Set(matching);
  const ancestorKeySet = new Set<string>();
  for (const row of matching) for (const key of ancestorKeys(row.treeKey)) ancestorKeySet.add(key);
  const visible = allRows.filter(
    (row) => matched.has(row) || (row.treeKey !== undefined && ancestorKeySet.has(row.treeKey)),
  );
  return visible.map((row, index) => {
    if (!row.expandable) return row;
    const next = visible[index + 1];
    return { ...row, expanded: next !== undefined && next.depth > row.depth };
  });
}

function builderRows(views: readonly ComponentTreeView[]): DevtoolsRow[] {
  const rows: DevtoolsRow[] = [];
  for (const view of views) {
    const nodes = new Map(view.nodes.map((node) => [node.nodeId, node]));
    const pending = [{ nodeId: view.rootId, depth: 0 }];
    const visited = new Set<number>();
    while (pending.length > 0) {
      const current = pending.pop();
      if (!current || visited.has(current.nodeId)) continue;
      visited.add(current.nodeId);
      const node = nodes.get(current.nodeId);
      if (!node) continue;
      rows.push(builderRow(view, node, current.depth));
      for (let index = node.childIds.length - 1; index >= 0; index--) {
        const childId = node.childIds[index];
        if (childId !== undefined) pending.push({ nodeId: childId, depth: current.depth + 1 });
      }
    }
    for (const node of view.nodes) {
      if (visited.has(node.nodeId)) continue;
      const row = builderRow(view, node, 0);
      rows.push({ ...row, description: `${row.description} · detached from root` });
    }
  }
  return rows;
}

const rowHaystacks = new WeakMap<DevtoolsRow, string>();
let lastQuery = "";
let lastNeedle = "";

export function matchesQuery(row: DevtoolsRow, query: string): boolean {
  if (!query) return true;
  if (query !== lastQuery) {
    lastQuery = query;
    lastNeedle = query.trim().toLocaleLowerCase();
  }
  let haystack = rowHaystacks.get(row);
  if (haystack === undefined) {
    haystack =
      `${row.group} ${row.label} ${row.description} ${row.coverage} ${row.semanticId ?? ""}`.toLocaleLowerCase();
    rowHaystacks.set(row, haystack);
  }
  return haystack.includes(lastNeedle);
}

function sameLayoutSelection(left: DevtoolsSelection, right: DevtoolsSelection): boolean {
  return (
    left.kind === "layout" &&
    right.kind === "layout" &&
    left.layoutId === right.layoutId &&
    (left.layoutKey === undefined ||
      right.layoutKey === undefined ||
      left.layoutKey === right.layoutKey)
  );
}

export function sameSelection(left: DevtoolsSelection, right: DevtoolsSelection): boolean {
  if (left.runtimeInstanceId !== right.runtimeInstanceId || left.nodeId !== right.nodeId)
    return false;
  if (left.kind === "layout" || right.kind === "layout") return sameLayoutSelection(left, right);
  if (left.kind !== right.kind) return false;
  if (left.kind === "jsx" && right.kind === "jsx" && left.instanceId !== right.instanceId)
    return false;
  return left.renderId === right.renderId || sameObservedTarget(left, right);
}

function fieldDiffers(left: string | undefined, right: string | undefined): boolean {
  return left !== undefined && right !== undefined && left !== right;
}

function jsxSourceDiffers(candidate: DevtoolsSelection, selection: DevtoolsSelection): boolean {
  return (
    candidate.kind === "jsx" &&
    selection.kind === "jsx" &&
    fieldDiffers(candidate.jsxSourceId, selection.jsxSourceId)
  );
}

function stableSelectionMatch(row: DevtoolsRow, selection: DevtoolsSelection): boolean {
  const candidate = row.selection;
  if (candidate.kind !== selection.kind) return false;
  if (candidate.kind === "layout" || selection.kind === "layout")
    return sameLayoutSelection(candidate, selection);
  if (candidate.runtimeInstanceId !== selection.runtimeInstanceId) return false;
  if (fieldDiffers(candidate.semanticId, selection.semanticId)) return false;
  if (jsxSourceDiffers(candidate, selection)) return false;
  return (
    selection.builderSourceId !== undefined &&
    candidate.builderSourceId === selection.builderSourceId
  );
}

function selectionContradicts(row: DevtoolsRow, selection: DevtoolsSelection): boolean {
  const candidate = row.selection;
  if (candidate.kind === "layout" || selection.kind === "layout")
    return !sameLayoutSelection(candidate, selection);
  return (
    fieldDiffers(candidate.semanticId, selection.semanticId) ||
    fieldDiffers(candidate.builderSourceId, selection.builderSourceId) ||
    jsxSourceDiffers(candidate, selection)
  );
}

function selectionDistance(row: DevtoolsRow, selection: DevtoolsSelection): number {
  const instanceDistance =
    row.selection.kind === "jsx" && selection.kind === "jsx"
      ? Math.abs(row.selection.instanceId - selection.instanceId)
      : 0;
  return Math.abs(row.selection.nodeId - selection.nodeId) * 1000 + instanceDistance;
}

export function resolveSelectedRow(
  rows: readonly DevtoolsRow[],
  selection: DevtoolsSelection | undefined,
): DevtoolsRow | undefined {
  if (!selection) return undefined;
  return (
    rows.find((row) => sameSelection(row.selection, selection)) ??
    rows
      .filter((row) => stableSelectionMatch(row, selection))
      .sort(
        (left, right) => selectionDistance(left, selection) - selectionDistance(right, selection),
      )[0] ??
    rows.find(
      (row) =>
        row.selection.kind === selection.kind &&
        row.selection.runtimeInstanceId === selection.runtimeInstanceId &&
        row.selection.nodeId === selection.nodeId &&
        !selectionContradicts(row, selection),
    )
  );
}

function sameObservedTarget(
  left: Exclude<DevtoolsSelection, { kind: "layout" }>,
  right: Exclude<DevtoolsSelection, { kind: "layout" }>,
): boolean {
  if (left.kind === "jsx" && right.kind === "jsx" && left.jsxSourceId !== right.jsxSourceId)
    return false;
  return (
    left.builderSourceId !== undefined &&
    left.builderSourceId === right.builderSourceId &&
    left.semanticId === right.semanticId
  );
}

type JsxCallsite = ComponentTreeView["jsxCallsites"][number];

function editTargetFor(
  node: ComponentTreeNode,
  callsite: JsxCallsite | undefined,
): DevtoolsEditTarget | undefined {
  if (callsite) return { kind: "jsx", sourceId: callsite.sourceId };
  if (node.kind !== "unobserved") return { kind: "builder", sourceId: node.sourceId };
}

function inspectedValues(
  view: ComponentTreeView,
  node: ComponentTreeNode,
  callsite: JsxCallsite | undefined,
): Partial<
  Pick<
    DevtoolsDetails,
    | "style"
    | "props"
    | "state"
    | "stateCopyText"
    | "styles"
    | "items"
    | "slots"
    | "form"
    | "editTarget"
  >
> {
  const propLines = valueRows(callsite?.props, callsite?.changedProps);
  const inspected = inspectionLines(callsite?.inspection);
  const stateLines = valueRows(view.state, view.changedState);
  const editTarget = editTargetFor(node, callsite);
  return {
    ...(node.kind !== "unobserved" && node.style ? { style: node.style } : {}),
    ...(propLines ? { props: propLines } : {}),
    ...inspected,
    ...(stateLines ? { state: stateLines, stateCopyText: rowsCopyText(stateLines) } : {}),
    ...(editTarget ? { editTarget } : {}),
  };
}

function modeRows(
  mode: DevtoolsMode,
  allComponents: DevtoolsRow[],
  treeRows: DevtoolsRows,
): DevtoolsRow[] {
  if (mode === "components") return allComponents;
  if (mode === "builders") return treeRows.builderRows();
  return [];
}

function missingNodeDetails(row: DevtoolsRow): DevtoolsDetails {
  return {
    title: row.label,
    ...(row.sourceId ? { sourceId: row.sourceId } : {}),
    nodeId: row.nodeId,
    coverage: row.coverage,
    childIds: [],
    linkedRows: [],
  };
}

function builderField(
  view: ComponentTreeView,
  node: ComponentTreeNode,
  selection: DevtoolsSelection,
) {
  return selection.kind === "jsx" && node.kind !== "unobserved"
    ? { builder: builderRow(view, node, 0) }
    : {};
}

function layoutDetails(
  row: DevtoolsRow,
  allComponents: readonly DevtoolsRow[],
  layoutBounds: DevtoolsModelInput["layoutBounds"],
): DevtoolsDetails | undefined {
  if (row.selection.kind !== "layout") return;
  const start = allComponents.indexOf(row);
  const children: DevtoolsRow[] = [];
  if (start >= 0) {
    for (const candidate of allComponents.slice(start + 1)) {
      if (candidate.depth <= row.depth) break;
      if (candidate.depth === row.depth + 1) children.push(candidate);
    }
  }
  const viewIds = row.viewIds ?? [];
  return {
    title: row.label,
    nodeId: row.nodeId,
    coverage: row.coverage,
    ...(layoutBounds ? { bounds: layoutBounds } : {}),
    childIds: [],
    linkedRows: children,
    linkedTitle: "contains",
    props: [
      valueRow("region", JSON.stringify(row.selection.layoutId)),
      valueRow("children", String(children.length)),
      valueRow(
        "views inside",
        viewIds.length > 0 ? JSON.stringify(viewIds) : JSON.stringify("none yet"),
      ),
      valueRow("outline", JSON.stringify("shown in the app window")),
    ],
  };
}

function selectedDetails(
  view: ComponentTreeView | undefined,
  row: DevtoolsRow | undefined,
  allComponents: readonly DevtoolsRow[],
): DevtoolsDetails | undefined {
  if (!row || row.selection.kind === "layout") return;
  if (!view) return;
  const node = view.nodes.find((candidate) => candidate.nodeId === row.nodeId);
  if (!node) return missingNodeDetails(row);
  const selection = row.selection;
  const callsite =
    selection.kind === "jsx"
      ? view.jsxCallsites.find(
          (candidate) =>
            candidate.instanceId === selection.instanceId && candidate.nodeId === row.nodeId,
        )
      : undefined;
  const linkedRows = allComponents.filter(
    (candidate) =>
      candidate.selection.kind === "jsx" &&
      candidate.coverage !== "view" &&
      candidate.selection.runtimeInstanceId === view.runtimeInstanceId &&
      candidate.selection.renderId === view.renderId &&
      candidate.nodeId === node.nodeId,
  );
  return {
    title: row.label,
    ...inspectedValues(view, node, callsite),
    ...(callsite ? { sourceId: callsite.sourceId } : {}),
    ...(node.kind !== "unobserved" ? { builderSourceId: node.sourceId } : {}),
    ...(node.kind !== "unobserved" && node.semanticId ? { semanticId: node.semanticId } : {}),
    nodeId: node.nodeId,
    coverage: node.coverage,
    ...(node.bounds ? { bounds: node.bounds } : {}),
    childIds: node.childIds,
    linkedRows,
    ...builderField(view, node, selection),
  };
}

function eventViewId(event: ObservationRecordingSnapshot["events"][number]): number | undefined {
  const { target } = event;
  switch (target.kind) {
    case "view":
      return target.runtimeInstanceId;
    case "component":
    case "user-action":
      return target.ownerView?.runtimeInstanceId;
    case "store-action":
    case "api-call":
    case "task":
    case "storage-operation":
    case "invalidation-callsite":
      return undefined;
  }
}

function privateDevtoolsEvent(event: ObservationRecordingSnapshot["events"][number]): boolean {
  const { target } = event;
  if (target.kind === "view") return target.roleId === MOD__DEVTOOLS_ID;
  return "ownerView" in target && target.ownerView?.roleId === MOD__DEVTOOLS_ID;
}

function eventDetail(event: ObservationRecordingSnapshot["events"][number]): string {
  const { target } = event;
  switch (target.kind) {
    case "view":
      return target.roleId;
    case "component":
      return target.symbolId;
    case "api-call":
      return `${target.apiId} · ${target.sourceId}`;
    case "task":
      return target.sourceId;
    case "invalidation-callsite":
      return target.causeActionId
        ? `${target.sourceId} ← ${target.causeActionId}`
        : target.sourceId;
    case "user-action":
      return "user action";
    case "store-action":
      return "store action";
    case "storage-operation":
      return "storage operation";
  }
}

function eventMatchesSelection(
  event: ObservationRecordingSnapshot["events"][number],
  selected: DevtoolsRow | undefined,
): boolean {
  if (!selected) return true;
  if (selected.selection.kind === "layout")
    return selected.viewIds?.includes(eventViewId(event) ?? -1) ?? false;
  const viewId = selected.selection.runtimeInstanceId;
  if (eventViewId(event) !== viewId) return false;
  if (event.target.kind === "view") return true;
  if (selected.selection.kind === "jsx" && event.target.kind === "component")
    return event.target.symbolId === selected.sourceId;
  return true;
}

function eventRows(
  recording: ObservationRecordingSnapshot,
  selected: DevtoolsRow | undefined,
): DevtoolsEventRow[] {
  return recording.events
    .filter((event) => !privateDevtoolsEvent(event) && eventMatchesSelection(event, selected))
    .slice(-EVENT_LIMIT)
    .map((event) => ({
      sequence: event.sequence,
      title: event.kind,
      detail: eventDetail(event),
      durationMs: event.durationMs,
      outcome: event.outcome,
    }));
}

const viewIndexes = new WeakMap<
  ComponentTreeView,
  { parents: Map<number, number>; names: Map<number, string> }
>();

function viewIndex(view: ComponentTreeView) {
  let index = viewIndexes.get(view);
  if (!index) {
    const parents = new Map<number, number>();
    for (const node of view.nodes)
      for (const childId of node.childIds) parents.set(childId, node.nodeId);
    const names = new Map<number, string>();
    for (const callsite of view.jsxCallsites)
      if (callsite.kind === "component" && callsite.name && !names.has(callsite.nodeId))
        names.set(callsite.nodeId, callsite.name);
    index = { parents, names };
    viewIndexes.set(view, index);
  }
  return index;
}

function namedComponentNode(
  view: ComponentTreeView,
  nodeId: number,
): { nodeId: number; name: string } | undefined {
  const { parents, names } = viewIndex(view);
  const visited = new Set<number>();
  for (let current: number | undefined = nodeId; current !== undefined;) {
    if (visited.has(current)) return;
    visited.add(current);
    const name = names.get(current);
    if (name) return { nodeId: current, name };
    if (current === view.rootId)
      return { nodeId: current, name: roleComponentLabel(roleLabel(view.roleId)) };
    current = parents.get(current);
  }
  return;
}

function pickerCandidates(
  snapshot: ComponentTreeSnapshot,
  views: readonly ComponentTreeView[],
): DevtoolsCandidate[] {
  return snapshot.picker.candidates.flatMap(({ reference, pinned }) => {
    const view = views.find(
      (candidate) =>
        candidate.runtimeInstanceId === reference.runtimeInstanceId &&
        candidate.renderId === reference.renderId,
    );
    if (!view) return [];
    const target = namedComponentNode(view, reference.nodeId);
    if (!target) return [];
    const node = view.nodes.find((candidate) => candidate.nodeId === target.nodeId);
    if (!node || node.kind === "unobserved") return [];
    return [
      {
        reference: { ...reference, nodeId: target.nodeId },
        pinned,
        label: target.name,
        sourceId: node.sourceId,
        ...(node.bounds ? { bounds: node.bounds } : {}),
      },
    ];
  });
}

function pickerPreviewDetails(
  snapshot: ComponentTreeSnapshot,
  candidates: readonly DevtoolsCandidate[],
  views: readonly ComponentTreeView[],
  allComponents: readonly DevtoolsRow[],
): DevtoolsDetails | undefined {
  if (!snapshot.picker.enabled || candidates.length !== 1) return;
  const reference = candidates[0]?.reference;
  if (!reference) return;
  const view = views.find(
    (candidate) =>
      candidate.runtimeInstanceId === reference.runtimeInstanceId &&
      candidate.renderId === reference.renderId,
  );
  if (!view) return;
  const row = allComponents.find(
    (candidate) =>
      candidate.selection.kind === "jsx" &&
      candidate.selection.runtimeInstanceId === view.runtimeInstanceId &&
      candidate.selection.renderId === view.renderId &&
      candidate.nodeId === reference.nodeId &&
      !candidate.label.startsWith("<") &&
      !candidate.label.startsWith("Component #"),
  );
  return row ? selectedDetails(view, row, allComponents) : undefined;
}

function visibleRows(rows: DevtoolsRow[], mode: DevtoolsMode, collecting: boolean) {
  return collecting && mode !== "components" ? [] : rows;
}

function droppedTotals(views: readonly ComponentTreeView[]) {
  return views.reduce(
    (totals, view) => ({
      nodes: totals.nodes + view.droppedNodes,
      attachments: totals.attachments + view.droppedAttachments,
      jsxCallsites: totals.jsxCallsites + view.droppedJsxCallsites,
    }),
    { nodes: 0, attachments: 0, jsxCallsites: 0 },
  );
}

export function stateWriter({ cause, callers, sourceId }: StateWrite): string {
  if (sourceId.startsWith("src/devtools/")) return "devtools";
  if (cause) return callers ? `${cause} → ${callers}` : cause;
  return callers ? `${callers} · ${sourceId}` : `background · ${sourceId}`;
}

function stateRows(
  state: StateInspection | undefined,
  writes: readonly StateWrite[],
  expandedState: ReadonlySet<string> = new Set(),
): DevtoolsStateRow[] {
  const lastWriter = new Map(writes.map((write) => [write.key, stateWriter(write)]));
  return (state ?? []).map(({ key, value, parsed, full }) => {
    const writtenBy = lastWriter.get(key);
    const preview = value.value ?? "";
    const expandable = full !== undefined && full !== preview;
    const expanded = expandable && expandedState.has(key);
    return {
      key,
      value: expanded ? (full ?? preview) : preview,
      parsed,
      ...(writtenBy ? { writtenBy } : {}),
      ...(expandable ? { expandable: true, expanded } : {}),
    };
  });
}

function stateJsonText(entry: StateInspection[number]): string {
  return entry.full ?? entry.value.value ?? "";
}

const parsedStateCache = new WeakMap<StateInspection[number], { value: unknown; ok: boolean }>();

function parseStateJson(entry: StateInspection[number]): { value: unknown; ok: boolean } {
  let parsed = parsedStateCache.get(entry);
  if (!parsed) {
    try {
      parsed = { value: JSON.parse(stateJsonText(entry)), ok: true };
    } catch {
      parsed = { value: undefined, ok: false };
    }
    parsedStateCache.set(entry, parsed);
  }
  return parsed;
}

function stateKind(value: unknown): DevtoolsStateTreeNode["kind"] {
  if (Array.isArray(value)) return "array";
  if (value === null) return "null";
  if (typeof value === "object") return "object";
  if (typeof value === "string") return "string";
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  return "other";
}

function stateValueText(value: unknown): string {
  if (Array.isArray(value)) return `Array (${value.length} items)`;
  if (typeof value === "object" && value !== null)
    return `Object (${Object.keys(value).length} keys)`;
  if (typeof value === "string") return JSON.stringify(value);
  return String(value);
}

function statePathSegment(segment: string | number): string {
  return `[${JSON.stringify(segment)}]`;
}

type FlattenContext = {
  storeKey: string;
  toggled: ReadonlySet<string>;
  needle: string;
  out: DevtoolsStateTreeNode[];
};

function stateTreeNode(
  context: FlattenContext,
  value: unknown,
  label: string,
  path: string,
  depth: number,
): DevtoolsStateTreeNode {
  const kind = stateKind(value);
  const expandable = kind === "object" || kind === "array";
  const node: DevtoolsStateTreeNode = {
    path,
    label,
    depth,
    kind,
    value: stateValueText(value),
    expandable,
    expanded: expandable && depth < 2 !== context.toggled.has(path),
    editable: true,
    copyText: expandable ? "" : (JSON.stringify(value) ?? String(value)),
    ...(expandable
      ? {}
      : {
          editText: `${context.storeKey}${path}=${
            typeof value === "string" ? JSON.stringify(value) : String(value)
          }`,
        }),
  };
  if (expandable) {
    let editText: string | undefined;
    Object.defineProperty(node, "editText", {
      enumerable: true,
      get: () => (editText ??= `${context.storeKey}${path}=${JSON.stringify(value)}`),
    });
    let copyText: string | undefined;
    Object.defineProperty(node, "copyText", {
      enumerable: true,
      get: () => (copyText ??= JSON.stringify(value, null, 2) ?? String(value)),
    });
  }
  return node;
}

function flattenChildren(
  context: FlattenContext,
  value: unknown,
  kind: DevtoolsStateTreeNode["kind"],
  path: string,
  depth: number,
): boolean {
  let matches = false;
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length && context.out.length < STATE_TREE_MAX_NODES; index++)
      matches =
        flattenStateTree(context, value[index], String(index), `${path}[${index}]`, depth) ||
        matches;
  } else if (kind === "object") {
    for (const [segment, child] of Object.entries(value as Record<string, unknown>)) {
      if (context.out.length >= STATE_TREE_MAX_NODES) break;
      matches =
        flattenStateTree(context, child, segment, `${path}${statePathSegment(segment)}`, depth) ||
        matches;
    }
  }
  return matches;
}

function flattenStateTree(
  context: FlattenContext,
  value: unknown,
  label: string,
  path: string,
  depth: number,
): boolean {
  const { needle, out } = context;
  if (out.length >= STATE_TREE_MAX_NODES) return false;
  const node = stateTreeNode(context, value, label, path, depth);
  const selfMatches = !needle || `${label} ${node.value} ${path}`.toLowerCase().includes(needle);
  if (depth >= STATE_TREE_MAX_DEPTH) {
    if (!selfMatches) return false;
    out.push(node);
    return true;
  }
  if (!node.expanded && !needle) {
    out.push(node);
    return true;
  }
  const insertAt = out.length;
  out.push(node);
  const childMatches = flattenChildren(context, value, node.kind, path, depth + 1);
  if (!selfMatches && !childMatches) {
    out.length = insertAt;
    return false;
  }
  return true;
}

function stateTreeNodes(
  storeKey: string,
  value: unknown,
  toggled: ReadonlySet<string>,
  query: string,
): DevtoolsStateTreeNode[] {
  const out: DevtoolsStateTreeNode[] = [];
  const context = { storeKey, toggled, needle: query.trim().toLowerCase(), out };
  flattenStateTree(context, value, "state", "", 0);
  return out;
}

type StateInspectorInput = {
  state: StateInspection | undefined;
  writes: readonly StateWrite[];
  selectedStateKey: string | undefined;
  storeQuery: string;
  stateQuery: string;
  toggled: ReadonlySet<string>;
};

const STATE_GROUP_ORDER = ["Workspace", "Agents", "Usage", "Tasks", "Files", "Ports", "Review"];

function stateGroupRank(group: string): number {
  const rank = STATE_GROUP_ORDER.indexOf(group);
  return rank < 0 ? STATE_GROUP_ORDER.length : rank;
}

function stateSummary(entry: StateInspection[number]): string {
  if (entry.summary !== undefined) return entry.summary;
  if (!entry.parsed) return "invalid";
  const parsed = parseStateJson(entry);
  if (!parsed.ok) return "invalid";
  if (parsed.value === undefined) return "not set";
  return stateValueText(parsed.value);
}

function stateStoreRows(
  entries: StateInspection,
  lastWriter: ReadonlyMap<string, string>,
  needle: string,
  selectedKey: string | undefined,
): DevtoolsStateStore[] {
  return entries
    .filter(
      (entry) =>
        !needle ||
        entry.key.toLowerCase().includes(needle) ||
        (entry.group ?? "").toLowerCase().includes(needle) ||
        (entry.source ?? "").toLowerCase().includes(needle),
    )
    .map((entry) => {
      const writtenBy = lastWriter.get(entry.key);
      const dot = entry.key.indexOf(".");
      return {
        key: entry.key,
        label: dot < 0 ? entry.key : entry.key.slice(dot + 1),
        group: entry.group ?? "Workspace",
        source: entry.source ?? "defineState registry",
        summary: stateSummary(entry),
        registered: entry.registered ?? true,
        parsed: entry.parsed,
        ...(writtenBy ? { writtenBy } : {}),
        selected: entry.key === selectedKey,
      };
    })
    .sort(
      (left, right) =>
        stateGroupRank(left.group) - stateGroupRank(right.group) ||
        left.group.localeCompare(right.group) ||
        left.label.localeCompare(right.label),
    );
}

type StateInspectorResult = Pick<
  DevtoolsViewModel,
  | "stateStores"
  | "stateStoreTotal"
  | "stateStoreQuery"
  | "selectedStateInfo"
  | "selectedStateKey"
  | "stateTree"
>;

function stateInspector(input: StateInspectorInput): StateInspectorResult {
  const { state, writes, selectedStateKey, storeQuery, stateQuery, toggled } = input;
  const entries = state ?? [];
  const lastWriter = new Map(writes.map((write) => [write.key, stateWriter(write)]));
  const needle = storeQuery.trim().toLowerCase();
  const unmarked = stateStoreRows(entries, lastWriter, needle, undefined);
  const selectedKey =
    unmarked.find((store) => store.key === selectedStateKey)?.key ?? unmarked[0]?.key;
  const selected = entries.find((entry) => entry.key === selectedKey);
  const stateStores = unmarked.map((store) => ({ ...store, selected: store.key === selectedKey }));
  if (!selected)
    return {
      stateStores,
      stateStoreTotal: entries.length,
      stateStoreQuery: storeQuery,
      stateTree: [],
    };
  const parsed = parseStateJson(selected);
  const stateTree = parsed.ok
    ? stateTreeNodes(selected.key, parsed.value, toggled, stateQuery)
    : [
        {
          path: "",
          label: "state",
          depth: 0,
          kind: "other" as const,
          value: stateJsonText(selected),
          expandable: false,
          expanded: false,
          editable: false,
          copyText: stateJsonText(selected),
        },
      ];
  return {
    stateStores,
    stateStoreTotal: entries.length,
    stateStoreQuery: storeQuery,
    selectedStateInfo: {
      key: selected.key,
      group: selected.group ?? "Workspace",
      source: selected.source ?? "defineState registry",
      summary: parsed.ok ? stateValueText(parsed.value) : stateSummary(selected),
      registered: selected.registered ?? true,
    },
    selectedStateKey: selected.key,
    stateTree,
  };
}

function stateEditEntry(
  state: StateInspection | undefined,
  editKey: string,
): StateInspection[number] | undefined {
  return [...(state ?? [])]
    .sort((left, right) => right.key.length - left.key.length)
    .find((candidate) => editKey === candidate.key || editKey.startsWith(`${candidate.key}[`));
}

function stateEditSegments(pathText: string): (string | number)[] {
  return [...pathText.matchAll(/\[("(?:[^"\\]|\\.)*"|\d+)\]/g)].map(
    (match) => JSON.parse(match[1] ?? '""') as string | number,
  );
}

function assignStatePath(
  root: unknown,
  segments: readonly (string | number)[],
  value: unknown,
): boolean {
  let target: unknown = root;
  for (const segment of segments.slice(0, -1)) {
    if (typeof target !== "object" || target === null) return false;
    target = (target as Record<string | number, unknown>)[segment];
  }
  if (typeof target !== "object" || target === null) return false;
  const last = segments.at(-1);
  if (last === undefined) return false;
  (target as Record<string | number, unknown>)[last] = value;
  return true;
}

export function applyStateEdit(
  state: StateInspection | undefined,
  text: string,
): { key: string; value: unknown } | undefined {
  const edit = parseEdit(text);
  if (!edit) return;
  const entry = stateEditEntry(state, edit.key);
  if (!entry || edit.key === entry.key) return edit;
  const parsed = parseStateJson(entry);
  if (!parsed.ok) return;
  const segments = stateEditSegments(edit.key.slice(entry.key.length));
  if (segments.length === 0) return;
  const root: unknown = JSON.parse(JSON.stringify(parsed.value));
  if (!assignStatePath(root, segments, edit.value)) return;
  return { key: entry.key, value: root };
}

export function clockTime(timestampMs: number): string {
  const date = new Date(timestampMs);
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function timelineGroups(writes: readonly StateWrite[], query: string): DevtoolsTimelineGroup[] {
  const needle = query.trim().toLowerCase();
  const groups: {
    id: string;
    time: string;
    origin: string;
    cause: string;
    writes: DevtoolsTimelineWrite[];
  }[] = [];
  for (const write of [...writes].reverse()) {
    const cause = stateWriter(write);
    if (needle && !`${write.key}\n${cause}`.toLowerCase().includes(needle)) continue;
    const { sequence, key, changes } = write;
    const origin = write.traceId ?? cause;
    const last = groups.at(-1);
    if (last?.origin === origin) last.writes.push({ sequence, key, changes });
    else
      groups.push({
        id: String(sequence),
        time: clockTime(write.timestampMs),
        origin,
        cause,
        writes: [{ sequence, key, changes }],
      });
  }
  return groups.map(({ id, time, cause, writes: groupWrites }) => ({
    id,
    time,
    cause,
    writes: groupWrites,
  }));
}

type RegistryEntry = { file: string; uses: number; variants: string };

function variantsText(variants: Readonly<Record<string, string[]>> | undefined): string {
  return Object.entries(variants ?? {})
    .map(([group, options]) => `${group}: ${options.join(" | ")}`)
    .join("; ");
}

function registryRows(views: readonly ComponentTreeView[], aot: AotTree | undefined) {
  const rows = new Map<string, RegistryEntry>();
  for (const [name, file] of Object.entries(aot?.components ?? {}))
    rows.set(name, { file, uses: 0, variants: "" });
  const sites = views.flatMap((view) => view.jsxCallsites);
  for (const site of sites) {
    if (site.kind !== "component" || !site.name) continue;
    const row = rows.get(site.name) ?? { file: "", uses: 0, variants: "" };
    rows.set(site.name, {
      ...row,
      uses: row.uses + 1,
      variants: row.variants || variantsText(site.inspection?.styles?.variants),
    });
  }
  return [...rows].map(([name, row]): DevtoolsRegistryRow => ({ name, ...row }));
}

function stateTabPart(input: DevtoolsModelInput): StateInspectorResult {
  return stateInspector({
    state: input.state,
    writes: input.stateWrites ?? [],
    selectedStateKey: input.selectedStateKey,
    storeQuery: input.stateStoreQuery ?? "",
    stateQuery: input.stateQuery ?? "",
    toggled: input.toggledStatePaths ?? new Set(),
  });
}

function consoleTabPart(input: DevtoolsModelInput) {
  return {
    console:
      input.mode === "console"
        ? (input.console ?? [])
            .slice(-CONSOLE_LIMIT)
            .map(({ sequence, level, text }) => ({ sequence, level, text }))
        : [],
  };
}

function inspectorTabRows({
  mode,
  state,
  stateWrites,
  expandedState,
  timelineQuery,
  views,
  aot,
}: {
  mode: DevtoolsModelInput["mode"];
  state: DevtoolsModelInput["state"];
  stateWrites: NonNullable<DevtoolsModelInput["stateWrites"]>;
  expandedState: DevtoolsModelInput["expandedState"];
  timelineQuery: string;
  views: readonly ComponentTreeView[];
  aot: AotTree | undefined;
}) {
  return {
    stateRows:
      mode === "state" || mode === "timeline" ? stateRows(state, stateWrites, expandedState) : [],
    timeline: mode === "timeline" ? timelineGroups(stateWrites, timelineQuery) : [],
    registry: mode === "registry" ? registryRows(views, aot) : [],
  };
}

function inspectorTabs(
  input: DevtoolsModelInput,
  views: readonly ComponentTreeView[],
  aot: AotTree | undefined,
) {
  const {
    mode,
    state,
    stateWrites = [],
    expandedState,
    stateStoreQuery = "",
    timelineQuery = "",
    editingStatePath,
    selectedTimelineSequence,
  } = input;
  const emptyState: StateInspectorResult = {
    stateStores: [],
    stateStoreTotal: state?.length ?? 0,
    stateStoreQuery,
    stateTree: [],
  };
  return {
    ...consoleTabPart(input),
    ...inspectorTabRows({ mode, state, stateWrites, expandedState, timelineQuery, views, aot }),
    ...(mode === "state" ? stateTabPart(input) : emptyState),
    ...(editingStatePath !== undefined ? { editingStatePath } : {}),
    ...(selectedTimelineSequence !== undefined ? { selectedTimelineSequence } : {}),
  };
}

export function createDevtoolsModel(input: DevtoolsModelInput): DevtoolsViewModel {
  const aot = input.aot ?? bundledAotTree();
  return buildDevtoolsModel(
    { ...input, aot },
    new DevtoolsRows(input.snapshot, aotLayoutTree(aot, input.layout), aot?.callsites ?? {}),
  );
}

function pickedFields(
  input: DevtoolsModelInput,
  selectedRow: DevtoolsRow | undefined,
): Pick<DevtoolsViewModel, "pickedRowId" | "pickedPulse"> {
  const pickedRowId = input.pickedRowId && selectedRow ? selectedRow.id : input.pickedRowId;
  return {
    ...(pickedRowId ? { pickedRowId } : {}),
    ...(input.pickedPulse !== undefined ? { pickedPulse: input.pickedPulse } : {}),
  };
}

function treeDetails({
  input,
  snapshot,
  views,
  candidates,
  selectedView,
  selectedRow,
  allComponents,
}: {
  input: DevtoolsModelInput;
  snapshot: ComponentTreeSnapshot;
  views: readonly ComponentTreeView[];
  candidates: ReturnType<typeof pickerCandidates>;
  selectedView: ComponentTreeView | undefined;
  selectedRow: DevtoolsRow | undefined;
  allComponents: readonly DevtoolsRow[];
}): DevtoolsDetails | undefined {
  return (
    (selectedRow ? undefined : pickerPreviewDetails(snapshot, candidates, views, allComponents)) ??
    (selectedRow ? layoutDetails(selectedRow, allComponents, input.layoutBounds) : undefined) ??
    selectedDetails(selectedView, selectedRow, allComponents)
  );
}

function emptyTreePart(input: DevtoolsModelInput) {
  return {
    rows: [],
    treeAllExpanded: false,
    ...pickedFields(input, undefined),
    picker: { enabled: input.snapshot.picker.enabled, candidates: [] },
  };
}

function selectedViewFor(
  views: readonly ComponentTreeView[],
  selectedRow: DevtoolsRow | undefined,
): ComponentTreeView | undefined {
  if (!selectedRow) return undefined;
  const { runtimeInstanceId, renderId } = selectedRow.selection;
  return (
    views.find(
      (view) => view.runtimeInstanceId === runtimeInstanceId && view.renderId === renderId,
    ) ??
    views.find(
      (view) =>
        view.runtimeInstanceId === runtimeInstanceId &&
        view.nodes.some((node) => node.nodeId === selectedRow.nodeId),
    )
  );
}

function treeVisibleRows(
  allRows: DevtoolsRow[],
  selectedRow: DevtoolsRow | undefined,
  query: string,
  expanded: ReadonlySet<string>,
): DevtoolsRow[] {
  if (!query.trim()) return collapsedRows(allRows, expanded);
  const matching = allRows.filter((row) => matchesQuery(row, query));
  return searchRows(
    allRows,
    selectedRow && !matching.includes(selectedRow) ? [...matching, selectedRow] : matching,
  );
}

function treeModelPart(
  input: DevtoolsModelInput,
  treeRows: DevtoolsRows,
): Pick<
  DevtoolsViewModel,
  "rows" | "treeAllExpanded" | "selectedRow" | "pickedRowId" | "pickedPulse" | "details" | "picker"
> {
  const { snapshot, mode, query, selection, expanded = new Set(), collecting = false } = input;
  if (mode !== "components" && mode !== "builders" && mode !== "events")
    return emptyTreePart(input);
  const { views } = treeRows;
  const allComponents = treeRows.componentRows(collecting);
  const allRows = modeRows(mode, allComponents, treeRows);
  const selectedRow = resolveSelectedRow(allRows, selection);
  const rows = treeVisibleRows(allRows, selectedRow, query, expanded);
  const selectedView = selectedViewFor(views, selectedRow);
  const candidates = pickerCandidates(snapshot, views);
  const details = treeDetails({
    input,
    snapshot,
    views,
    candidates,
    selectedView,
    selectedRow,
    allComponents,
  });
  const expandableKeys = expandableTreeKeys(allRows);
  return {
    rows: visibleRows(rows, mode, collecting),
    treeAllExpanded: expandableKeys.length > 0 && expandableKeys.every((key) => expanded.has(key)),
    ...(selectedRow ? { selectedRow } : {}),
    ...pickedFields(input, selectedRow),
    ...(details ? { details } : {}),
    picker: { enabled: snapshot.picker.enabled, candidates },
  };
}

export function buildDevtoolsModel(
  input: DevtoolsModelInput,
  treeRows: DevtoolsRows,
): DevtoolsViewModel {
  const { snapshot, recording, mode, query, collecting = false, aot } = input;
  const tree = treeModelPart(input, treeRows);
  const dropped = droppedTotals(treeRows.views);
  return {
    mode,
    query,
    collecting,
    ...tree,
    events:
      mode === "state" || mode === "timeline" || mode === "console" || mode === "registry"
        ? []
        : eventRows(recording, tree.selectedRow),
    ...inspectorTabs(input, treeRows.views, aot),
    dropped: {
      views: snapshot.droppedViews,
      ...dropped,
      events: recording.droppedEvents,
      pickCandidates: snapshot.picker.droppedCandidates,
    },
  };
}
