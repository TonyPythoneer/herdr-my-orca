import type {
  AsyncContext,
  Context,
  MouseButtonEvent,
  MouseMoveEvent,
  NativeElement,
  Task,
  View,
} from "gpui-kit";
import { appendChild } from "@/app/runtime/elements";
import { appHome, exec, props as hostProps, setShared } from "herdr";
import type { CoreRole } from "@/settings/definitions/core-mod-roles";
import { MOD__DEVTOOLS_ID } from "@/settings/definitions/mod-ids";
import {
  createComponentTreeCollector,
  type ComponentTreeNode,
  type ComponentTreeNodeReference,
  type ComponentTreeView,
  type HighlightBounds,
  type NodeBounds,
} from "@/devtools/services/component-tree";
import {
  installConsoleCapture,
  recordConsoleEntry,
  recordConsoleError,
} from "@/devtools/services/console-capture";
import { withoutObservation } from "@/devtools/services/recorder";
import { setStyleObserver } from "@/app/runtime/styles";
import { editorCommand } from "@/devtools/services/open-in-editor";
import { setSharedStateFromJson } from "@/devtools/services/shared-state-inspection";
import { inspectComponent, type StyleCall } from "@/devtools/services/component-inspection";
import {
  pickHighlight,
  selectionOutline,
  windowOutline,
} from "@/devtools/components/pick-highlight";
import { DEVTOOLS__LAYOUT_OUTLINE_ID } from "@/settings/definitions/ui-ids/devtools-ids";
import type { CoreRoleView } from "@/app/runtime/native-orca";
import { registerHeaderCommand } from "@/app/components/header/header-commands";
import NativeDevtools, { layoutOutline } from "@/devtools/runtime/native-devtools";
import { createLocalDevtoolsStore } from "@/devtools/stores/local";
import type { DevtoolsPick } from "@/devtools/models/types";
import { openDevtoolsWindow, resumeDevtoolsWindow } from "@/devtools/services/devtools-window";
import {
  addBridgeContext,
  DEVTOOLS_OUTPUT_FOLDER,
  removeBridgeContext,
} from "@/devtools/services/devtools-bridge";
import { startHeapSampler } from "@/devtools/services/heap-sampler";
import { getStateWrites } from "@/devtools/services/state-writes";
import { connectRemoteDevtools, isRemoteDevtools } from "@/devtools/services/devtools-remote";
import ObservedOrca from "@/devtools/runtime/observed";

declare const __ORCA_COMPONENT_TREE_OPTIONS__: Parameters<typeof createComponentTreeCollector>[0];

const treeOptions: Parameters<typeof createComponentTreeCollector>[0] =
  typeof __ORCA_COMPONENT_TREE_OPTIONS__ === "undefined"
    ? { sourceFiles: [] }
    : __ORCA_COMPONENT_TREE_OPTIONS__;

export const debugComponentTree = createComponentTreeCollector(treeOptions);

export type DevtoolsOverrideTarget = Readonly<{ kind: "jsx" | "builder"; sourceId: string }>;

const propOverrides = new Map<string, Map<string, unknown>>();
const styleOverrides = new Map<string, Map<string, unknown>>();

function recording(): boolean {
  try {
    return debugComponentTree.isRecording();
  } catch {
    return false;
  }
}

function observing(): boolean {
  return recording() || propOverrides.size > 0 || styleOverrides.size > 0;
}

function capturing(): boolean {
  try {
    return debugComponentTree.capturing();
  } catch {
    return false;
  }
}

function attachmentsObserved(): boolean {
  return capturing() || propOverrides.size > 0 || styleOverrides.size > 0;
}
const viewsToRefresh = new Set<number>();
let pickPointer:
  | {
      runtimeInstanceId: number;
      renderId: number;
      x: number;
      y: number;
      root?: NodeBounds;
      target?: NodeBounds;
      targetReference?: ComponentTreeNodeReference;
    }
  | undefined;

function relativeBounds(target: NodeBounds, root: NodeBounds): NodeBounds {
  const x = Math.max(target.x, root.x);
  const y = Math.max(target.y, root.y);
  const right = Math.min(target.x + target.width, root.x + root.width);
  const bottom = Math.min(target.y + target.height, root.y + root.height);
  return {
    x: x - root.x,
    y: y - root.y,
    width: Math.max(0, right - x),
    height: Math.max(0, bottom - y),
  };
}

function sameRect(left: HighlightBounds | undefined, right: HighlightBounds): boolean {
  return (
    left !== undefined &&
    left.x === right.x &&
    left.y === right.y &&
    left.width === right.width &&
    left.height === right.height &&
    left.label === right.label
  );
}

function refreshView(runtimeInstanceId: number, cx: Context): void {
  if (!viewsToRefresh.delete(runtimeInstanceId)) return;
  plainRenders.add(runtimeInstanceId);
  withoutObservation(() => cx.notify());
}

function area(bounds: NodeBounds): number {
  return bounds.width * bounds.height;
}

function pointerAt(
  { runtimeInstanceId, renderId }: ComponentTreeNodeReference,
  event: MouseMoveEvent,
) {
  const { x, y } = event.position;
  if (
    pickPointer?.runtimeInstanceId !== runtimeInstanceId ||
    pickPointer.renderId !== renderId ||
    pickPointer.x !== x ||
    pickPointer.y !== y
  )
    pickPointer = { runtimeInstanceId, renderId, x, y };
  return pickPointer;
}

function containsPointer(bounds: NodeBounds, event: MouseMoveEvent): boolean {
  const { x, y } = event.position;
  return (
    x >= bounds.x && y >= bounds.y && x < bounds.x + bounds.width && y < bounds.y + bounds.height
  );
}

let highlightedView: number | undefined;

function setOnlyHighlight(runtimeInstanceId: number, rect: HighlightBounds | undefined): void {
  const previous = highlightedView;
  if (previous !== undefined && previous !== runtimeInstanceId) {
    debugComponentTree.setHighlight(previous, undefined);
    renderInstance(previous, !debugComponentTree.isPicking());
  }
  highlightedView = rect ? runtimeInstanceId : undefined;
  debugComponentTree.setHighlight(runtimeInstanceId, rect);
}

type PickPointer = NonNullable<typeof pickPointer>;

function updatePickTarget(
  pointer: PickPointer,
  reference: ComponentTreeNodeReference,
  rootId: number,
  event: MouseMoveEvent,
): void {
  if (reference.nodeId === rootId) pointer.root = event.bounds;
  const targetReference = debugComponentTree.pickTargetFor(reference);
  if (!targetReference) return;
  const bounds =
    targetReference.nodeId === reference.nodeId
      ? event.bounds
      : debugComponentTree.boundsFor(targetReference);
  if (!bounds || !containsPointer(bounds, event)) return;
  if (pointer.target && area(bounds) >= area(pointer.target)) return;
  pointer.target = bounds;
  pointer.targetReference = targetReference;
}

function trackPickPointer(reference: ComponentTreeNodeReference, event: MouseMoveEvent): void {
  if (!debugComponentTree.isPicking()) return;
  const rootId = debugComponentTree.rootIdFor(reference.runtimeInstanceId, reference.renderId);
  if (rootId === undefined) return;
  const pointer = pointerAt(reference, event);
  updatePickTarget(pointer, reference, rootId, event);
  const { root, target, targetReference } = pointer;
  if (!root) return;
  if (!target || !targetReference) {
    if (debugComponentTree.highlightFor(reference.runtimeInstanceId)) {
      setOnlyHighlight(reference.runtimeInstanceId, undefined);
      viewsToRefresh.add(reference.runtimeInstanceId);
    }
    return;
  }
  const clipped = relativeBounds(target, root);
  if (clipped.width <= 0 || clipped.height <= 0) return;
  const label = debugComponentTree.pickLabel(targetReference);
  if (!label) return;
  const rect = { ...clipped, label };
  if (sameRect(debugComponentTree.highlightFor(reference.runtimeInstanceId), rect)) return;
  setOnlyHighlight(reference.runtimeInstanceId, rect);
  viewsToRefresh.add(reference.runtimeInstanceId);
}

function refreshHostWindow(): void {
  const hostWindow = globalThis.window as { refresh?(): void } | undefined;
  hostWindow?.refresh?.();
}

function showHighlight(runtimeInstanceId: number, target: NodeBounds, root: NodeBounds): void {
  setOnlyHighlight(runtimeInstanceId, relativeBounds(target, root));
  renderInstance(runtimeInstanceId, true);
}

type TrackedSelection = {
  runtimeInstanceId: number;
  sourceId: string;
  occurrence: number;
  viewRoot: boolean;
  target?: NodeBounds;
  root?: NodeBounds;
};

let trackedSelection: TrackedSelection | undefined;
let renderOccurrences = new Map<string, number>();
let selectedNeedsBounds = false;
let currentRender: number | undefined;
let seenBuilders = new WeakMap<object, string>();
let selectedTriggerOwner: object | undefined;
let pendingRootOutline: object | undefined;

function trackSelectionBounds(part: "target" | "root", tracked: TrackedSelection) {
  return (event: MouseMoveEvent): void => {
    if (tracked !== trackedSelection || debugComponentTree.isPicking()) return;
    tracked[part] = event.bounds;
    if (!tracked.target || !tracked.root) return;
    const rect = relativeBounds(tracked.target, tracked.root);
    if (sameRect(debugComponentTree.highlightFor(tracked.runtimeInstanceId), rect)) return;
    showHighlight(tracked.runtimeInstanceId, tracked.target, tracked.root);
  };
}

function listenWindowMoves(builder: object, part: "target" | "root"): void {
  const tracked = trackedSelection;
  const listen = Reflect.get(builder, "on_window_mouse_move");
  if (tracked && typeof listen === "function")
    Reflect.apply(listen, builder, [trackSelectionBounds(part, tracked)]);
}

function trackSelectedBuilder(
  builder: unknown,
  kind: string,
  sourceId: string,
): number | undefined {
  if (typeof builder !== "object" || builder === null || seenBuilders.has(builder)) return;
  seenBuilders.set(builder, kind);
  const occurrence = renderOccurrences.get(sourceId) ?? 0;
  renderOccurrences.set(sourceId, occurrence + 1);
  const tracked = trackedSelection;
  if (
    !tracked ||
    tracked.runtimeInstanceId !== currentRender ||
    tracked.sourceId !== sourceId ||
    tracked.occurrence !== occurrence
  )
    return occurrence;
  if (!debugComponentTree.isPicking()) outlineSelectedBuilder(builder, kind, tracked);
  return occurrence;
}

function outlineSelectedBuilder(builder: object, kind: string, tracked: TrackedSelection): void {
  if (kind === "GpuiBaseHoverCard" || kind === "GpuiBasePopover") {
    selectedTriggerOwner = builder;
    return;
  }
  const attach: unknown = Reflect.get(builder, "child");
  if (typeof attach === "function" && kind !== "svg" && kind !== "image" && kind !== "path") {
    const runtimeInstanceId = tracked.runtimeInstanceId;
    if (highlightedView === runtimeInstanceId) setOnlyHighlight(runtimeInstanceId, undefined);
    if (tracked.viewRoot) pendingRootOutline = builder;
    else Reflect.apply(attach, builder, [selectionOutline()]);
    return;
  }
  selectedNeedsBounds = true;
  listenWindowMoves(builder, "target");
}

const capturedOccurrences = new Map<number, Map<number, number>>();
const capturedNodeCounts = new Map<number, number>();
let renderNodeOccurrences = new Map<number, number>();

function attachRootOutline(output: unknown): void {
  const builder = pendingRootOutline;
  pendingRootOutline = undefined;
  if (!builder || builder !== output) return;
  const attach: unknown = Reflect.get(builder, "child");
  if (typeof attach === "function") Reflect.apply(attach, builder, [selectionOutline()]);
}

function beginRender(runtimeInstanceId: number): void {
  currentRender = runtimeInstanceId;
  renderOccurrences = new Map();
  renderNodeOccurrences = new Map();
  seenBuilders = new WeakMap();
  selectedTriggerOwner = undefined;
  selectedNeedsBounds = false;
  pendingRootOutline = undefined;
}

function endRender(runtimeInstanceId: number): void {
  pendingRenders.delete(runtimeInstanceId);
  capturingRenders.delete(runtimeInstanceId);
  currentRender = undefined;
  selectedTriggerOwner = undefined;
  pendingRootOutline = undefined;
}

function retryInterruptedViews(runtimeInstanceId: number): void {
  for (const interrupted of [...pendingRenders]) {
    if (interrupted === runtimeInstanceId) continue;
    pendingRenders.delete(interrupted);
    if (capturingRenders.delete(interrupted)) slowViews.add(interrupted);
    renderInstance(interrupted, true);
  }
}

function renderPlainly<T>(runtimeInstanceId: number, render: () => T): T {
  pendingRenders.add(runtimeInstanceId);
  let output: T;
  try {
    output = debugComponentTree.withoutCapture(render);
  } catch (error) {
    pendingRenders.delete(runtimeInstanceId);
    throw error;
  }
  pendingRenders.delete(runtimeInstanceId);
  return output;
}

function markSelectionBounds(runtimeInstanceId: number, root: unknown): void {
  const tracked = trackedSelection;
  if (!selectedNeedsBounds || tracked?.runtimeInstanceId !== runtimeInstanceId) return;
  if (tracked.target && tracked.root && !debugComponentTree.highlightFor(runtimeInstanceId))
    setOnlyHighlight(runtimeInstanceId, relativeBounds(tracked.target, tracked.root));
  if (typeof root === "object" && root !== null) listenWindowMoves(root, "root");
}

function recordMouseBounds(reference: ComponentTreeNodeReference) {
  return (event: MouseMoveEvent, cx: Context): void => {
    try {
      debugComponentTree.recordBounds(reference, event.bounds);
      trackPickPointer(reference, event);
      refreshView(reference.runtimeInstanceId, cx);
    } catch {}
  };
}

function overrideValues(table: Map<string, Map<string, unknown>>, sourceId: string | undefined) {
  return sourceId === undefined ? undefined : table.get(sourceId);
}

function applyStyleOverrides(builder: unknown): void {
  if (styleOverrides.size === 0) return;
  try {
    const overrides = overrideValues(styleOverrides, debugComponentTree.nativeSourceId(builder));
    if (!overrides || typeof builder !== "object" || builder === null) return;
    for (const [method, value] of overrides) {
      const apply: unknown = Reflect.get(builder, method);
      if (typeof apply === "function")
        Reflect.apply(apply, builder, value === undefined ? [] : [value]);
    }
  } catch {}
}

const liveViewContexts = new Map<object, AsyncContext>();
const instanceContexts = new Map<number, AsyncContext>();
const RENDER_REQUEST_DELAY_MS = 1;
const RENDER_STAGGER_MS = 40;

function requestRender(cx: AsyncContext, delayMs = 0): void {
  const notify = () => withoutObservation(() => cx.notify());
  try {
    const phase = cx.phase();
    if (delayMs === 0 && (phase === "event" || phase === "task")) notify();
    else cx.timer.after(delayMs || RENDER_REQUEST_DELAY_MS, notify);
  } catch {
    return;
  }
}

const plainRenders = new Set<number>();

function renderInstance(runtimeInstanceId: number | undefined, plain = false): void {
  if (runtimeInstanceId === undefined) return;
  const cx = instanceContexts.get(runtimeInstanceId);
  if (!cx) return;
  if (plain) plainRenders.add(runtimeInstanceId);
  requestRender(cx);
}

const slowViews = new Set<number>();
const capturingRenders = new Set<number>();
const RUNTIME_LOADED_AT = Date.now();
const WARMUP_MS = 2000;
const pendingRenders = new Set<number>();

export function rescueStuckViews(): number {
  const stuck = [...capturingRenders];
  capturingRenders.clear();
  for (const runtimeInstanceId of stuck) pendingRenders.delete(runtimeInstanceId);
  for (const runtimeInstanceId of stuck) {
    slowViews.add(runtimeInstanceId);
    recordConsoleEntry("warn", [
      `View ${runtimeInstanceId} hit the render time limit; DevTools stopped capturing it`,
    ]);
    renderInstance(runtimeInstanceId);
  }
  return stuck.length;
}

let inspectorSnapshotDue = false;

function refreshAllViews(): number {
  slowViews.clear();
  inspectorSnapshotDue = true;
  for (const view of debugComponentTree.snapshot().views)
    viewsToRefresh.add(view.runtimeInstanceId);
  return renderAllViews();
}

function renderAllViews(staggerMs = RENDER_STAGGER_MS): number {
  let delayMs = RENDER_REQUEST_DELAY_MS;
  for (const cx of liveViewContexts.values()) {
    requestRender(cx, delayMs);
    delayMs += staggerMs;
  }
  return delayMs;
}

export function refreshPickTargets(): number {
  slowViews.clear();
  inspectorSnapshotDue = true;
  for (const view of debugComponentTree.snapshot().views)
    viewsToRefresh.add(view.runtimeInstanceId);
  const collectMs = renderAllViews(0);
  refreshHostWindow();
  return collectMs;
}

export function setDevtoolsOverride(
  target: DevtoolsOverrideTarget,
  key: string,
  value: unknown,
): void {
  const table = target.kind === "jsx" ? propOverrides : styleOverrides;
  const values = table.get(target.sourceId) ?? new Map<string, unknown>();
  values.set(key, value);
  table.set(target.sourceId, values);
  refreshAllViews();
}

export function clearDevtoolsOverrides(): void {
  propOverrides.clear();
  styleOverrides.clear();
  refreshAllViews();
}

function trackedSelectionFor(
  runtimeInstanceId: number,
  view: ComponentTreeView,
  node: Exclude<ComponentTreeNode, { kind: "unobserved" }>,
): TrackedSelection {
  const occurrence =
    capturedOccurrences.get(runtimeInstanceId)?.get(node.nodeId) ??
    view.nodes.filter(
      (candidate) =>
        candidate.kind !== "unobserved" &&
        candidate.sourceId === node.sourceId &&
        candidate.nodeId < node.nodeId,
    ).length;
  return {
    runtimeInstanceId,
    sourceId: node.sourceId,
    occurrence,
    viewRoot: node.nodeId === view.rootId,
    target: node.bounds,
    root: view.nodes.find((candidate) => candidate.nodeId === view.rootId)?.bounds,
  };
}

function sameTrackedSelection(next: TrackedSelection): boolean {
  return (
    trackedSelection?.runtimeInstanceId === next.runtimeInstanceId &&
    trackedSelection.sourceId === next.sourceId &&
    trackedSelection.occurrence === next.occurrence &&
    trackedSelection.viewRoot === next.viewRoot
  );
}

export function highlightDevtoolsSelection(reference: ComponentTreeNodeReference): void {
  const { runtimeInstanceId, renderId, nodeId } = reference;
  const view = debugComponentTree
    .snapshot()
    .views.find(
      (candidate) =>
        candidate.runtimeInstanceId === runtimeInstanceId && candidate.renderId === renderId,
    );
  const node = view?.nodes.find((candidate) => candidate.nodeId === nodeId);
  if (view && node && node.kind !== "unobserved") {
    const next = trackedSelectionFor(runtimeInstanceId, view, node);
    if (sameTrackedSelection(next)) return;
    const affected = clearSelectionHighlights();
    trackedSelection = next;
    affected.add(runtimeInstanceId);
    for (const id of affected) renderInstance(id, true);
    return;
  }
  const affected = clearSelectionHighlights();
  for (const id of affected) renderInstance(id, true);
}

const LAYOUT_OUTLINE_REFRESH_MS = 250;
let outlinedLayout: string | undefined;
let layoutOutlineHost: number | undefined;
let layoutOutlineKey = "";
let layoutOutlineTask: Task | undefined;

function watchLayoutOutline(): void {
  const cx = layoutOutlineHost === undefined ? undefined : instanceContexts.get(layoutOutlineHost);
  if (!cx || (layoutOutlineTask && !layoutOutlineTask.is_done())) return;
  layoutOutlineTask = cx.timer.every(
    LAYOUT_OUTLINE_REFRESH_MS,
    () => {
      if (outlinedLayout === undefined) {
        layoutOutlineTask?.cancel();
        layoutOutlineTask = undefined;
        return;
      }
      if (JSON.stringify(layoutOutline(outlinedLayout)) !== layoutOutlineKey)
        renderInstance(layoutOutlineHost, true);
    },
    { owner: null },
  );
}

export function outlineDevtoolsLayout(layoutId: string): void {
  const affected = clearSelectionHighlights();
  outlinedLayout = layoutId;
  layoutOutlineHost = instanceContexts.keys().next().value;
  layoutOutlineKey = "";
  for (const id of affected) renderInstance(id, true);
  renderInstance(layoutOutlineHost, true);
  watchLayoutOutline();
}

function withLayoutOutline<T>(runtimeInstanceId: number, root: T): T {
  if (runtimeInstanceId !== layoutOutlineHost || outlinedLayout === undefined) return root;
  const outline = layoutOutline(outlinedLayout);
  layoutOutlineKey = JSON.stringify(outline);
  if (!outline || typeof root !== "object" || root === null) return root;
  const attach: unknown = Reflect.get(root, "child");
  return typeof attach === "function"
    ? (Reflect.apply(attach, root, [
        windowOutline(DEVTOOLS__LAYOUT_OUTLINE_ID, outline.rect, outline.origin),
      ]) as T)
    : root;
}

function clearSelectionHighlights(): Set<number> {
  pickPointer = undefined;
  const affected = new Set<number>();
  if (outlinedLayout !== undefined && layoutOutlineHost !== undefined)
    affected.add(layoutOutlineHost);
  outlinedLayout = undefined;
  if (trackedSelection) affected.add(trackedSelection.runtimeInstanceId);
  trackedSelection = undefined;
  if (highlightedView !== undefined) {
    affected.add(highlightedView);
    debugComponentTree.setHighlight(highlightedView, undefined);
    highlightedView = undefined;
  }
  return affected;
}

export function clearPickHighlight(): void {
  pickPointer = undefined;
  const highlighted = highlightedView;
  if (highlighted !== undefined) {
    setOnlyHighlight(highlighted, undefined);
    renderInstance(highlighted, true);
  }
  const selected = trackedSelection?.runtimeInstanceId;
  if (selected !== highlighted) renderInstance(selected, true);
}

export function clearDevtoolsHighlights(): void {
  for (const id of clearSelectionHighlights()) renderInstance(id, true);
}

export function refreshDevtoolsTargets(): number {
  const collectMs = refreshAllViews();
  refreshHostWindow();
  return collectMs;
}

function reportDevtoolsFailure(id: string, message: string | undefined): void {
  if (message !== undefined) recordConsoleError(id, new Error(message));
}

export function openInEditor(sourceId: string): void {
  const target = editorCommand(sourceId, treeOptions);
  if ("error" in target) return reportDevtoolsFailure("openInEditor", target.error);
  exec(target.command, target.args).catch((error: unknown) =>
    recordConsoleError("openInEditor", error),
  );
}

export function setSharedState(key: string, json: string): void {
  reportDevtoolsFailure("setSharedState", setSharedStateFromJson(key, json, setShared));
}

export const devtoolsActions = Object.freeze({
  refreshTargets: refreshDevtoolsTargets,
  refreshPickTargets,
  rescueStuckViews,
  clearPickHighlight,
  warmupMs: () => Math.max(0, RUNTIME_LOADED_AT + WARMUP_MS - Date.now()),
  setOverride: setDevtoolsOverride,
  clearOverrides: clearDevtoolsOverrides,
  openInEditor,
  setSharedState,
  highlight: highlightDevtoolsSelection,
  clearHighlights: clearDevtoolsHighlights,
  outlineLayout: outlineDevtoolsLayout,
  lastPick: () => lastPick,
});

const localDevtoolsStore = createLocalDevtoolsStore(debugComponentTree, devtoolsActions);

const componentFrames: StyleCall[][] = [];

setStyleObserver((styles, selection, ui, resolved) => {
  componentFrames.at(-1)?.push({ styles, selection, ui, resolved });
});

function overrideComponentProps(sourceId: string, props: unknown): unknown {
  const overrides = propOverrides.get(sourceId);
  if (!overrides || typeof props !== "object" || props === null) return props;
  return { ...props, ...Object.fromEntries(overrides) };
}

function renderObservedComponent(
  name: string,
  sourceId: string,
  component: (props: unknown) => unknown,
  given: unknown,
): unknown {
  const props = overrideComponentProps(sourceId, given);
  if (!capturing()) return component(props);
  const calls: StyleCall[] = [];
  componentFrames.push(calls);
  let result: unknown;
  try {
    result = component(props);
  } finally {
    componentFrames.pop();
  }
  try {
    debugComponentTree.markComponent(
      result,
      name,
      sourceId,
      inspectComponent({ name, sourceId, props, calls }),
    );
  } catch {}
  return result;
}

export function observeComponent<T>(name: string, sourceId: string, value: T, props?: unknown): T {
  if (props !== undefined && typeof value === "function")
    return ((given: unknown) =>
      renderObservedComponent(
        name,
        sourceId,
        value as (props: unknown) => unknown,
        given,
      )) as unknown as T;
  if (!capturing()) return value;
  try {
    debugComponentTree.markComponent(value, name, sourceId);
  } catch {}
  return value;
}

export function observeLogpoint(id: string, read: () => unknown): void {
  try {
    recordConsoleEntry("log", [id, read()]);
  } catch (error) {
    recordConsoleError(id, error);
  }
}

function observeBounds(
  builder: object,
  reference: ComponentTreeNodeReference,
  binding: ListenerBinding | undefined,
): void {
  const listen = Reflect.get(builder, "on_mouse_move");
  if (typeof listen === "function" && !binding?.claimed.has("on_mouse_move"))
    Reflect.apply(listen, builder, [recordMouseBounds(reference)]);
}

function observeHover(reference: ComponentTreeNodeReference) {
  return (hovered: boolean, cx?: Context): void => {
    try {
      debugComponentTree.recordHover(reference, hovered);
      if (
        !hovered &&
        debugComponentTree.isPicking() &&
        pickPointer?.targetReference?.runtimeInstanceId === reference.runtimeInstanceId &&
        pickPointer.targetReference.renderId === reference.renderId &&
        pickPointer.targetReference.nodeId === reference.nodeId
      ) {
        pickPointer = undefined;
        setOnlyHighlight(reference.runtimeInstanceId, undefined);
        if (cx) {
          viewsToRefresh.add(reference.runtimeInstanceId);
          refreshView(reference.runtimeInstanceId, cx);
        } else renderInstance(reference.runtimeInstanceId, true);
      }
    } catch {}
  };
}

const PICK_MUTED_METHODS = [
  "on_click",
  "on_mouse_down",
  "on_mouse_up",
  "on_mouse_down_out",
  "on_item_click",
  "on_item_secondary_click",
  "on_token_click",
  "on_link_click",
] as const;
const PICK_MUTED_PROPS = new Set<string>(PICK_MUTED_METHODS);

function observePicking(
  builder: object,
  reference: ComponentTreeNodeReference,
  binding: ListenerBinding | undefined,
): void {
  const listenHover = Reflect.get(builder, "on_hover");
  if (typeof listenHover === "function" && !binding?.claimed.has("on_hover"))
    Reflect.apply(listenHover, builder, [observeHover(reference)]);
  const listenMouseDown = Reflect.get(builder, "on_mouse_down");
  if (typeof listenMouseDown === "function") {
    Reflect.apply(listenMouseDown, builder, ["left", pinOnRightClick(reference)]);
    Reflect.apply(listenMouseDown, builder, ["right", pinOnRightClick(reference)]);
  }
}

let lastPick: DevtoolsPick | undefined;
let pinningPick = false;

function pinPickTarget(target: ComponentTreeNodeReference): void {
  if (pinningPick || !debugComponentTree.isPicking()) return;
  pinningPick = true;
  try {
    lastPick = { seq: (lastPick?.seq ?? 0) + 1, reference: target };
    debugComponentTree.recordHover(target, true);
    debugComponentTree.pinHover(target);
    debugComponentTree.setPicking(false);
    highlightDevtoolsSelection(target);
    renderInstance(target.runtimeInstanceId, true);
    renderAllViews();
  } finally {
    pinningPick = false;
  }
}

function pinOnRightClick(reference: ComponentTreeNodeReference) {
  return (_event: MouseButtonEvent, cx: Context): void => {
    cx.stop_propagation();
    if (!debugComponentTree.isPicking()) return;
    const target = debugComponentTree.pickTargetFor(reference);
    if (target) pinPickTarget(target);
  };
}

function pinPickOverlay(runtimeInstanceId?: number) {
  return (_event: MouseButtonEvent, cx: Context): void => {
    cx.stop_propagation();
    if (!debugComponentTree.isPicking()) return;
    const target = pickPointer?.targetReference;
    if (
      target &&
      (runtimeInstanceId === undefined || target.runtimeInstanceId === runtimeInstanceId)
    )
      pinPickTarget(target);
  };
}

function guardPickBuilder(builder: unknown): void {
  if (typeof builder !== "object" || builder === null) return;
  const listenMouseDown = Reflect.get(builder, "on_mouse_down");
  if (typeof listenMouseDown === "function") {
    Reflect.apply(listenMouseDown, builder, ["left", pinPickOverlay()]);
    Reflect.apply(listenMouseDown, builder, ["right", pinPickOverlay()]);
  }
  mutePointerActions(builder);
}

function mutePointerActions(builder: unknown): void {
  if (typeof builder !== "object" || builder === null) return;
  for (const method of PICK_MUTED_METHODS) {
    try {
      Reflect.set(builder, method, function keepChain(this: unknown) {
        return this;
      });
    } catch {}
  }
}

export function observeNativeBuilder<T>(
  builder: T,
  kind: string,
  sourceId: string,
  style?: string,
  semanticId?: unknown,
): T {
  const binding = pendingBinding?.sourceId === sourceId ? pendingBinding : undefined;
  pendingBinding = undefined;
  if (!recording()) return builder;
  const occurrence = trackSelectedBuilder(builder, kind, sourceId);
  if (!capturing()) {
    if (debugComponentTree.isPicking()) guardPickBuilder(builder);
    return builder;
  }
  observeBuilderNode(builder, { kind, sourceId, style, semanticId }, occurrence, binding);
  if (debugComponentTree.isPicking()) mutePointerActions(builder);
  return builder;
}

function builderPickable(builder: unknown, binding: ListenerBinding | undefined): boolean {
  if (typeof builder !== "object" || builder === null) return false;
  return (
    typeof Reflect.get(builder, "on_mouse_move") === "function" ||
    typeof Reflect.get(builder, "on_hover") === "function" ||
    typeof Reflect.get(builder, "on_mouse_down") === "function" ||
    (binding?.claimed.size ?? 0) > 0
  );
}

function observeBuilderNode(
  builder: unknown,
  {
    kind,
    sourceId,
    style,
    semanticId,
  }: { kind: string; sourceId: string; style: string | undefined; semanticId: unknown },
  occurrence: number | undefined,
  binding: ListenerBinding | undefined,
): void {
  try {
    const known = debugComponentTree.hasNativeNode(builder);
    const pickable = builderPickable(builder, binding);
    debugComponentTree.markBuilder(builder, {
      kind,
      sourceId,
      style,
      semanticId,
      opaque: true,
      pickable,
    });
    if (!known && typeof builder === "object" && builder !== null) {
      const reference = debugComponentTree.nodeReference(builder);
      if (reference) {
        if (occurrence !== undefined) renderNodeOccurrences.set(reference.nodeId, occurrence);
        if (binding) binding.reference = reference;
        observeBounds(builder, reference, binding);
        if (debugComponentTree.snapshot().picker.enabled)
          observePicking(builder, reference, binding);
      }
    }
  } catch {}
}

type AttachmentMethod = "child" | "children" | "trigger";

function nativeMethod(builder: object, method: AttachmentMethod | "id") {
  return Reflect.get(builder, method);
}

function recordAttachment(builder: object, method: AttachmentMethod, argument: unknown): void {
  try {
    if (!debugComponentTree.hasNativeNode(builder)) return;
    if (method === "child") debugComponentTree.attachChild(builder, argument);
    else if (Array.isArray(argument))
      for (let index = 0; index < argument.length; index++)
        debugComponentTree.attachChild(builder, argument[index]);
  } catch {}
}

function isReceiverObject(value: unknown): value is object {
  return (typeof value === "object" && value !== null) || typeof value === "function";
}

class ObservedAttachment {
  private readonly receiver: object;
  private readonly method: AttachmentMethod;
  private readonly attach: ReturnType<typeof nativeMethod>;

  constructor(receiver: object, method: AttachmentMethod) {
    this.receiver = receiver;
    this.method = method;
    this.attach = nativeMethod(receiver, method);
  }

  child(argument: unknown): unknown {
    return this.invoke(argument);
  }

  children(argument: unknown): unknown {
    return this.invoke(argument);
  }

  trigger(argument: unknown): unknown {
    const selection = trackedSelection;
    if (selection && this.receiver === selectedTriggerOwner && isReceiverObject(argument)) {
      selectedTriggerOwner = undefined;
      outlineSelectedBuilder(argument, seenBuilders.get(argument) ?? "", {
        ...selection,
        viewRoot: false,
      });
    }
    return Reflect.apply(this.attach, this.receiver, [argument]);
  }

  private invoke(argument: unknown): unknown {
    if (this.method === "child") applyStyleOverrides(argument);
    else if (Array.isArray(argument)) for (const child of argument) applyStyleOverrides(child);
    const result: unknown = Reflect.apply(this.attach, this.receiver, [argument]);
    if (result === this.receiver) recordAttachment(this.receiver, this.method, argument);
    return result;
  }
}

export function observeNativeBuilderMethod<T extends object>(
  builder: T,
  method: AttachmentMethod,
): Record<AttachmentMethod, (argument: unknown) => T>;
export function observeNativeBuilderMethod(builder: unknown, method: AttachmentMethod): unknown;
export function observeNativeBuilderMethod(builder: unknown, method: AttachmentMethod): unknown {
  if (!isReceiverObject(builder)) return builder;
  if (method === "trigger" ? builder !== selectedTriggerOwner : !attachmentsObserved())
    return builder;
  return new ObservedAttachment(builder, method);
}

export function observeAppendChild(el: NativeElement, value: unknown): NativeElement {
  if (value === null || value === undefined || typeof value === "boolean") return el;
  const method = Array.isArray(value) ? "children" : "child";
  return appendChild(observeNativeBuilderMethod(el, method) as NativeElement, value);
}

export function observeNativeBuilderId<T extends object>(
  builder: T,
): { id(semanticId: unknown): T };
export function observeNativeBuilderId(builder: unknown): unknown;
export function observeNativeBuilderId(builder: unknown): unknown {
  if (!capturing() || !isReceiverObject(builder)) return builder;
  const receiver = builder;
  const identify = nativeMethod(receiver, "id");
  return {
    id(semanticId: unknown): unknown {
      const result: unknown = Reflect.apply(identify, receiver, [semanticId]);
      try {
        if (result === receiver) debugComponentTree.markSemanticId(receiver, semanticId);
      } catch {}
      return result;
    },
  };
}

export function overrideJsxProps(
  sourceId: string,
  input: readonly (readonly [string, unknown])[],
): readonly (readonly [string, unknown])[] {
  if (!Array.isArray(input)) return input;
  let entries = input;
  if (debugComponentTree.isPicking()) {
    const filtered = entries.filter(([key]) => !PICK_MUTED_PROPS.has(key));
    if (filtered.length !== entries.length) entries = filtered;
  }
  const overrides = propOverrides.get(sourceId);
  if (overrides && entries.some(([key]) => overrides.has(key))) {
    entries = entries.map(([key, value]) =>
      overrides.has(key) ? ([key, overrides.get(key)] as const) : ([key, value] as const),
    );
  }
  outlineSelectedTrigger(sourceId, entries);
  return withObservedListeners(sourceId, entries);
}

function outlineSelectedTrigger(
  sourceId: string,
  entries: readonly (readonly [string, unknown])[],
): void {
  const tracked = trackedSelection;
  const trigger: unknown = entries.find(([key]) => key === "trigger")?.[1];
  if (
    !tracked ||
    !isReceiverObject(trigger) ||
    tracked.runtimeInstanceId !== currentRender ||
    tracked.sourceId !== sourceId ||
    tracked.occurrence !== (renderOccurrences.get(sourceId) ?? 0)
  )
    return;
  outlineSelectedBuilder(trigger, seenBuilders.get(trigger) ?? "", { ...tracked, viewRoot: false });
}

type ListenerSlot = "on_mouse_move" | "on_hover";
type ListenerBinding = {
  sourceId: string;
  reference?: ComponentTreeNodeReference;
  claimed: Set<ListenerSlot>;
};

let pendingBinding: ListenerBinding | undefined;

function withObservedListeners(
  sourceId: string,
  input: readonly (readonly [string, unknown])[],
): readonly (readonly [string, unknown])[] {
  pendingBinding = undefined;
  if (!capturing()) return input;
  const binding: ListenerBinding = { sourceId, claimed: new Set() };
  const wrap = (slot: ListenerSlot, value: unknown): unknown => {
    if (typeof value !== "function") return value;
    if (slot === "on_hover" && !debugComponentTree.snapshot().picker.enabled) return value;
    binding.claimed.add(slot);
    const handler = value as (...args: unknown[]) => unknown;
    if (slot === "on_mouse_move") {
      return (event: MouseMoveEvent, cx: Context): void => {
        Reflect.apply(handler, undefined, [event, cx]);
        if (binding.reference) recordMouseBounds(binding.reference)(event, cx);
      };
    }
    return (hovered: boolean, cx: Context): void => {
      Reflect.apply(handler, undefined, [hovered, cx]);
      if (binding.reference) observeHover(binding.reference)(hovered, cx);
    };
  };
  const entries = input.map(([key, value]) => {
    if (key !== "on_mouse_move" && key !== "on_hover") return [key, value] as const;
    return [key, wrap(key, value)] as const;
  });
  if (binding.claimed.size === 0) return input;
  pendingBinding = binding;
  return entries;
}

installConsoleCapture();
debugComponentTree.setRecording(false);

export function openNativeDevtools(): void {
  void openDevtoolsWindow(localDevtoolsStore);
}

registerHeaderCommand("devtools", openNativeDevtools);
void resumeDevtoolsWindow(localDevtoolsStore);

function withPickHighlight<T>(runtimeInstanceId: number, root: T): T {
  const outlined = withLayoutOutline(runtimeInstanceId, root);
  const highlight = debugComponentTree.highlightFor(runtimeInstanceId);
  if (!highlight || typeof outlined !== "object" || outlined === null) return outlined;
  const attach: unknown = Reflect.get(outlined, "child");
  const onPick = debugComponentTree.isPicking() ? pinPickOverlay(runtimeInstanceId) : undefined;
  return typeof attach === "function"
    ? (Reflect.apply(attach, outlined, [pickHighlight(highlight, onPick)]) as T)
    : outlined;
}

export const roles = { [MOD__DEVTOOLS_ID]: NativeDevtools };

let heapSampler: { cancel(): void } | undefined;

function heapCounts(): Record<string, number> {
  return {
    liveViewContexts: liveViewContexts.size,
    instanceContexts: instanceContexts.size,
    plainRenders: plainRenders.size,
    slowViews: slowViews.size,
    capturingRenders: capturingRenders.size,
    pendingRenders: pendingRenders.size,
    viewsToRefresh: viewsToRefresh.size,
    capturedOccurrences: capturedOccurrences.size,
    treeViews: debugComponentTree.snapshot().views.length,
    stateWrites: getStateWrites().length,
  };
}

export default class DebugOrca extends ObservedOrca {
  init(input: Parameters<NonNullable<View["init"]>>[0], cx: AsyncContext): void {
    super.init(input, cx);
    heapSampler ??= startHeapSampler(
      `${DEVTOOLS_OUTPUT_FOLDER}/orca-heap${appHome().replaceAll("/", "-")}.json`,
      heapCounts,
    );
    cx.spawn((owner) => {
      liveViewContexts.set(this, owner);
      addBridgeContext(this, owner);
    });
  }

  close(cx: AsyncContext): void | Promise<void> {
    const viewContext = liveViewContexts.get(this);
    liveViewContexts.delete(this);
    removeBridgeContext(this);
    for (const [instanceId, context] of instanceContexts) {
      if (context !== viewContext) continue;
      instanceContexts.delete(instanceId);
      plainRenders.delete(instanceId);
    }
    return super.close(cx);
  }

  protected createRole(role: CoreRole): CoreRoleView | undefined {
    if (role !== MOD__DEVTOOLS_ID) return super.createRole(role);
    const DevtoolsView = roles[MOD__DEVTOOLS_ID];
    return new DevtoolsView(
      isRemoteDevtools(hostProps()) ? connectRemoteDevtools(appHome()) : localDevtoolsStore,
    );
  }

  protected shouldRecordRender(roleId: CoreRole): boolean {
    return roleId !== MOD__DEVTOOLS_ID;
  }

  protected renderNodeCount(instanceId: number): number | undefined {
    return capturedNodeCounts.get(instanceId);
  }

  protected captureRender(
    roleId: CoreRole,
    runtimeInstanceId: number,
    render: () => ReturnType<View["render"]>,
  ): ReturnType<View["render"]> {
    if (roleId === MOD__DEVTOOLS_ID)
      return withoutObservation(() => this.captureInspector(roleId, runtimeInstanceId, render));
    capturedNodeCounts.delete(runtimeInstanceId);
    const viewContext = liveViewContexts.get(this);
    if (viewContext) instanceContexts.set(runtimeInstanceId, viewContext);
    debugComponentTree.resetScope();
    retryInterruptedViews(runtimeInstanceId);
    const plainRequested = plainRenders.delete(runtimeInstanceId);
    if (!observing()) return renderPlainly(runtimeInstanceId, render);
    beginRender(runtimeInstanceId);
    const decorated = () => {
      const output = render();
      attachRootOutline(output);
      applyStyleOverrides(output);
      markSelectionBounds(runtimeInstanceId, output);
      return output;
    };
    const plain = plainRequested || slowViews.has(runtimeInstanceId) || !recording();
    let root: ReturnType<View["render"]>;
    pendingRenders.add(runtimeInstanceId);
    try {
      if (plain) root = debugComponentTree.withoutCapture(decorated);
      else {
        capturingRenders.add(runtimeInstanceId);
        root = debugComponentTree.captureView(
          { roleId, runtimeInstanceId },
          decorated,
          () => this.role,
          () => hostProps(),
        );
      }
    } catch (error) {
      endRender(runtimeInstanceId);
      recordConsoleError(`${roleId} render`, error);
      throw error;
    }
    endRender(runtimeInstanceId);
    if (!plain) {
      capturedOccurrences.set(runtimeInstanceId, renderNodeOccurrences);
      const view = debugComponentTree
        .snapshot()
        .views.find((item) => item.runtimeInstanceId === runtimeInstanceId);
      if (view) capturedNodeCounts.set(runtimeInstanceId, view.nodes.length + view.droppedNodes);
    }
    return withPickHighlight(runtimeInstanceId, root);
  }

  private captureInspector(
    roleId: CoreRole,
    runtimeInstanceId: number,
    render: () => ReturnType<View["render"]>,
  ): ReturnType<View["render"]> {
    if (!inspectorSnapshotDue || !recording()) return debugComponentTree.withoutCapture(render);
    inspectorSnapshotDue = false;
    return debugComponentTree.captureView(
      { roleId, runtimeInstanceId },
      render,
      () => this.role,
      () => hostProps(),
    );
  }

  protected closeCapture(instanceId: number): void {
    capturedOccurrences.delete(instanceId);
    capturedNodeCounts.delete(instanceId);
    debugComponentTree.closeView(instanceId);
  }
}
