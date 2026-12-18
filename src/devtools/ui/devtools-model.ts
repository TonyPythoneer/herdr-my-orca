import type { ConsoleEntry } from "@/devtools/observability/console-capture";
import type { ValuePreview } from "@/devtools/store/value-preview";
import type { ComponentInspection } from "@/devtools/observability/component-inspection";
import type { StateInspection } from "@/devtools/observability/shared-state-inspection";
import type { StateWrite } from "@/devtools/observability/state-writes";
import type {
  ComponentTreeNode,
  ComponentTreeSnapshot,
  ComponentTreeView,
} from "@/devtools/observability/component-tree";
import type { ObservationRecordingSnapshot } from "@/devtools/observability/recorder";
import { MOD__DEVTOOLS_ID } from "@/settings/definitions/mod-ids";
import {
  DEVTOOLS__BUILDER_ROW_ID_PREFIX,
  DEVTOOLS__COMPONENT_ROW_ID_PREFIX,
} from "@/settings/definitions/ui-ids/devtools-ids";
import { type AotTree, bundledAotTree } from "@/devtools/ui/aot-tree";
import {
  aotLayoutTree,
  layoutComponentRows,
  layoutSkeletonRows,
  type LayoutTreeNode,
} from "@/devtools/ui/layout-tree";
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
  DevtoolsTimelineGroup,
  DevtoolsTimelineWrite,
  DevtoolsViewModel,
} from "@/devtools/ui/devtools-view.types";

type DevtoolsModelInput = {
  snapshot: ComponentTreeSnapshot;
  recording: ObservationRecordingSnapshot;
  mode: DevtoolsMode;
  query: string;
  selection?: DevtoolsSelection;
  console?: readonly ConsoleEntry[];
  expanded?: ReadonlySet<string>;
  layout?: unknown;
  collecting?: boolean;
  aot?: AotTree;
  state?: StateInspection;
  stateWrites?: readonly StateWrite[];
  expandedState?: ReadonlySet<string>;
  timelineQuery?: string;
};
const EVENT_LIMIT = 40;
const CONSOLE_LIMIT = 100;
function valueLines(
  preview: ValuePreview | undefined,
  changed: readonly string[] | undefined,
  provenance: Readonly<Record<string, string>> = {},
): string[] | undefined {
  if (!preview) return;
  const changedKeys = new Set(changed);
  return Object.entries(preview).map(
    ([key, value]) =>
      `${changedKeys.has(key) ? "* " : ""}${key} = ${value}${provenance[key] ? `  ‹${provenance[key]}›` : ""}`,
  );
}

function styleInspectionLines(styles: ComponentInspection["styles"]): string[] | undefined {
  if (!styles) return undefined;
  const selection = Object.entries(styles.selection)
    .map(([group, value]) => `${group}=${value}`)
    .join(" ");
  const slotLines = Object.entries(styles.slots).flatMap(([slot, { value, layers }]) =>
    Object.entries(value).map(
      ([property, text]) => `${slot}.${property} = ${text}  ‹${layers[property] ?? "component"}›`,
    ),
  );
  return [
    `selection ${selection}`,
    ...(styles.compounds.length > 0 ? [`compounds ${styles.compounds.join(", ")}`] : []),
    ...slotLines,
  ];
}

function formInspectionLines(form: ComponentInspection["form"]): string[] | undefined {
  if (!form) return undefined;
  return [
    ...(valueLines(form.state, undefined) ?? []),
    ...Object.entries(form.errors).map(([name, found]) => `error ${name}: ${found.join("; ")}`),
    `submitting = ${form.submitting}`,
  ];
}

function propInspectionLines(inspection: ComponentInspection): string[] {
  const defaulted = Object.entries(inspection.styles?.selection ?? {})
    .filter(([group]) => inspection.provenance[group] === "default")
    .map(([group, value]) => `${group} = ${JSON.stringify(value)}  ‹default›`);
  return [...(valueLines(inspection.props, undefined, inspection.provenance) ?? []), ...defaulted];
}

function inspectionLines(
  inspection: ComponentInspection | undefined,
): Pick<DevtoolsDetails, "props" | "styles" | "items" | "slots" | "form"> {
  if (!inspection) return {};
  const props = propInspectionLines(inspection);
  const styles = styleInspectionLines(inspection.styles);
  const form = formInspectionLines(inspection.form);
  const { items, slots } = inspection;
  return {
    ...(props.length > 0 ? { props } : {}),
    ...(styles ? { styles } : {}),
    ...(items ? { items: valueLines(items, undefined) ?? [] } : {}),
    ...(slots ? { slots: Object.entries(slots).map(([name, fn]) => `${name} = ${fn}`) } : {}),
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
  return rows.map((row, index) => {
    path.length = row.depth;
    siblings.length = row.depth + 1;
    const seen = (siblings[row.depth] ??= new Map());
    const occurrence = seen.get(row.label) ?? 0;
    seen.set(row.label, occurrence + 1);
    path.push(`${row.label}@${occurrence}`);
    siblings.push(new Map());
    const next = rows[index + 1];
    return {
      ...row,
      treeKey: path.join("/"),
      expandable: next !== undefined && next.depth > row.depth,
    };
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
    if (collecting) return (this.skeleton ??= withTreeKeys(layoutSkeletonRows(this.layout)));
    return (this.components ??= withTreeKeys(
      layoutComponentRows(this.views, viewComponentRows, this.layout, this.callsites),
    ));
  }

  builderRows(): DevtoolsRow[] {
    return (this.builders ??= builderRows(this.views));
  }
}

const DEFAULT_OPEN_DEPTH = 1;

export function treeRowOpen(row: DevtoolsRow, flipped: ReadonlySet<string>): boolean {
  if (row.treeKey === undefined) return false;
  const defaultOpen = row.depth < DEFAULT_OPEN_DEPTH || row.revealsNativeTerminal === true;
  return defaultOpen !== flipped.has(row.treeKey);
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
  }
  return rows;
}

export function matchesQuery(row: DevtoolsRow, query: string): boolean {
  if (!query) return true;
  const normalized = query.trim().toLocaleLowerCase();
  return `${row.group} ${row.label} ${row.description} ${row.coverage} ${row.semanticId ?? ""}`
    .toLocaleLowerCase()
    .includes(normalized);
}

export function sameSelection(left: DevtoolsSelection, right: DevtoolsSelection): boolean {
  if (left.runtimeInstanceId !== right.runtimeInstanceId || left.nodeId !== right.nodeId)
    return false;
  if (left.kind === "layout" || right.kind === "layout")
    return left.kind === "layout" && right.kind === "layout" && left.layoutId === right.layoutId;
  if (left.kind !== right.kind) return false;
  if (left.kind === "jsx" && right.kind === "jsx" && left.instanceId !== right.instanceId)
    return false;
  return left.renderId === right.renderId || sameObservedTarget(left, right);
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
    "style" | "props" | "state" | "styles" | "items" | "slots" | "form" | "editTarget"
  >
> {
  const propLines = valueLines(callsite?.props, callsite?.changedProps);
  const inspected = inspectionLines(callsite?.inspection);
  const stateLines = valueLines(view.state, view.changedState);
  const editTarget = editTargetFor(node, callsite);
  return {
    ...(node.kind !== "unobserved" && node.style ? { style: node.style } : {}),
    ...(propLines ? { props: propLines } : {}),
    ...inspected,
    ...(stateLines ? { state: stateLines } : {}),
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

function selectedDetails(
  view: ComponentTreeView | undefined,
  row: DevtoolsRow | undefined,
  allComponents: readonly DevtoolsRow[],
): DevtoolsDetails | undefined {
  if (!view || !row) return;
  const node = view.nodes.find((candidate) => candidate.nodeId === row.nodeId);
  if (!node) return;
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
    ...(selection.kind === "jsx" && node.kind !== "unobserved"
      ? { builder: builderRow(view, node, 0) }
      : {}),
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
    const node = view?.nodes.find((candidate) => candidate.nodeId === reference.nodeId);
    if (!node || node.kind === "unobserved") return [];
    return [
      {
        reference,
        pinned,
        label: nodeLabel(node),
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
  const node = view?.nodes.find((candidate) => candidate.nodeId === reference.nodeId);
  if (!view || !node || node.kind === "unobserved") return;
  return selectedDetails(view, builderRow(view, node, 0), allComponents);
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

function inspectorTabs(
  {
    console = [],
    state,
    stateWrites = [],
    expandedState,
    timelineQuery = "",
  }: Pick<
    DevtoolsModelInput,
    "console" | "state" | "stateWrites" | "expandedState" | "timelineQuery"
  >,
  views: readonly ComponentTreeView[],
  aot: AotTree | undefined,
) {
  return {
    console: console
      .slice(-CONSOLE_LIMIT)
      .map(({ sequence, level, text }) => ({ sequence, level, text })),
    stateRows: stateRows(state, stateWrites, expandedState),
    timeline: timelineGroups(stateWrites, timelineQuery),
    registry: registryRows(views, aot),
  };
}

export function createDevtoolsModel(input: DevtoolsModelInput): DevtoolsViewModel {
  const aot = input.aot ?? bundledAotTree();
  return buildDevtoolsModel(
    { ...input, aot },
    new DevtoolsRows(input.snapshot, aotLayoutTree(aot, input.layout), aot?.callsites ?? {}),
  );
}

export function buildDevtoolsModel(
  {
    snapshot,
    recording,
    mode,
    query,
    selection,
    console,
    expanded = new Set(),
    collecting = false,
    state,
    stateWrites,
    expandedState,
    timelineQuery,
    aot,
  }: DevtoolsModelInput,
  treeRows: DevtoolsRows,
): DevtoolsViewModel {
  const { views } = treeRows;
  const allComponents = treeRows.componentRows(collecting);
  const allRows = modeRows(mode, allComponents, treeRows);
  const matching = query ? allRows.filter((row) => matchesQuery(row, query)) : allRows;
  const rows =
    mode === "components" && !query.trim() ? collapsedRows(matching, expanded) : matching;
  const selectedRow = selection
    ? matching.find((row) => sameSelection(row.selection, selection))
    : undefined;
  const selectedView = selectedRow
    ? views.find(
        (view) =>
          view.runtimeInstanceId === selectedRow.selection.runtimeInstanceId &&
          view.renderId === selectedRow.selection.renderId,
      )
    : undefined;
  const dropped = droppedTotals(views);
  const candidates = pickerCandidates(snapshot, views);
  const details =
    pickerPreviewDetails(snapshot, candidates, views, allComponents) ??
    selectedDetails(selectedView, selectedRow, allComponents);
  return {
    mode,
    query,
    collecting,
    rows: visibleRows(rows, mode, collecting),
    ...(selectedRow ? { selectedRow } : {}),
    ...(details ? { details } : {}),
    events: eventRows(recording, selectedRow),
    picker: {
      enabled: snapshot.picker.enabled,
      candidates,
    },
    ...inspectorTabs({ console, state, stateWrites, expandedState, timelineQuery }, views, aot),
    dropped: {
      views: snapshot.droppedViews,
      ...dropped,
      events: recording.droppedEvents,
      pickCandidates: snapshot.picker.droppedCandidates,
    },
  };
}
