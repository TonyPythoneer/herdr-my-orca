import { Input, InputState } from "gpui-base";
import { closeOverlay, layout as hostLayout, props, settings, window as appWindow } from "herdr";
import type {
  AsyncContext,
  Context,
  FocusHandle,
  KeyEvent,
  Task,
  View,
  Window as GpuiWindow,
} from "gpui-kit";
import { copyText } from "@/apis/system/clipboard";
import { MOD__DEVTOOLS_ID } from "@/config/definitions/mod-ids";
import {
  DEVTOOLS__BUILDER_ROW_ID_PREFIX,
  DEVTOOLS__COMPONENT_ROW_ID_PREFIX,
  DEVTOOLS__EDIT_INPUT_ID,
  DEVTOOLS__LAYOUT_OUTLINE_ID,
  DEVTOOLS__SEARCH_INPUT_ID,
} from "@/config/definitions/ui-ids/devtools-ids";
import {
  getConsoleEntries,
  subscribeConsoleEntries,
  type ConsoleEntry,
} from "@/vite-plus/inject/observability/console-capture";
import type { ValuePreview } from "@/vite-plus/inject/observability/value-preview";
import {
  type ComponentTreeNode,
  type ComponentTreeSnapshot,
  type ComponentTreeView,
  type ComponentTreeNodeReference,
  type createComponentTreeCollector,
} from "@/vite-plus/inject/observability/component-tree";
import {
  getObservationRecording,
  subscribeObservationRecording,
  type ObservationRecordingSnapshot,
  withoutObservation,
} from "@/vite-plus/inject/observability/recorder";
import { KEYBOARD__ESCAPE_KEY } from "@/config/system-settings/keyboard";
import { parseLayoutConfig } from "@/config/layouts/layout-schema";
import {
  type LayoutRect,
  windowLayoutBounds,
  windowZoom,
} from "@/vite-plus/inject/devtools/layout-bounds";
import { windowOutline } from "@/vite-plus/inject/devtools/pick-highlight";
import {
  currentLayoutTree,
  layoutComponentRows,
  layoutSkeletonRows,
  type LayoutTreeNode,
} from "@/vite-plus/inject/devtools/layout-tree";
import {
  devtoolsView,
  type DevtoolsCandidate,
  type DevtoolsDetails,
  type DevtoolsEditTarget,
  type DevtoolsEventRow,
  type DevtoolsMode,
  type DevtoolsRow,
  type DevtoolsSelection,
  type DevtoolsViewModel,
} from "@/vite-plus/inject/devtools/devtools-view";

type ComponentTreeCollector = ReturnType<typeof createComponentTreeCollector>;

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
};

export type DevtoolsActions = Readonly<{
  setOverride(target: DevtoolsEditTarget, key: string, value: unknown): void;
  clearOverrides(): void;
  highlight(reference: ComponentTreeNodeReference): void;
  clearHighlights(): void;
  refreshTargets(): number | void;
  rescueStuckViews?(): number;
  clearPickHighlight?(): void;
  warmupMs?(): number;
}>;

const NO_ACTIONS: DevtoolsActions = Object.freeze({
  setOverride: () => undefined,
  clearOverrides: () => undefined,
  highlight: () => undefined,
  clearHighlights: () => undefined,
  refreshTargets: () => undefined,
});

const EVENT_LIMIT = 40;
const REFRESH_DELAY_MS = 150;
const CONSOLE_LIMIT = 100;
const OUTLINE_REFRESH_MS = 250;
const POPUP_WINDOW_MARGIN_PX = 8;

function valueLines(
  preview: ValuePreview | undefined,
  changed: readonly string[] | undefined,
): string[] | undefined {
  if (!preview) return;
  const changedKeys = new Set(changed);
  return Object.entries(preview).map(
    ([key, value]) => `${changedKeys.has(key) ? "* " : ""}${key} = ${value}`,
  );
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

class DevtoolsRows {
  readonly views: readonly ComponentTreeView[];
  private components?: DevtoolsRow[];
  private builders?: DevtoolsRow[];
  private skeleton?: DevtoolsRow[];

  constructor(
    snapshot: ComponentTreeSnapshot,
    private readonly layout: LayoutTreeNode,
  ) {
    this.views = snapshot.views.filter((view) => view.roleId !== MOD__DEVTOOLS_ID);
  }

  componentRows(collecting: boolean): DevtoolsRow[] {
    if (collecting) return (this.skeleton ??= withTreeKeys(layoutSkeletonRows(this.layout)));
    return (this.components ??= withTreeKeys(
      layoutComponentRows(this.views, viewComponentRows, this.layout),
    ));
  }

  builderRows(): DevtoolsRow[] {
    return (this.builders ??= builderRows(this.views));
  }
}

const DEFAULT_OPEN_DEPTH = 1;

function treeRowOpen(row: DevtoolsRow, flipped: ReadonlySet<string>): boolean {
  if (row.treeKey === undefined) return false;
  const defaultOpen = row.depth < DEFAULT_OPEN_DEPTH || row.revealsNativeTerminal === true;
  return defaultOpen !== flipped.has(row.treeKey);
}

function ancestorKeys(key: string | undefined) {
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

function matchesQuery(row: DevtoolsRow, query: string): boolean {
  if (!query) return true;
  const normalized = query.trim().toLocaleLowerCase();
  return `${row.group} ${row.label} ${row.description} ${row.coverage} ${row.semanticId ?? ""}`
    .toLocaleLowerCase()
    .includes(normalized);
}

function sameSelection(left: DevtoolsSelection, right: DevtoolsSelection): boolean {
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
): Partial<Pick<DevtoolsDetails, "style" | "props" | "state" | "editTarget">> {
  const propLines = valueLines(callsite?.props, callsite?.changedProps);
  const stateLines = valueLines(view.state, view.changedState);
  const editTarget = editTargetFor(node, callsite);
  return {
    ...(node.kind !== "unobserved" && node.style ? { style: node.style } : {}),
    ...(propLines ? { props: propLines } : {}),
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

export function createDevtoolsModel(input: DevtoolsModelInput): DevtoolsViewModel {
  return buildDevtoolsModel(
    input,
    new DevtoolsRows(input.snapshot, currentLayoutTree(input.layout)),
  );
}

function buildDevtoolsModel(
  {
    snapshot,
    recording,
    mode,
    query,
    selection,
    console = [],
    expanded = new Set(),
    collecting = false,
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
    console: console
      .slice(-CONSOLE_LIMIT)
      .map(({ sequence, level, text }) => ({ sequence, level, text })),
    dropped: {
      views: snapshot.droppedViews,
      ...dropped,
      events: recording.droppedEvents,
      pickCandidates: snapshot.picker.droppedCandidates,
    },
  };
}

function liveLayout(): unknown {
  try {
    return hostLayout();
  } catch {
    return undefined;
  }
}

type LayoutOutline = Readonly<{ rect: LayoutRect; origin: Readonly<{ x: number; y: number }> }>;

function layoutOutline(layoutId: string): LayoutOutline | undefined {
  const live = liveLayout();
  const state = appWindow();
  if (live === undefined || live === null || !state) return;
  const zoom = windowZoom(settings().zoom);
  const viewport = (globalThis.window as unknown as GpuiWindow).viewport_size();
  try {
    const rect = windowLayoutBounds(parseLayoutConfig(live), layoutId, {
      viewport,
      zoom,
      platform: state.platform,
      titlebar: state.titlebar,
    });
    const origin = {
      x: (viewport.width - POPUP_WINDOW_MARGIN_PX) / zoom,
      y: (viewport.height - POPUP_WINDOW_MARGIN_PX) / zoom,
    };
    return rect && { rect, origin };
  } catch {
    return;
  }
}

function selectionForMode(
  selection: DevtoolsSelection | undefined,
  mode: DevtoolsMode,
): DevtoolsSelection | undefined {
  if (!selection) return;
  if (mode === "builders" && selection.kind === "jsx")
    return {
      kind: "builder",
      runtimeInstanceId: selection.runtimeInstanceId,
      renderId: selection.renderId,
      nodeId: selection.nodeId,
      ...(selection.builderSourceId ? { builderSourceId: selection.builderSourceId } : {}),
      ...(selection.semanticId ? { semanticId: selection.semanticId } : {}),
    };
  if (mode === "builders") return selection.kind === "builder" ? selection : undefined;
  return selection.kind === "builder" ? undefined : selection;
}

function overlayId(): string | undefined {
  const input: unknown = props();
  if (typeof input !== "object" || input === null || !("overlay" in input)) return;
  return typeof input.overlay === "string" ? input.overlay : undefined;
}

function notifyInspector(cx: Context): void {
  withoutObservation(() => cx.notify());
}

function sameReference(
  left: ComponentTreeNodeReference,
  right: ComponentTreeNodeReference,
): boolean {
  return (
    left.runtimeInstanceId === right.runtimeInstanceId &&
    left.renderId === right.renderId &&
    left.nodeId === right.nodeId
  );
}

export default class NativeDevtools {
  private readonly collector: ComponentTreeCollector;
  private readonly actions: DevtoolsActions;
  private search?: InputState;
  private edit?: InputState;
  private stopConsoleSubscription?: () => void;
  private refreshTask?: Task;
  private outlineTask?: Task;
  private outlineKey?: string;
  private focusHandle?: FocusHandle;
  private stopTreeSubscription?: () => void;
  private stopRecordingSubscription?: () => void;
  private currentOverlay?: string;
  private mode: DevtoolsMode = "components";
  private selection?: DevtoolsSelection;
  private readonly expanded = new Set<string>();
  private collectingUntil = 0;
  private treePage = 0;
  private closed = false;
  private treeCache?: { snapshot: ComponentTreeSnapshot; layoutKey: string; rows: DevtoolsRows };

  constructor(collector: ComponentTreeCollector, actions: DevtoolsActions = NO_ACTIONS) {
    this.collector = collector;
    this.actions = actions;
  }

  init(_input: unknown, cx: AsyncContext): void {
    this.closed = false;
    this.currentOverlay = overlayId();
    this.focusHandle = cx.focus_handle();
    this.focusHandle.focus();
    this.search = InputState.new({ placeholder: "Search components and builders" });
    this.search.on("change", (_event, eventCx) => {
      this.treePage = 0;
      notifyInspector(eventCx);
    });
    this.search.focus();
    this.edit = InputState.new({ placeholder: "key=value" });
    this.startRecording(cx);
    this.collector.setPicking(false);
    cx.spawn((owner) => this.subscribe(owner));
  }

  private subscribe(cx: AsyncContext): void {
    this.stopTreeSubscription = this.collector.subscribe(() => {
      if (this.closed) return;
      const pinned = this.collector.snapshot().picker.candidates.find((item) => item.pinned);
      if (pinned) this.confirmPick(pinned.reference, cx);
      else this.scheduleRefresh(cx);
    });
    this.stopConsoleSubscription = subscribeConsoleEntries(() => {
      if (this.mode === "console") this.scheduleRefresh(cx);
    });
    this.stopRecordingSubscription = subscribeObservationRecording(() => {
      if (this.mode === "events") this.scheduleRefresh(cx);
    });
  }

  private startRecording(cx: AsyncContext): void {
    const cached = this.collector.snapshot().views.length > 0;
    const warmupMs = this.actions.warmupMs?.() ?? 0;
    if (warmupMs <= 0) {
      this.collector.setRecording(true);
      this.waitForCollection(this.actions.refreshTargets() ?? 0, cx, !cached);
      return;
    }
    if (!cached) this.collectingUntil = Date.now() + warmupMs + REFRESH_DELAY_MS;
    cx.timer.after(warmupMs, (timerCx) => {
      if (!this.closed) this.startRecording(timerCx);
    });
  }

  private waitForCollection(collectMs: number, cx: AsyncContext, showCollecting: boolean): void {
    if (collectMs <= 0) return;
    const waitMs = collectMs + REFRESH_DELAY_MS;
    if (showCollecting) this.collectingUntil = Date.now() + waitMs;
    cx.timer.after(waitMs, (timerCx) => {
      if (this.closed) return;
      this.actions.rescueStuckViews?.();
      withoutObservation(() => timerCx.notify());
    });
  }

  private scheduleRefresh(cx: AsyncContext): void {
    if (this.closed || (this.refreshTask && !this.refreshTask.is_done())) return;
    const task = cx.timer.after(
      REFRESH_DELAY_MS,
      () => {
        this.refreshTask = undefined;
        if (this.closed) return;
        this.actions.rescueStuckViews?.();
        notifyInspector(cx);
      },
      { owner: null },
    );
    this.refreshTask = task.is_done() ? undefined : task;
  }

  close(_cx: AsyncContext): void {
    this.closed = true;
    this.treeCache = undefined;
    this.refreshTask?.cancel();
    this.refreshTask = undefined;
    this.stopOutlineWatch();
    this.collector.setPicking(false);
    this.stopTreeSubscription?.();
    this.stopRecordingSubscription?.();
    this.stopConsoleSubscription?.();
    this.actions.clearHighlights();
    this.collector.setRecording(false);
    this.search?.release();
    this.edit?.release();
    this.focusHandle?.release();
    this.search = undefined;
    this.edit = undefined;
    this.focusHandle = undefined;
  }

  private rowsFor(snapshot: ComponentTreeSnapshot): DevtoolsRows {
    const layout = currentLayoutTree(liveLayout());
    const layoutKey = JSON.stringify(layout);
    const cached = this.treeCache;
    if (cached?.snapshot === snapshot && cached.layoutKey === layoutKey) return cached.rows;
    const rows = new DevtoolsRows(snapshot, layout);
    this.treeCache = { snapshot, layoutKey, rows };
    return rows;
  }

  private model(): DevtoolsViewModel {
    const snapshot = this.collector.snapshot();
    return buildDevtoolsModel(
      {
        snapshot,
        recording: getObservationRecording(),
        mode: this.mode,
        query: this.search?.value() ?? "",
        ...(this.selection ? { selection: this.selection } : {}),
        console: getConsoleEntries(),
        expanded: this.expanded,
        collecting: Date.now() < this.collectingUntil,
      },
      this.rowsFor(snapshot),
    );
  }

  private toggleKey(treeKey: string): void {
    if (!this.expanded.delete(treeKey)) this.expanded.add(treeKey);
  }

  private toggleExpanded(treeKey: string, cx: Context): void {
    this.toggleKey(treeKey);
    notifyInspector(cx);
  }

  private highlightSelection(row: DevtoolsRow): void {
    const selection = row.selection;
    if (selection.kind === "layout") {
      this.actions.clearHighlights();
      return;
    }
    const { runtimeInstanceId, renderId, nodeId } = selection;
    this.actions.highlight({ runtimeInstanceId, renderId, nodeId });
  }

  private applyEdit(cx: Context): void {
    const edit = parseEdit(this.edit?.value() ?? "");
    const target = this.model().details?.editTarget;
    if (!edit || !target) return;
    this.actions.setOverride(target, edit.key, edit.value);
    this.edit?.set_value("");
    notifyInspector(cx);
  }

  private clearEdits(cx: Context): void {
    this.actions.clearOverrides();
    notifyInspector(cx);
  }

  private keepSelectionVisible(): void {
    if (!this.selection || this.model().selectedRow) return;
    if (this.search?.value()) this.search.set_value("");
    if (!this.model().selectedRow) this.selection = undefined;
  }

  private clearSelection(): void {
    this.selection = undefined;
    if (!this.collector.snapshot().picker.enabled) this.actions.clearHighlights();
  }

  private setMode(mode: DevtoolsMode, cx: Context): void {
    if (this.mode === mode) return;
    this.treePage = 0;
    if (mode === "console" || mode === "events") {
      this.mode = mode;
      notifyInspector(cx);
      return;
    }
    const previous = this.selection;
    this.selection = selectionForMode(previous, mode);
    this.mode = mode;
    this.keepSelectionVisible();
    if (previous && !this.selection) this.clearSelection();
    notifyInspector(cx);
  }

  private expandAncestors(row: DevtoolsRow, rows: readonly DevtoolsRow[]): void {
    if (row.treeKey === undefined) return;
    const ancestors = ancestorKeys(row.treeKey);
    for (const ancestor of rows) {
      if (ancestor === row) break;
      const key = ancestor.treeKey;
      if (key && ancestors.has(key) && !treeRowOpen(ancestor, this.expanded)) this.toggleKey(key);
    }
  }

  private select(selection: DevtoolsSelection, cx: Context): void {
    const mode = selection.kind === "builder" ? "builders" : "components";
    const tree = this.rowsFor(this.collector.snapshot());
    const rows =
      mode === "builders"
        ? tree.builderRows()
        : tree.componentRows(Date.now() < this.collectingUntil);
    const row = rows.find((candidate) => sameSelection(candidate.selection, selection));
    if (!row) return;
    const query = this.search?.value();
    if (query && !matchesQuery(row, query)) this.search?.set_value("");
    this.expandAncestors(row, rows);
    this.selection = row.selection;
    if (this.mode !== mode) this.treePage = 0;
    this.mode = mode;
    this.highlightSelection(row);
    notifyInspector(cx);
  }

  private confirmPick(reference: ComponentTreeNodeReference, cx: Context): void {
    const current = this.collector.snapshot();
    const candidate = current.picker.candidates.find(
      (item) => item.pinned && sameReference(item.reference, reference),
    );
    if (!candidate) return;
    const row = this.rowsFor(current)
      .builderRows()
      .find(({ selection }) => sameReference(selection, reference));
    if (!row) return;
    this.mode = "builders";
    this.treePage = 0;
    this.selection = row.selection;
    this.collector.setPicking(false);
    this.keepSelectionVisible();
    if (this.selection) this.actions.highlight(reference);
    notifyInspector(cx);
  }

  private stopPicking(): void {
    this.collector.setPicking(false);
    if (this.selection) this.actions.clearPickHighlight?.();
    else this.actions.clearHighlights();
  }

  private togglePicking(cx: Context): void {
    if (this.collector.snapshot().picker.enabled) this.stopPicking();
    else this.collector.setPicking(true);
    this.actions.refreshTargets();
    notifyInspector(cx);
  }

  private closeWindow(cx: Context): void {
    this.stopPicking();
    if (this.currentOverlay) closeOverlay(this.currentOverlay);
    notifyInspector(cx);
  }

  private handleEscape(cx: Context): void {
    if (this.collector.snapshot().picker.enabled) this.stopPicking();
    else this.closeWindow(cx);
    cx.stop_propagation();
    notifyInspector(cx);
  }

  private onKeyDown(event: KeyEvent, cx: Context): void {
    if (event.key === KEYBOARD__ESCAPE_KEY) this.handleEscape(cx);
  }

  private selectedOutline(): LayoutOutline | undefined {
    const selection = this.selection;
    if (selection?.kind !== "layout" || this.mode !== "components") return;
    if (this.collector.snapshot().picker.enabled) return;
    return layoutOutline(selection.layoutId);
  }

  private stopOutlineWatch(): void {
    this.outlineTask?.cancel();
    this.outlineTask = undefined;
    this.outlineKey = undefined;
  }

  private watchOutline(outline: LayoutOutline | undefined, cx: Context): void {
    if (!outline) {
      this.stopOutlineWatch();
      return;
    }
    this.outlineKey = JSON.stringify(outline);
    if (this.outlineTask && !this.outlineTask.is_done()) return;
    this.outlineTask = cx.timer.every(OUTLINE_REFRESH_MS, (timerCx) => {
      if (this.closed) return;
      if (JSON.stringify(this.selectedOutline()) !== this.outlineKey) notifyInspector(timerCx);
    });
  }

  render(renderCx: Context): ReturnType<View["render"]> {
    if (!this.search || !this.edit || !this.focusHandle) return "Orca DevTools is not initialized";
    const focusHandle = this.focusHandle;
    const model = this.model();
    const treeMode = this.mode === "components" || this.mode === "builders";
    if (treeMode && this.selection && !model.selectedRow) this.clearSelection();
    const outline = this.selectedOutline();
    this.watchOutline(outline, renderCx);
    const searchInput = Input.new(this.search)
      .id(DEVTOOLS__SEARCH_INPUT_ID)
      .accessibility_label("Search observed components and builders")
      .flex_1()
      .min_w(120)
      .on_key_down((event, cx) => this.onKeyDown(event, cx));
    const editInput = Input.new(this.edit)
      .id(DEVTOOLS__EDIT_INPUT_ID)
      .accessibility_label("Override for the selected item, as key=value")
      .flex_1()
      .min_w(120);
    return withoutObservation(() => {
      const view = devtoolsView({
        model,
        pagination: {
          page: this.treePage,
          selectPage: (page, cx) => {
            this.treePage = page;
            notifyInspector(cx);
          },
        },
        searchInput,
        editInput,
        onApplyEdit: (cx) => this.applyEdit(cx),
        onClearEdits: (cx) => this.clearEdits(cx),
        onModeChange: (mode, cx) => this.setMode(mode, cx),
        onSelect: (selection, cx) => this.select(selection, cx),
        onToggleExpanded: (treeKey, cx) => this.toggleExpanded(treeKey, cx),
        onPickToggle: (cx) => this.togglePicking(cx),
        onConfirmPick: (reference, cx) => this.confirmPick(reference, cx),
        onCopySource: (sourceId, cx) => withoutObservation(() => copyText(sourceId, cx)),
        onClose: (cx) => this.closeWindow(cx),
      })
        .track_focus(focusHandle)
        .on_key_down((event, cx) => this.onKeyDown(event, cx));
      if (!outline) return view;
      return view.child(windowOutline(DEVTOOLS__LAYOUT_OUTLINE_ID, outline.rect, outline.origin));
    });
  }
}
