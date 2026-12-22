import { Input, InputState, VirtualListScrollHandle } from "gpui-base";
import { layout as hostLayout, props, settings, window as appWindow } from "herdr";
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
  DEVTOOLS__EDIT_INPUT_ID,
  DEVTOOLS__LAYOUT_OUTLINE_ID,
  DEVTOOLS__SEARCH_INPUT_ID,
  DEVTOOLS__STATE_INLINE_EDIT_INPUT_ID,
  DEVTOOLS__STATE_SEARCH_INPUT_ID,
  DEVTOOLS__STATE_STORE_SEARCH_INPUT_ID,
  DEVTOOLS__TIMELINE_SEARCH_INPUT_ID,
} from "@/settings/definitions/ui-ids/devtools-ids";
import {
  type ComponentTreeSnapshot,
  type ComponentTreeNodeReference,
} from "@/devtools/services/component-tree";
import type {
  DevtoolsActions,
  DevtoolsCollector,
  DevtoolsSource,
  DevtoolsStore,
} from "@/devtools/models/types";
import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "@/settings/system-settings/keyboard";
import { parseLayoutConfig } from "@/settings/layouts/layout-schema";
import { type AotTree, bundledAotTree } from "@/devtools/models/aot-tree";
import { type LayoutRect, windowLayoutBounds, windowZoom } from "@/devtools/models/layout-bounds";
import { windowOutline } from "@/devtools/components/pick-highlight";
import { aotLayoutTree } from "@/devtools/models/layout-tree";
import DevtoolsView from "@/devtools/components/DevtoolsView.herdr";
import {
  DEVTOOLS_MODES,
  type DevtoolsMode,
  type DevtoolsRow,
  type DevtoolsStateTreeNode,
  type DevtoolsSelection,
  type DevtoolsViewModel,
} from "@/devtools/models/devtools-view.types";
import { defineState } from "@/app/stores/shared-state";
import {
  ancestorKeys,
  applyStateEdit,
  buildDevtoolsModel,
  DevtoolsRows,
  expandableTreeKeys,
  matchesQuery,
  parseEdit,
  sameSelection,
  treeRowOpen,
} from "@/devtools/models/devtools-model";

export { createDevtoolsModel, parseEdit } from "@/devtools/models/devtools-model";

const devtoolsModeState = defineState<DevtoolsMode>("devtools.mode", {
  init: () => "components",
  parse: (raw) => DEVTOOLS_MODES.find((mode) => mode === raw),
});

const REFRESH_DELAY_MS = 150;
const PICK_PULSE_MS = 180;
const COPIED_FEEDBACK_MS = 1200;
const PICK_PULSE_STEPS = 6;
const OUTLINE_REFRESH_MS = 250;
const PICKING_OVERRIDE_TIMEOUT_MS = 2000;
const POPUP_WINDOW_MARGIN_PX = 8;

export type LayoutOutline = Readonly<{
  rect: LayoutRect;
  origin: Readonly<{ x: number; y: number }>;
}>;

export function layoutOutline(layoutId: string): LayoutOutline | undefined {
  let live: unknown;
  try {
    live = hostLayout();
  } catch {
    live = undefined;
  }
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
  const visited = new Set<number>();
  for (let nodeId: number | undefined = reference.nodeId; nodeId !== undefined;) {
    if (visited.has(nodeId)) return undefined;
    visited.add(nodeId);
    const row = pickedRow(rows, { ...reference, nodeId });
    if (
      row &&
      row.selection.kind === "jsx" &&
      !row.label.startsWith("<") &&
      !row.label.startsWith("Component #")
    )
      return row;
    nodeId = parents.get(nodeId);
  }
  return undefined;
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
  private timelineSearch?: InputState;
  private stateStoreSearch?: InputState;
  private stateSearch?: InputState;
  private stateEdit?: InputState;
  private edit?: InputState;
  private stopConsoleSubscription?: () => void;
  private stopStateWritesSubscription?: () => void;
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
  private suppressSearchCollapse = false;
  private readonly expandedState = new Set<string>();
  private readonly toggledStatePaths = new Set<string>();
  private selectedStateKey?: string;
  private editingState?: { path: string; editKey: string; kind: DevtoolsStateTreeNode["kind"] };
  private selectedTimelineSequence?: number;
  private collectingUntil = 0;
  private pickingOverride?: boolean;
  private pickingOverrideAt = 0;
  private pickedRowId?: string;
  private confirmedPickReference?: ComponentTreeNodeReference;
  private pickedPulse = false;
  private pickPulseTask?: Task;
  private copiedId?: string;
  private copiedTask?: Task;
  private readonly treeScroll = VirtualListScrollHandle.new();
  private closed = false;
  private treeCache?: { snapshot: ComponentTreeSnapshot; layoutKey: string; rows: DevtoolsRows };

  constructor(store: DevtoolsStore, aot: AotTree | undefined = bundledAotTree()) {
    this.collector = store.collector;
    this.actions = store.actions;
    this.source = store.source;
    this.aot = aot;
  }

  private notifyInspector(cx: Context): void {
    this.source.untracked(() => cx.notify());
  }

  init(_input: unknown, cx: AsyncContext): void {
    this.closed = false;
    this.expanded.clear();
    this.mode = devtoolsModeState.get();
    this.currentOverlay = overlayId();
    this.focusHandle = cx.focus_handle();
    this.focusHandle.focus();
    this.search = InputState.new({ placeholder: "Search components and builders" });
    this.search.on("change", (_event, eventCx) => {
      if (!this.search?.value().trim() && !this.suppressSearchCollapse) this.expanded.clear();
      this.suppressSearchCollapse = false;
      this.notifyInspector(eventCx);
      this.scrollSearchIntoView();
    });
    this.search.focus();
    this.timelineSearch = InputState.new({ placeholder: "Filter by key or caller" });
    this.timelineSearch.on("change", (_event, eventCx) => this.notifyInspector(eventCx));
    this.stateStoreSearch = InputState.new({ placeholder: "Search stores" });
    this.stateStoreSearch.on("change", (_event, eventCx) => this.notifyInspector(eventCx));
    this.stateSearch = InputState.new({ placeholder: "Search state..." });
    this.stateSearch.on("change", (_event, eventCx) => this.notifyInspector(eventCx));
    this.stateEdit = InputState.new({ placeholder: "" });
    this.edit = InputState.new({ placeholder: "key=value" });
    this.startRecording(cx);
    this.collector.setPicking(false);
    cx.spawn((owner) => this.subscribe(owner));
  }

  private subscribe(cx: AsyncContext): void {
    this.stopTreeSubscription = this.collector.subscribe(() => {
      if (this.closed) return;
      const picker = this.collector.snapshot().picker;
      if (this.livePickingOverride() === picker.enabled) this.setPickingOverride(undefined);
      const pinned = picker.candidates.find((item) => item.pinned);
      if (pinned) this.confirmPick(pinned.reference, cx);
      else if (this.livePickingOverride() !== undefined) this.notifyInspector(cx);
      else this.scheduleRefresh(cx);
    });
    this.stopConsoleSubscription = this.source.subscribeConsole(() => {
      if (this.mode === "console") this.scheduleRefresh(cx);
    });
    this.stopRecordingSubscription = this.source.subscribeRecording(() => {
      if (this.mode === "events") this.scheduleRefresh(cx);
    });
    this.stopStateWritesSubscription = this.source.subscribeStateWrites(() => {
      if (this.mode === "state" || this.mode === "timeline") this.scheduleRefresh(cx);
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
      this.source.untracked(() => timerCx.notify());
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
        this.notifyInspector(cx);
        if (this.pickPulseTask && !this.pickPulseTask.is_done()) this.scrollSelectedIntoView();
      },
      { owner: null },
    );
    this.refreshTask = task.is_done() ? undefined : task;
  }

  close(_cx: AsyncContext): void {
    this.closed = true;
    this.treeCache = undefined;
    this.stopPickPulse();
    this.copiedTask?.cancel();
    this.copiedTask = undefined;
    this.copiedId = undefined;
    this.refreshTask?.cancel();
    this.refreshTask = undefined;
    this.stopOutlineWatch();
    this.collector.setPicking(false);
    this.stopTreeSubscription?.();
    this.stopRecordingSubscription?.();
    this.stopConsoleSubscription?.();
    this.stopStateWritesSubscription?.();
    this.actions.clearHighlights();
    this.collector.setRecording(false);
    this.releaseInputs();
  }

  private releaseInputs(): void {
    this.search?.release();
    this.timelineSearch?.release();
    this.stateStoreSearch?.release();
    this.stateSearch?.release();
    this.stateEdit?.release();
    this.edit?.release();
    this.focusHandle?.release();
    this.search = undefined;
    this.timelineSearch = undefined;
    this.stateStoreSearch = undefined;
    this.stateSearch = undefined;
    this.stateEdit = undefined;
    this.edit = undefined;
    this.focusHandle = undefined;
  }

  private layoutCache?: { input: unknown; layout: ReturnType<typeof aotLayoutTree>; key: string };

  private rowsFor(snapshot: ComponentTreeSnapshot): DevtoolsRows {
    const input = this.source.layout();
    if (!this.layoutCache || this.layoutCache.input !== input) {
      const layout = aotLayoutTree(this.aot, input);
      this.layoutCache = { input, layout, key: JSON.stringify(layout) };
    }
    const { layout, key: layoutKey } = this.layoutCache;
    const cached = this.treeCache;
    if (cached?.snapshot === snapshot && cached.layoutKey === layoutKey) return cached.rows;
    const rows = new DevtoolsRows(snapshot, layout, this.aot?.callsites ?? {});
    this.treeCache = { snapshot, layoutKey, rows };
    return rows;
  }

  private setPickingOverride(value: boolean | undefined): void {
    this.pickingOverride = value;
    this.pickingOverrideAt = Date.now();
  }

  private livePickingOverride(): boolean | undefined {
    if (
      this.pickingOverride !== undefined &&
      Date.now() - this.pickingOverrideAt > PICKING_OVERRIDE_TIMEOUT_MS
    )
      this.pickingOverride = undefined;
    return this.pickingOverride;
  }

  private picking(): boolean {
    return this.livePickingOverride() ?? this.collector.snapshot().picker.enabled;
  }

  private model(): DevtoolsViewModel {
    const raw = this.collector.snapshot();
    const override = this.livePickingOverride();
    const snapshot =
      override === undefined || override === raw.picker.enabled
        ? raw
        : { ...raw, picker: { ...raw.picker, enabled: override } };
    const layoutBounds = this.selectedLayoutBounds();
    return buildDevtoolsModel(
      {
        snapshot,
        recording: this.source.recording(),
        mode: this.mode,
        query: this.search?.value() ?? "",
        ...(this.selection ? { selection: this.selection } : {}),
        ...(this.pickedRowId ? { pickedRowId: this.pickedRowId } : {}),
        pickedPulse: this.pickedPulse,
        console: this.mode === "console" ? this.source.consoleEntries() : [],
        expanded: this.expanded,
        ...(layoutBounds ? { layoutBounds } : {}),
        collecting: Date.now() < this.collectingUntil,
        ...this.stateModelInput(),
        ...(this.aot ? { aot: this.aot } : {}),
      },
      this.rowsFor(snapshot),
    );
  }

  private selectedLayoutBounds() {
    if (this.selection?.kind !== "layout" || !this.source.layoutOutlines) return undefined;
    return layoutOutline(this.selection.layoutId)?.rect;
  }

  private stateModelInput() {
    const needsState = this.mode === "state" || this.mode === "timeline";
    return {
      state: needsState ? this.source.sharedState() : undefined,
      stateWrites: needsState ? this.source.stateWrites() : [],
      expandedState: this.expandedState,
      stateStoreQuery: this.stateStoreSearch?.value() ?? "",
      stateQuery: this.stateSearch?.value() ?? "",
      toggledStatePaths: this.toggledStatePaths,
      timelineQuery: this.timelineSearch?.value() ?? "",
      ...this.stateSelectionInput(),
    };
  }

  private stateSelectionInput() {
    return {
      ...(this.selectedStateKey ? { selectedStateKey: this.selectedStateKey } : {}),
      ...(this.editingState ? { editingStatePath: this.editingState.path } : {}),
      ...(this.selectedTimelineSequence !== undefined
        ? { selectedTimelineSequence: this.selectedTimelineSequence }
        : {}),
    };
  }

  private toggleKey(treeKey: string): void {
    if (!this.expanded.delete(treeKey)) this.expanded.add(treeKey);
  }

  private toggleExpanded(treeKey: string, cx: Context): void {
    this.toggleKey(treeKey);
    this.notifyInspector(cx);
  }

  private clearSearchForReveal(): void {
    this.suppressSearchCollapse = true;
    this.search?.set_value("");
    this.suppressSearchCollapse = false;
  }

  private toggleExpandAll(cx: Context): void {
    const tree = this.rowsFor(this.collector.snapshot());
    const rows =
      this.mode === "builders"
        ? tree.builderRows()
        : tree.componentRows(Date.now() < this.collectingUntil);
    const keys = expandableTreeKeys(rows);
    if (keys.length > 0 && keys.every((key) => this.expanded.has(key))) this.expanded.clear();
    else for (const key of keys) this.expanded.add(key);
    this.notifyInspector(cx);
    this.treeScroll.scroll_to_item(0, "top");
  }

  private toggleStateExpanded(key: string, cx: Context): void {
    if (!this.expandedState.delete(key)) this.expandedState.add(key);
    this.notifyInspector(cx);
  }

  private clearStateStoreSearch(cx: Context): void {
    this.stateStoreSearch?.set_value("");
    this.notifyInspector(cx);
  }

  private selectStateStore(key: string, cx: Context): void {
    this.selectedStateKey = key;
    this.toggledStatePaths.clear();
    this.editingState = undefined;
    this.notifyInspector(cx);
  }

  private toggleStateTreeNode(path: string, cx: Context): void {
    if (!this.toggledStatePaths.delete(path)) this.toggledStatePaths.add(path);
    this.notifyInspector(cx);
  }

  private editStateNode(editText: string, cx: Context): void {
    this.edit?.set_value(editText);
    this.notifyInspector(cx);
  }

  private startStateEdit(
    path: string,
    editText: string,
    kind: DevtoolsStateTreeNode["kind"],
    cx: Context,
  ): void {
    const edit = parseEdit(editText);
    if (!edit) return;
    this.editingState = { path, editKey: edit.key, kind };
    this.stateEdit?.set_value(
      typeof edit.value === "string" ? edit.value : JSON.stringify(edit.value),
    );
    this.stateEdit?.focus();
    this.notifyInspector(cx);
  }

  private confirmStateEdit(cx: Context): void {
    const editing = this.editingState;
    if (!editing) return;
    const raw = this.stateEdit?.value() ?? "";
    const value = editing.kind === "string" ? JSON.stringify(raw) : raw;
    const stateEdit = applyStateEdit(this.source.sharedState(), `${editing.editKey}=${value}`);
    if (stateEdit) this.actions.setSharedState?.(stateEdit.key, JSON.stringify(stateEdit.value));
    this.editingState = undefined;
    this.notifyInspector(cx);
  }

  private cancelStateEdit(cx: Context): void {
    this.editingState = undefined;
    this.notifyInspector(cx);
  }

  private selectTimelineEvent(sequence: number, cx: Context): void {
    this.selectedTimelineSequence = sequence;
    this.notifyInspector(cx);
  }

  private highlightSelection(row: DevtoolsRow): void {
    const selection = row.selection;
    if (selection.kind === "layout") {
      if (!this.source.layoutOutlines && this.actions.outlineLayout)
        this.actions.outlineLayout(selection.layoutId);
      else this.actions.clearHighlights();
      return;
    }
    if (row.highlightNote) {
      this.actions.clearHighlights();
      return;
    }
    const { runtimeInstanceId, renderId, nodeId } = selection;
    this.actions.highlight({ runtimeInstanceId, renderId, nodeId });
  }

  private finishEdit(cx: Context): void {
    this.edit?.set_value("");
    this.notifyInspector(cx);
  }

  private applyStateModeEdit(cx: Context): void {
    const stateEdit = applyStateEdit(this.source.sharedState(), this.edit?.value() ?? "");
    if (stateEdit) this.actions.setSharedState?.(stateEdit.key, JSON.stringify(stateEdit.value));
    this.finishEdit(cx);
  }

  private applyEdit(cx: Context): void {
    if (this.mode === "state") {
      this.applyStateModeEdit(cx);
      return;
    }
    const edit = parseEdit(this.edit?.value() ?? "");
    const target = this.model().details?.editTarget;
    if (!edit || !target) return;
    this.actions.setOverride(target, edit.key, edit.value);
    this.finishEdit(cx);
  }

  private clearEdits(cx: Context): void {
    this.actions.clearOverrides();
    this.notifyInspector(cx);
  }

  private keepSelectionVisible(): void {
    if (!this.selection || this.model().selectedRow) return;
    if (this.search?.value()) this.search.set_value("");
  }

  private clearSelection(): void {
    this.selection = undefined;
    this.pickedRowId = undefined;
    this.confirmedPickReference = undefined;
    this.stopPickPulse();
    if (!this.collector.snapshot().picker.enabled) this.actions.clearHighlights();
  }

  private focusInspector(): void {
    const hostWindow = globalThis.window as { activate_window?: () => void } | undefined;
    try {
      hostWindow?.activate_window?.();
    } catch {}
    this.focusHandle?.focus();
  }

  private rebindSelection(model: DevtoolsViewModel): void {
    const row = model.selectedRow;
    if (!row || !this.selection) return;
    if (sameSelection(row.selection, this.selection)) this.selection = row.selection;
    if (this.pickedRowId) this.pickedRowId = row.id;
  }

  private resetForMode(mode: DevtoolsMode): void {
    this.expanded.clear();
    if (mode === "components" || mode === "builders") this.search?.set_value("");
    if (mode === "state") {
      this.stateStoreSearch?.set_value("");
      this.stateSearch?.set_value("");
    }
  }

  private setMode(mode: DevtoolsMode, cx: Context): void {
    if (this.mode === mode) return;
    this.resetForMode(mode);
    devtoolsModeState.set(mode);
    if (
      mode === "console" ||
      mode === "events" ||
      mode === "state" ||
      mode === "timeline" ||
      mode === "registry"
    ) {
      this.mode = mode;
      this.notifyInspector(cx);
      return;
    }
    const previous = this.selection;
    this.selection = selectionForMode(previous, mode);
    this.mode = mode;
    this.keepSelectionVisible();
    if (previous && !this.selection) this.clearSelection();
    this.notifyInspector(cx);
    this.scrollTreeToSelectionOrTop();
  }

  private scrollTreeToSelectionOrTop(): void {
    const model = this.model();
    if (model.selectedRow && model.rows.some((row) => row.id === model.selectedRow?.id))
      this.scrollSelectedIntoView();
    else this.treeScroll.scroll_to_item(0, "top");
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

  private select(selection: DevtoolsSelection, cx: Context, reveal = false): void {
    const mode = selection.kind === "builder" ? "builders" : "components";
    const tree = this.rowsFor(this.collector.snapshot());
    const rows =
      mode === "builders"
        ? tree.builderRows()
        : tree.componentRows(Date.now() < this.collectingUntil);
    const row = rows.find((candidate) => sameSelection(candidate.selection, selection));
    if (!row) return;
    const query = this.search?.value();
    if (query && !matchesQuery(row, query)) this.clearSearchForReveal();
    this.expandAncestors(row, rows);
    if (
      !this.selection ||
      (!sameSelection(row.selection, this.selection) && this.pickedRowId !== row.id)
    )
      this.pickedRowId = undefined;
    this.selection = row.selection;
    this.stopPickPulse();
    const shouldReveal = reveal || this.mode !== mode;
    this.mode = mode;
    this.finishSelect(row, shouldReveal, cx);
  }

  private finishSelect(row: DevtoolsRow, shouldReveal: boolean, cx: Context): void {
    this.highlightSelection(row);
    this.notifyInspector(cx);
    if (shouldReveal) this.scrollSelectedIntoView();
  }

  private stopPickPulse(): void {
    this.pickPulseTask?.cancel();
    this.pickPulseTask = undefined;
    this.pickedPulse = false;
  }

  private startPickPulse(cx: Context): void {
    this.stopPickPulse();
    this.pickedPulse = true;
    if (!cx.timer) return;
    let step = 0;
    const tick = () => {
      this.pickPulseTask = undefined;
      if (this.closed) return;
      step += 1;
      this.pickedPulse = step < PICK_PULSE_STEPS ? !this.pickedPulse : false;
      this.notifyInspector(cx);
      if (step === 1) this.scrollSelectedIntoView();
      if (step < PICK_PULSE_STEPS) this.pickPulseTask = cx.timer.after(PICK_PULSE_MS, tick);
    };
    this.pickPulseTask = cx.timer.after(PICK_PULSE_MS, tick);
  }

  private scrollRowIntoView(index: number, strategy: "top" | "center"): void {
    const model = this.model();
    if (index < 0 || index >= model.rows.length) return;
    let itemIndex = index;
    let group = "";
    for (const row of model.rows.slice(0, index + 1)) {
      if (row.group && row.group !== group) itemIndex += 1;
      group = row.group;
    }
    this.treeScroll.scroll_to_item(Math.max(0, itemIndex), strategy);
  }

  private scrollSelectedIntoView(): void {
    const model = this.model();
    const index = model.rows.findIndex((row) => row.id === model.selectedRow?.id);
    this.scrollRowIntoView(index, "center");
  }

  private scrollSearchIntoView(): void {
    if (this.mode !== "components" && this.mode !== "builders") return;
    if (!this.search?.value().trim()) {
      if (this.selection && this.model().selectedRow) this.scrollSelectedIntoView();
      else this.treeScroll.scroll_to_item(0, "top");
      return;
    }
    const model = this.model();
    const query = this.search.value();
    const index = model.rows.findIndex((row) => matchesQuery(row, query));
    this.scrollRowIntoView(index < 0 ? 0 : index, "center");
  }

  private confirmPick(reference: ComponentTreeNodeReference, cx: Context): void {
    const current = this.collector.snapshot();
    const pinned = current.picker.candidates.some(
      (item) => item.pinned && sameReference(item.reference, reference),
    );
    if (!pinned) return;
    if (
      this.confirmedPickReference &&
      sameReference(this.confirmedPickReference, reference) &&
      this.selection &&
      this.pickedRowId
    ) {
      this.collector.clearPickCandidates();
      this.setPickingOverride(false);
      this.collector.setPicking(false);
      this.focusInspector();
      this.scrollSelectedIntoView();
      return;
    }
    const tree = this.rowsFor(current);
    const components = tree.componentRows(Date.now() < this.collectingUntil);
    const row = owningComponentRow(components, current, reference);
    if (!row) {
      this.collector.clearPickCandidates();
      this.setPickingOverride(false);
      this.collector.setPicking(false);
      return;
    }
    const rows = components;
    this.confirmedPickReference = reference;
    this.collector.clearPickCandidates();
    this.setPickingOverride(false);
    this.collector.setPicking(false);
    const query = this.search?.value();
    if (query && !matchesQuery(row, query)) this.clearSearchForReveal();
    this.expandAncestors(row, rows);
    this.mode = "components";
    this.selection = row.selection;
    this.pickedRowId = row.id;
    this.actions.highlight(reference);
    this.startPickPulse(cx);
    this.focusInspector();
    this.notifyInspector(cx);
    this.scrollSelectedIntoView();
  }

  private selectionViewShown(): boolean {
    const selection = this.selection;
    if (!selection || selection.kind === "layout") return true;
    return this.collector
      .snapshot()
      .views.some((view) => view.runtimeInstanceId === selection.runtimeInstanceId);
  }

  private stopPicking(): void {
    this.setPickingOverride(false);
    this.collector.setPicking(false);
    this.collector.clearPickCandidates();
    if (this.selection) this.actions.clearPickHighlight?.();
    else this.actions.clearHighlights();
  }

  private togglePicking(cx: Context): void {
    if (this.picking()) this.stopPicking();
    else {
      this.confirmedPickReference = undefined;
      this.setPickingOverride(true);
      this.collector.setPicking(true);
    }
    if (this.actions.refreshPickTargets) this.actions.refreshPickTargets();
    else this.actions.refreshTargets();
    this.notifyInspector(cx);
  }

  private copyDetailsText(copyId: string, text: string, cx: Context): void {
    this.source.untracked(() => copyText(text, cx));
    this.copiedId = copyId;
    this.copiedTask?.cancel();
    this.copiedTask = cx.timer
      ? cx.timer.after(COPIED_FEEDBACK_MS, (timerCx) => {
          this.copiedTask = undefined;
          if (this.closed || this.copiedId !== copyId) return;
          this.copiedId = undefined;
          this.notifyInspector(timerCx);
        })
      : undefined;
    this.notifyInspector(cx);
  }

  private closeWindow(cx: Context): void {
    this.stopPicking();
    this.source.close(this.currentOverlay);
    this.notifyInspector(cx);
  }

  private handleEscape(cx: Context): void {
    if (this.editingState) this.cancelStateEdit(cx);
    else if (this.picking()) this.stopPicking();
    else this.closeWindow(cx);
    cx.stop_propagation();
    this.notifyInspector(cx);
  }

  private onKeyDown(event: KeyEvent, cx: Context): void {
    if (event.key === KEYBOARD__ESCAPE_KEY) this.handleEscape(cx);
  }

  private onStateEditKeyDown(event: KeyEvent, cx: Context): void {
    if (event.key === KEYBOARD__ENTER_KEY) {
      cx.stop_propagation();
      this.confirmStateEdit(cx);
    }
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
      if (JSON.stringify(this.selectedOutline()) !== this.outlineKey) this.notifyInspector(timerCx);
    });
  }

  private makeInput(state: InputState, id: string, label: string) {
    return withProp(Input.new(state), "id", id).accessibility_label(label).flex_1().min_w(120);
  }

  private viewInputs() {
    if (
      !this.search ||
      !this.timelineSearch ||
      !this.stateStoreSearch ||
      !this.stateSearch ||
      !this.stateEdit ||
      !this.edit ||
      !this.focusHandle
    )
      return undefined;
    return {
      focusHandle: this.focusHandle,
      searchInput: this.makeInput(
        this.search,
        DEVTOOLS__SEARCH_INPUT_ID,
        "Search observed components and builders",
      ).on_key_down((event, cx) => this.onKeyDown(event, cx)),
      timelineSearchInput: this.makeInput(
        this.timelineSearch,
        DEVTOOLS__TIMELINE_SEARCH_INPUT_ID,
        "Filter state writes by key or caller",
      ),
      stateStoreSearchInput: this.makeInput(
        this.stateStoreSearch,
        DEVTOOLS__STATE_STORE_SEARCH_INPUT_ID,
        "Search stores",
      ),
      stateSearchInput: this.makeInput(
        this.stateSearch,
        DEVTOOLS__STATE_SEARCH_INPUT_ID,
        "Search state",
      ),
      stateEditInput: this.makeInput(
        this.stateEdit,
        DEVTOOLS__STATE_INLINE_EDIT_INPUT_ID,
        "Edit state value",
      ).on_key_down((event, cx) => this.onStateEditKeyDown(event, cx)),
      editInput: this.makeInput(
        this.edit,
        DEVTOOLS__EDIT_INPUT_ID,
        "Override for the selected item, as key=value",
      ),
    };
  }

  private inspectorView(
    model: DevtoolsViewModel,
    inputs: NonNullable<ReturnType<NativeDevtools["viewInputs"]>>,
  ) {
    return DevtoolsView({
      model,
      ...(this.copiedId ? { copiedId: this.copiedId } : {}),
      treeScroll: this.treeScroll,
      searchInput: inputs.searchInput,
      timelineSearchInput: inputs.timelineSearchInput,
      stateStoreSearchInput: inputs.stateStoreSearchInput,
      stateSearchInput: inputs.stateSearchInput,
      stateEditInput: inputs.stateEditInput,
      editInput: inputs.editInput,
      onApplyEdit: (cx) => this.applyEdit(cx),
      onClearEdits: (cx) => this.clearEdits(cx),
      onToggleStateExpanded: (key, cx) => this.toggleStateExpanded(key, cx),
      onSelectStateStore: (key, cx) => this.selectStateStore(key, cx),
      onClearStateStoreSearch: (cx) => this.clearStateStoreSearch(cx),
      onToggleStateTreeNode: (path, cx) => this.toggleStateTreeNode(path, cx),
      onEditStateNode: (editText, cx) => this.editStateNode(editText, cx),
      onStartStateEdit: (path, editText, kind, cx) => this.startStateEdit(path, editText, kind, cx),
      onConfirmStateEdit: (cx) => this.confirmStateEdit(cx),
      onCancelStateEdit: (cx) => this.cancelStateEdit(cx),
      onSelectTimelineEvent: (sequence, cx) => this.selectTimelineEvent(sequence, cx),
      onModeChange: (mode, cx) => this.setMode(mode, cx),
      onSelect: (selection, cx) => this.select(selection, cx),
      onRevealSelection: (selection, cx) => this.select(selection, cx, true),
      onToggleExpanded: (treeKey, cx) => this.toggleExpanded(treeKey, cx),
      onToggleExpandAll: (cx) => this.toggleExpandAll(cx),
      onPickToggle: (cx) => this.togglePicking(cx),
      onConfirmPick: (reference, cx) => this.confirmPick(reference, cx),
      onCopySource: (sourceId, cx) => this.source.untracked(() => copyText(sourceId, cx)),
      onCopyText: (copyId, text, cx) => this.copyDetailsText(copyId, text, cx),
      onOpenInEditor: (sourceId) => this.actions.openInEditor?.(sourceId),
      onClose: (cx) => this.closeWindow(cx),
    })
      .track_focus(inputs.focusHandle)
      .on_key_down((event, cx) => this.onKeyDown(event, cx));
  }

  render(renderCx: Context): ReturnType<View["render"]> {
    const inputs = this.viewInputs();
    if (!inputs) return "Orca DevTools is not initialized";
    const model = this.model();
    this.rebindSelection(model);
    const outline = this.selectedOutline();
    this.watchOutline(outline, renderCx);
    return this.source.untracked(() => {
      const view = this.inspectorView(model, inputs);
      if (!outline) return view;
      return view.child(windowOutline(DEVTOOLS__LAYOUT_OUTLINE_ID, outline.rect, outline.origin));
    });
  }
}
