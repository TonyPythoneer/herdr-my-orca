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
import { withProp } from "@/app/runtime/elements";
import { copyText } from "@/app/apis/system/clipboard";
import {
  inspectSharedStates,
  type StateInspection,
} from "@/vite-plus/inject/observability/shared-state-inspection";
import {
  DEVTOOLS__EDIT_INPUT_ID,
  DEVTOOLS__LAYOUT_OUTLINE_ID,
  DEVTOOLS__SEARCH_INPUT_ID,
} from "@/settings/definitions/ui-ids/devtools-ids";
import {
  type ConsoleEntry,
  getConsoleEntries,
  subscribeConsoleEntries,
} from "@/vite-plus/inject/observability/console-capture";
import {
  type ComponentTreeSnapshot,
  type ComponentTreeNodeReference,
  type createComponentTreeCollector,
} from "@/vite-plus/inject/observability/component-tree";
import {
  getObservationRecording,
  subscribeObservationRecording,
  withoutObservation,
  type ObservationRecordingSnapshot,
} from "@/vite-plus/inject/observability/recorder";
import { KEYBOARD__ESCAPE_KEY } from "@/settings/system-settings/keyboard";
import { parseLayoutConfig } from "@/settings/layouts/layout-schema";
import { type AotTree, bundledAotTree } from "@/vite-plus/inject/devtools/aot-tree";
import {
  type LayoutRect,
  windowLayoutBounds,
  windowZoom,
} from "@/vite-plus/inject/devtools/layout-bounds";
import { windowOutline } from "@/vite-plus/inject/devtools/pick-highlight";
import { aotLayoutTree } from "@/vite-plus/inject/devtools/layout-tree";
import DevtoolsView, { TREE_ROWS_PER_PAGE } from "@/vite-plus/inject/devtools/DevtoolsView.herdr";
import type {
  DevtoolsEditTarget,
  DevtoolsMode,
  DevtoolsRow,
  DevtoolsSelection,
  DevtoolsViewModel,
} from "@/vite-plus/inject/devtools/devtools-view.types";
import {
  ancestorKeys,
  buildDevtoolsModel,
  DevtoolsRows,
  matchesQuery,
  parseEdit,
  sameSelection,
  treeRowOpen,
} from "@/vite-plus/inject/devtools/devtools-model";

export { createDevtoolsModel, parseEdit } from "@/vite-plus/inject/devtools/devtools-model";

export type DevtoolsCollector = Pick<
  ReturnType<typeof createComponentTreeCollector>,
  "snapshot" | "subscribe" | "setPicking" | "setRecording"
>;

export type DevtoolsSource = Readonly<{
  consoleEntries(): readonly ConsoleEntry[];
  subscribeConsole(listener: () => void): () => void;
  recording(): ObservationRecordingSnapshot;
  subscribeRecording(listener: () => void): () => void;
  layout(): unknown;
  layoutOutlines: boolean;
  sharedState(): StateInspection;
  close(overlay: string | undefined): void;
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
  rescueStuckViews?(): number;
  clearPickHighlight?(): void;
  outlineLayout?(layoutId: string): void;
  lastPick?(): DevtoolsPick | undefined;
  warmupMs?(): number;
}>;

const NO_ACTIONS: DevtoolsActions = Object.freeze({
  setOverride: () => undefined,
  clearOverrides: () => undefined,
  highlight: () => undefined,
  clearHighlights: () => undefined,
  refreshTargets: () => undefined,
});

const REFRESH_DELAY_MS = 150;
const OUTLINE_REFRESH_MS = 250;
const POPUP_WINDOW_MARGIN_PX = 8;

function liveLayout(): unknown {
  try {
    return hostLayout();
  } catch {
    return undefined;
  }
}

export type LayoutOutline = Readonly<{
  rect: LayoutRect;
  origin: Readonly<{ x: number; y: number }>;
}>;

const LOCAL_SOURCE: DevtoolsSource = Object.freeze({
  consoleEntries: getConsoleEntries,
  subscribeConsole: subscribeConsoleEntries,
  recording: getObservationRecording,
  subscribeRecording: subscribeObservationRecording,
  layout: liveLayout,
  layoutOutlines: true,
  sharedState: inspectSharedStates,
  close: (overlay) => {
    if (overlay) closeOverlay(overlay);
  },
});

export function layoutOutline(layoutId: string): LayoutOutline | undefined {
  const live = liveLayout();
  const state = appWindow();
  if (live === undefined || live === null || !state) return;
  const zoom = windowZoom(settings().zoom);
  const viewport = (globalThis.window as unknown as GpuiWindow).viewport_size();
  try {
    const config = parseLayoutConfig(live);
    const metrics = { viewport, zoom, platform: state.platform, titlebar: state.titlebar };
    const rect = windowLayoutBounds(config, layoutId, metrics);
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

function pickedRow(
  rows: readonly DevtoolsRow[],
  reference: ComponentTreeNodeReference,
): DevtoolsRow | undefined {
  return rows.find(
    ({ selection }) =>
      selection.kind !== "layout" &&
      selection.runtimeInstanceId === reference.runtimeInstanceId &&
      selection.nodeId === reference.nodeId,
  );
}

function owningComponentRow(
  rows: readonly DevtoolsRow[],
  snapshot: ComponentTreeSnapshot,
  reference: ComponentTreeNodeReference,
): DevtoolsRow | undefined {
  const view = snapshot.views.find(
    (candidate) => candidate.runtimeInstanceId === reference.runtimeInstanceId,
  );
  const parents = new Map<number, number>();
  for (const node of view?.nodes ?? [])
    for (const childId of node.childIds) parents.set(childId, node.nodeId);
  for (let nodeId: number | undefined = reference.nodeId; nodeId !== undefined;) {
    const row = pickedRow(rows, { ...reference, nodeId });
    if (row) return row;
    nodeId = parents.get(nodeId);
  }
  return undefined;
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
  private readonly collector: DevtoolsCollector;
  private readonly actions: DevtoolsActions;
  private readonly source: DevtoolsSource;
  private readonly aot: AotTree | undefined;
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

  constructor(
    collector: DevtoolsCollector,
    actions: DevtoolsActions = NO_ACTIONS,
    source: DevtoolsSource = LOCAL_SOURCE,
    aot: AotTree | undefined = bundledAotTree(),
  ) {
    this.collector = collector;
    this.actions = actions;
    this.source = source;
    this.aot = aot;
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
    this.stopConsoleSubscription = this.source.subscribeConsole(() => {
      if (this.mode === "console") this.scheduleRefresh(cx);
    });
    this.stopRecordingSubscription = this.source.subscribeRecording(() => {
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
    const layout = aotLayoutTree(this.aot, this.source.layout());
    const layoutKey = JSON.stringify(layout);
    const cached = this.treeCache;
    if (cached?.snapshot === snapshot && cached.layoutKey === layoutKey) return cached.rows;
    const rows = new DevtoolsRows(snapshot, layout, this.aot?.callsites ?? {});
    this.treeCache = { snapshot, layoutKey, rows };
    return rows;
  }

  private model(): DevtoolsViewModel {
    const snapshot = this.collector.snapshot();
    return buildDevtoolsModel(
      {
        snapshot,
        recording: this.source.recording(),
        mode: this.mode,
        query: this.search?.value() ?? "",
        ...(this.selection ? { selection: this.selection } : {}),
        console: this.source.consoleEntries(),
        expanded: this.expanded,
        collecting: Date.now() < this.collectingUntil,
        state: this.source.sharedState(),
        ...(this.aot ? { aot: this.aot } : {}),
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
      if (!this.source.layoutOutlines && this.actions.outlineLayout)
        this.actions.outlineLayout(selection.layoutId);
      else this.actions.clearHighlights();
      return;
    }
    const { runtimeInstanceId, renderId, nodeId } = selection;
    this.actions.highlight({ runtimeInstanceId, renderId, nodeId });
  }

  private applyEdit(cx: Context): void {
    const edit = parseEdit(this.edit?.value() ?? "");
    if (this.mode === "state") {
      if (edit) this.actions.setSharedState?.(edit.key, JSON.stringify(edit.value));
      this.edit?.set_value("");
      notifyInspector(cx);
      return;
    }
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
    if (mode === "console" || mode === "events" || mode === "state" || mode === "registry") {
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
    const pinned = current.picker.candidates.some(
      (item) => item.pinned && sameReference(item.reference, reference),
    );
    if (!pinned) return;
    const tree = this.rowsFor(current);
    const components = tree.componentRows(Date.now() < this.collectingUntil);
    const componentRow = owningComponentRow(components, current, reference);
    const rows = componentRow ? components : tree.builderRows();
    const row = componentRow ?? pickedRow(rows, reference);
    if (!row) return;
    this.collector.setPicking(false);
    const query = this.search?.value();
    if (query && !matchesQuery(row, query)) this.search?.set_value("");
    this.expandAncestors(row, rows);
    this.mode = componentRow ? "components" : "builders";
    this.selection = row.selection;
    this.treePage = this.selectedPage();
    this.actions.highlight(reference);
    notifyInspector(cx);
  }

  private selectionViewShown(): boolean {
    const selection = this.selection;
    if (!selection || selection.kind === "layout") return true;
    return this.collector
      .snapshot()
      .views.some((view) => view.runtimeInstanceId === selection.runtimeInstanceId);
  }

  private selectedPage(): number {
    const model = this.model();
    const index = model.rows.findIndex((row) => row.id === model.selectedRow?.id);
    return index < 0 ? 0 : Math.floor(index / TREE_ROWS_PER_PAGE);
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
    this.source.close(this.currentOverlay);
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
    if (!this.source.layoutOutlines) return;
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
    if (treeMode && this.selection && !model.selectedRow && this.selectionViewShown())
      this.clearSelection();
    const outline = this.selectedOutline();
    this.watchOutline(outline, renderCx);
    const searchInput = withProp(Input.new(this.search), "id", DEVTOOLS__SEARCH_INPUT_ID)
      .accessibility_label("Search observed components and builders")
      .flex_1()
      .min_w(120)
      .on_key_down((event, cx) => this.onKeyDown(event, cx));
    const editInput = withProp(Input.new(this.edit), "id", DEVTOOLS__EDIT_INPUT_ID)
      .accessibility_label("Override for the selected item, as key=value")
      .flex_1()
      .min_w(120);
    return withoutObservation(() => {
      const view = DevtoolsView({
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
        onOpenInEditor: (sourceId) => this.actions.openInEditor?.(sourceId),
        onClose: (cx) => this.closeWindow(cx),
      })
        .track_focus(focusHandle)
        .on_key_down((event, cx) => this.onKeyDown(event, cx));
      if (!outline) return view;
      return view.child(windowOutline(DEVTOOLS__LAYOUT_OUTLINE_ID, outline.rect, outline.origin));
    });
  }
}
