import { APP_PREFIX } from "@/settings/definitions/app";
import { isCoreRole, type CoreRole } from "@/settings/definitions/core-mod-roles";
import type { ComponentInspection } from "@/devtools/observability/component-inspection";
import { changedFields, previewFields, type ValuePreview } from "@/devtools/store/value-preview";

export const COMPONENT_TREE_NODE_KINDS = Object.freeze([
  "component",
  "div",
  "span",
  "p",
  "button",
  "svg",
  "image",
  "list",
  "uniform_list",
  "h_flex",
  "v_flex",
  "v_virtual_list",
  "GpuiBaseButton",
  "GpuiBaseCheckbox",
  "GpuiBaseHoverCard",
  "GpuiBaseInput",
  "GpuiBaseLink",
  "GpuiBasePopover",
  "Scrollbar",
  "GpuiBaseSwitch",
  "GpuiBaseTextarea",
  "GpuiBaseTextView",
] as const);

type ObservedNodeKind = (typeof COMPONENT_TREE_NODE_KINDS)[number];

export type NodeBounds = Readonly<{ x: number; y: number; width: number; height: number }>;

export type HighlightBounds = NodeBounds & Readonly<{ label?: string }>;

type ObservedNode = Readonly<{
  nodeId: number;
  kind: ObservedNodeKind;
  sourceId: string;
  semanticId?: string;
  style?: string;
  childIds: readonly number[];
  bounds?: NodeBounds;
  pickable?: false;
  coverage: "observed" | "opaque";
}>;

type UnobservedNode = Readonly<{
  nodeId: number;
  kind: "unobserved";
  childIds: readonly number[];
  coverage: "unobserved";
  sourceId?: never;
  semanticId?: never;
  style?: never;
  bounds?: never;
}>;

export type ComponentTreeNode = ObservedNode | UnobservedNode;

type JsxKind = "component" | "div" | "span" | "p" | "button";

export type ComponentTreeJsxCallsite = Readonly<{
  instanceId: number;
  nodeId: number;
  kind: JsxKind;
  sourceId: string;
  name?: string;
  props?: ValuePreview;
  changedProps?: readonly string[];
  inspection?: ComponentInspection;
}>;

export type ComponentTreeNodeReference = Readonly<{
  runtimeInstanceId: number;
  renderId: number;
  nodeId: number;
}>;

export type ComponentTreeView = Readonly<{
  roleId: CoreRole;
  runtimeInstanceId: number;
  renderId: number;
  rootId: number;
  nodes: readonly ComponentTreeNode[];
  jsxCallsites: readonly ComponentTreeJsxCallsite[];
  droppedNodes: number;
  droppedAttachments: number;
  droppedJsxCallsites: number;
  state?: ValuePreview;
  changedState?: readonly string[];
  props?: ValuePreview;
}>;

export type ComponentTreePickerCandidate = Readonly<{
  reference: ComponentTreeNodeReference;
  pinned: boolean;
}>;

export type ComponentTreePicker = Readonly<{
  enabled: boolean;
  candidates: readonly ComponentTreePickerCandidate[];
  droppedCandidates: number;
}>;

export type ComponentTreeSnapshot = Readonly<{
  revision: number;
  views: readonly ComponentTreeView[];
  droppedViews: number;
  picker: ComponentTreePicker;
}>;

type Capacity = { maxViews: number; maxNodes: number; maxDepth: number };

type CollectorOptions = {
  sourceFiles: readonly string[];
  root?: string;
  editor?: string;
  staticIds?: readonly string[];
  idPrefixes?: readonly string[];
  limits?: Partial<Capacity>;
};

type BuilderMetadata = {
  kind: unknown;
  sourceId: unknown;
  semanticId?: unknown;
  style?: unknown;
  opaque?: boolean;
  pickable?: boolean;
};

type NativeMetadata = {
  kind: ObservedNodeKind;
  sourceId: string;
  semanticId?: string;
  style?: string;
};

type CapturedNode = {
  nodeId: number;
  native?: NativeMetadata;
  jsxCallsites: ComponentTreeJsxCallsite[];
  children: Set<CapturedNode>;
  bounds?: NodeBounds;
  pickable?: boolean;
  opaque: boolean;
};

type ApprovedViewIdentity = { roleId: CoreRole; runtimeInstanceId: number };

type Capture = ApprovedViewIdentity & {
  renderId: number;
  builders: WeakMap<object, CapturedNode>;
  nodes: CapturedNode[];
  attachmentCount: number;
  jsxCallsiteCount: number;
  droppedNodes: number;
  droppedAttachments: number;
  droppedJsxCallsites: number;
  jsxProps: Map<string, ValuePreview>;
  jsxCounts: Map<string, number>;
  startedAtMs: number;
  operations: number;
  overBudget: boolean;
  cancelled: boolean;
};

type CaptureScope = {
  previous: CaptureScope | undefined;
  capture: Capture | undefined;
};

type ViewIdentity = { roleId: string; runtimeInstanceId: number };
type Thenable = { then: (...args: never[]) => unknown };

const defaultCapacity: Readonly<Capacity> = {
  maxViews: 16,
  maxNodes: 2048,
  maxDepth: 64,
};
const maxPickerCandidates = 64;
const maxStyleLength = 600;
const maxComponentNameLength = 120;
const captureBudgetMs = 20;
const budgetCheckInterval = 128;
const maxPrefixMatches = 4096;
const jsxPropsSkip: ReadonlySet<string> = new Set(["children"]);
const noFieldsSkip: ReadonlySet<string> = new Set();
const sourcePattern =
  /^(src\/(?:[\w-]+\/)*[\w-][\w.-]*\.(?:[cm]?tsx?|herdr))#L[1-9]\d{0,7}:C[1-9]\d{0,7}$/;
const unobservedRoot: UnobservedNode = Object.freeze({
  nodeId: 0,
  kind: "unobserved",
  childIds: Object.freeze<[]>([]),
  coverage: "unobserved",
});

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readViewIdentity(view: ViewIdentity): ApprovedViewIdentity | undefined {
  try {
    const { roleId, runtimeInstanceId } = view;
    if (isCoreRole(roleId) && isPositiveInteger(runtimeInstanceId))
      return { roleId, runtimeInstanceId };
  } catch {
    return;
  }
}

function capacity(value: number | undefined, maximum: number): number {
  return isPositiveInteger(value) ? Math.min(value, maximum) : maximum;
}

function isBuilder(value: unknown): value is object {
  return (typeof value === "object" && value !== null) || typeof value === "function";
}

function isSynchronousResult(value: unknown): boolean {
  if (!isBuilder(value)) return true;
  try {
    return !(value instanceof Promise) && typeof Reflect.get(value, "then") !== "function";
  } catch {
    return false;
  }
}

function isNodeKind(value: unknown): value is ObservedNodeKind {
  return COMPONENT_TREE_NODE_KINDS.some((kind) => kind === value);
}

function isJsxKind(value: unknown): value is JsxKind {
  return (
    value === "component" ||
    value === "div" ||
    value === "span" ||
    value === "p" ||
    value === "button"
  );
}

function isApprovedSource(value: unknown, sourceFiles: ReadonlySet<string>): value is string {
  if (typeof value !== "string" || value.length > 512) return false;
  const match = sourcePattern.exec(value);
  return match?.[0] === value && sourceFiles.has(match[1] ?? "");
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function hasBoundsFields(value: unknown): value is Record<keyof NodeBounds, unknown> {
  return isBuilder(value) && "x" in value && "y" in value && "width" in value && "height" in value;
}

function sanitizeBounds(value: unknown): NodeBounds | undefined {
  if (!hasBoundsFields(value)) return;
  const { x, y, width, height } = value;
  if (
    !isFiniteNumber(x) ||
    !isFiniteNumber(y) ||
    !isFiniteNumber(width) ||
    !isFiniteNumber(height) ||
    width < 0 ||
    height < 0
  )
    return;
  return Object.freeze({ x, y, width, height });
}

function sameBounds(previous: NodeBounds | undefined, next: NodeBounds): boolean {
  return (
    previous?.x === next.x &&
    previous.y === next.y &&
    previous.width === next.width &&
    previous.height === next.height
  );
}

function chainStyle(style: unknown, previous: string | undefined): string | undefined {
  if (typeof style === "string" && style) return style.slice(0, maxStyleLength);
  return previous;
}

function hoverKey(reference: ComponentTreeNodeReference): string {
  return `${reference.runtimeInstanceId}:${reference.renderId}:${reference.nodeId}`;
}

function viewComponentName(roleId: string): string {
  const prefix = `${APP_PREFIX}-`;
  const label = roleId.startsWith(prefix) ? roleId.slice(prefix.length) : roleId;
  return label
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

type ViewIndex = {
  nodes: Map<number, ComponentTreeNode>;
  parents: Map<number, number>;
  componentNames: Map<number, string>;
};

function treeNode(node: CapturedNode, childIds: number[], incomplete: boolean): ComponentTreeNode {
  const { nodeId, native, bounds } = node;
  const children = Object.freeze(childIds);
  if (!native)
    return Object.freeze({
      nodeId,
      childIds: children,
      kind: "unobserved",
      coverage: "unobserved",
    });
  return Object.freeze({
    nodeId,
    ...native,
    ...(bounds ? { bounds } : {}),
    ...(node.pickable === false ? { pickable: false as const } : {}),
    childIds: children,
    coverage: incomplete ? "opaque" : "observed",
  });
}

function buildTree(root: CapturedNode, maxDepth: number) {
  const visited = new Set([root]);
  const queue = [{ node: root, depth: 1 }];
  const nodes: ComponentTreeNode[] = [];
  const jsxCallsites: ComponentTreeJsxCallsite[] = [];

  for (const { node, depth } of queue) {
    const childIds: number[] = [];
    let incomplete = node.opaque;
    for (const child of node.children) {
      if (visited.has(child)) {
        incomplete = true;
        continue;
      }
      visited.add(child);
      queue.push({ node: child, depth: depth + 1 });
      if (depth < maxDepth) childIds.push(child.nodeId);
      else incomplete = true;
    }
    if (depth <= maxDepth) {
      nodes.push(treeNode(node, childIds, incomplete));
      jsxCallsites.push(...node.jsxCallsites);
    }
  }

  return {
    nodes: Object.freeze(nodes),
    jsxCallsites: Object.freeze(jsxCallsites),
    omittedNodes: visited.size - nodes.length,
  };
}

function buildView(capture: Capture, root: unknown, maxDepth: number): ComponentTreeView {
  const observedRoot = isBuilder(root) ? capture.builders.get(root) : undefined;
  const { nodes, jsxCallsites, omittedNodes } = observedRoot
    ? buildTree(observedRoot, maxDepth)
    : { nodes: Object.freeze([unobservedRoot]), jsxCallsites: Object.freeze([]), omittedNodes: 0 };
  return Object.freeze({
    roleId: capture.roleId,
    runtimeInstanceId: capture.runtimeInstanceId,
    renderId: capture.renderId,
    rootId: observedRoot?.nodeId ?? 0,
    nodes,
    jsxCallsites,
    droppedNodes: capture.droppedNodes + omittedNodes,
    droppedAttachments: capture.droppedAttachments,
    droppedJsxCallsites: capture.droppedJsxCallsites,
  });
}

class ComponentTreeCollector {
  private readonly sourceFiles: ReadonlySet<string>;
  private readonly staticIds: ReadonlySet<string>;
  private readonly idPrefixes: readonly string[];
  private readonly maxViews: number;
  private readonly maxNodes: number;
  private readonly maxDepth: number;
  private readonly views = new Map<number, ComponentTreeView>();
  private readonly listeners = new Set<() => void>();
  private readonly hoverCandidates = new Map<string, ComponentTreePickerCandidate>();
  private readonly lastJsxProps = new Map<number, Map<string, ValuePreview>>();
  private readonly highlights = new Map<number, HighlightBounds>();
  private readonly nodeIndex = new WeakMap<ComponentTreeView, ViewIndex>();
  private readonly hoverSources = new Map<string, Set<string>>();
  private pickerDirty = false;
  private readonly prefixMatches = new Map<string, string | undefined>();
  private readonly pendingBounds = new Map<
    number,
    { renderId: number; nodes: Map<number, NodeBounds> }
  >();
  private droppedPickerCandidates = 0;
  private picking = false;
  private recording = true;
  private activeScope: CaptureScope | undefined;
  private nextRenderId = 1;
  private currentSnapshot: ComponentTreeSnapshot = Object.freeze({
    revision: 0,
    views: Object.freeze([]),
    droppedViews: 0,
    picker: Object.freeze({
      enabled: false,
      candidates: Object.freeze([]),
      droppedCandidates: 0,
    }),
  });

  constructor(options: CollectorOptions) {
    this.sourceFiles = new Set(options.sourceFiles);
    this.staticIds = new Set(options.staticIds);
    this.idPrefixes = [...(options.idPrefixes ?? [])]
      .filter((prefix) => prefix.length > 0)
      .sort((first, second) => second.length - first.length);
    this.maxViews = capacity(options.limits?.maxViews, defaultCapacity.maxViews);
    this.maxNodes = capacity(options.limits?.maxNodes, defaultCapacity.maxNodes);
    this.maxDepth = capacity(options.limits?.maxDepth, defaultCapacity.maxDepth);
  }

  private publish(droppedViews = this.currentSnapshot.droppedViews): void {
    this.pickerDirty = false;
    this.materializeBounds();
    this.currentSnapshot = Object.freeze({
      revision: this.currentSnapshot.revision + 1,
      views: Object.freeze([...this.views.values()]),
      droppedViews,
      picker: Object.freeze({
        enabled: this.picking,
        candidates: Object.freeze([...this.hoverCandidates.values()]),
        droppedCandidates: this.droppedPickerCandidates,
      }),
    });
    for (const listener of [...this.listeners]) {
      try {
        listener();
      } catch {
        continue;
      }
    }
  }

  private cancelCaptures(runtimeInstanceId: number): void {
    for (let scope = this.activeScope; scope; scope = scope.previous) {
      if (scope.capture?.runtimeInstanceId === runtimeInstanceId) scope.capture.cancelled = true;
    }
  }

  private beginCapture(view: ApprovedViewIdentity): Capture {
    this.cancelCaptures(view.runtimeInstanceId);
    if (this.clearHoverCandidates(view.runtimeInstanceId)) this.publish();
    return {
      ...view,
      renderId: this.nextRenderId++,
      builders: new WeakMap(),
      nodes: [],
      attachmentCount: 0,
      jsxCallsiteCount: 0,
      droppedNodes: 0,
      droppedAttachments: 0,
      droppedJsxCallsites: 0,
      jsxProps: new Map(),
      jsxCounts: new Map(),
      startedAtMs: Date.now(),
      operations: 0,
      overBudget: false,
      cancelled: false,
    };
  }

  captureView<T>(
    view: ViewIdentity,
    render: () => T & Exclude<T, Thenable>,
    stateOf?: () => unknown,
    propsOf?: () => unknown,
  ): T {
    if (!this.recording) return render();
    const previous = this.activeScope;
    const identity = readViewIdentity(view);
    const capture = identity ? this.beginCapture(identity) : undefined;
    this.activeScope = { previous, capture };

    let result: T;
    try {
      result = render();
      if (!capture || capture.cancelled || !isSynchronousResult(result)) return result;
    } finally {
      this.activeScope = previous;
    }

    if (capture.cancelled) return result;
    try {
      const tree = withProps(
        this.withState(buildView(capture, result, this.maxDepth), stateOf),
        propsOf,
      );
      this.lastJsxProps.set(tree.runtimeInstanceId, capture.jsxProps);
      let droppedViews = this.currentSnapshot.droppedViews;
      this.views.delete(tree.runtimeInstanceId);
      if (this.views.size >= this.maxViews) {
        const oldest = this.views.keys().next();
        if (!oldest.done && this.views.delete(oldest.value)) {
          this.clearHoverCandidates(oldest.value);
          droppedViews++;
        }
      }
      this.views.set(tree.runtimeInstanceId, tree);
      this.publish(droppedViews);
    } catch {
      return result;
    }
    return result;
  }

  private withState(view: ComponentTreeView, stateOf?: () => unknown): ComponentTreeView {
    if (!stateOf) return view;
    const state = previewFields(stateOf(), noFieldsSkip);
    const changedState = changedFields(this.views.get(view.runtimeInstanceId)?.state, state);
    return Object.freeze({ ...view, state, changedState });
  }

  private jsxPropsPreview(capture: Capture, sourceId: string, props: unknown) {
    if (props === undefined) return {};
    const preview = previewFields(props, jsxPropsSkip);
    const occurrence = capture.jsxCounts.get(sourceId) ?? 0;
    capture.jsxCounts.set(sourceId, occurrence + 1);
    const key = `${sourceId}|${occurrence}`;
    capture.jsxProps.set(key, preview);
    const previous = this.lastJsxProps.get(capture.runtimeInstanceId)?.get(key);
    return { props: preview, changedProps: changedFields(previous, preview) };
  }

  private nativeMetadata(
    kind: ObservedNodeKind,
    sourceId: string,
    semanticId: unknown,
    style: unknown,
    previous: NativeMetadata | undefined,
  ): NativeMetadata {
    const chain = chainStyle(style, previous?.style);
    return {
      kind,
      sourceId,
      semanticId: this.approvedSemanticId(semanticId) ?? previous?.semanticId,
      ...(chain ? { style: chain } : {}),
    };
  }

  private approvedSemanticId(value: unknown): string | undefined {
    if (typeof value !== "string") return;
    if (this.staticIds.has(value)) return value;
    if (this.prefixMatches.has(value)) return this.prefixMatches.get(value);
    if (this.prefixMatches.size >= maxPrefixMatches) this.prefixMatches.clear();
    const prefix = this.idPrefixes.find((candidate) => value.startsWith(candidate));
    this.prefixMatches.set(value, prefix);
    return prefix;
  }

  withoutCapture<T>(operation: () => T): T {
    const previous = this.activeScope;
    this.activeScope = undefined;
    try {
      return operation();
    } finally {
      this.activeScope = previous;
    }
  }

  private withinBudget(capture: Capture): boolean {
    if (capture.overBudget) return false;
    if (++capture.operations % budgetCheckInterval !== 0) return true;
    if (Date.now() - capture.startedAtMs <= captureBudgetMs) return true;
    capture.overBudget = true;
    return false;
  }

  private capturedNode(capture: Capture, builder: object): CapturedNode | undefined {
    const existing = capture.builders.get(builder);
    if (existing) return existing;
    if (!this.withinBudget(capture) || capture.nodes.length >= this.maxNodes) {
      capture.droppedNodes++;
      return;
    }
    const node: CapturedNode = {
      nodeId: capture.nodes.length + 1,
      children: new Set(),
      jsxCallsites: [],
      opaque: false,
    };
    capture.builders.set(builder, node);
    capture.nodes.push(node);
    return node;
  }

  markBuilder<T>(builder: T, metadata: BuilderMetadata): T {
    const capture = this.activeScope?.capture;
    if (!capture || capture.cancelled || !isBuilder(builder)) return builder;

    try {
      const { kind, sourceId, semanticId, style, opaque, pickable } = metadata;
      if (!isNodeKind(kind) || !isApprovedSource(sourceId, this.sourceFiles)) return builder;
      const node = this.capturedNode(capture, builder);
      if (node) {
        node.native = this.nativeMetadata(kind, sourceId, semanticId, style, node.native);
        node.opaque ||= opaque === true;
        if (pickable === false) node.pickable = false;
      }
    } catch {}
    return builder;
  }

  markSemanticId(builder: unknown, value: unknown): void {
    const capture = this.activeScope?.capture;
    if (!capture || capture.cancelled || !isBuilder(builder)) return;
    const node = capture.builders.get(builder);
    if (!node?.native) return;
    const semanticId = this.approvedSemanticId(value);
    if (!semanticId) return;
    node.native = { ...node.native, semanticId };
  }

  markJsx(builder: unknown, kind: unknown, sourceId: unknown, props?: unknown): void {
    const capture = this.activeScope?.capture;
    if (!capture || capture.cancelled || !isBuilder(builder)) return;
    if (!isJsxKind(kind) || !isApprovedSource(sourceId, this.sourceFiles)) return;

    if (capture.jsxCallsiteCount >= this.maxNodes) {
      capture.droppedJsxCallsites++;
      return;
    }
    const node = this.capturedNode(capture, builder);
    if (!node) {
      capture.droppedJsxCallsites++;
      return;
    }
    const instanceId = ++capture.jsxCallsiteCount;
    node.jsxCallsites.push(
      Object.freeze({
        instanceId,
        nodeId: node.nodeId,
        kind,
        sourceId,
        ...this.jsxPropsPreview(capture, sourceId, props),
      }),
    );
  }

  markComponent(
    builder: unknown,
    name: unknown,
    sourceId: unknown,
    inspection?: ComponentInspection,
  ): void {
    const capture = this.activeScope?.capture;
    if (!capture || capture.cancelled || !isBuilder(builder) || typeof name !== "string") return;
    const node = capture.builders.get(builder);
    if (!node?.native || !isApprovedSource(sourceId, this.sourceFiles)) return;
    if (!this.withinBudget(capture) || capture.jsxCallsiteCount >= this.maxNodes) {
      capture.droppedJsxCallsites++;
      return;
    }
    dropInnerComponentMarker(node.jsxCallsites);
    const instanceId = ++capture.jsxCallsiteCount;
    node.jsxCallsites.push(
      Object.freeze({
        instanceId,
        nodeId: node.nodeId,
        kind: "component",
        sourceId,
        name: name.slice(0, maxComponentNameLength),
        ...(inspection ? { inspection } : {}),
      }),
    );
  }

  attachChild(parent: unknown, child: unknown): void {
    const capture = this.activeScope?.capture;
    if (!capture || capture.cancelled || !isBuilder(parent)) return;

    const parentNode = capture.builders.get(parent);
    if (!parentNode) return;
    const childNode = isBuilder(child) ? capture.builders.get(child) : undefined;
    if (!childNode) {
      parentNode.opaque = true;
      return;
    }
    if (!this.withinBudget(capture)) {
      capture.droppedAttachments++;
      parentNode.opaque = true;
      return;
    }
    if (parentNode.children.has(childNode)) return;
    if (capture.attachmentCount >= this.maxNodes) {
      capture.droppedAttachments++;
      parentNode.opaque = true;
      return;
    }
    parentNode.children.add(childNode);
    capture.attachmentCount++;
  }

  hasNativeNode(builder: unknown): boolean {
    const capture = this.activeScope?.capture;
    if (!capture || capture.cancelled || !isBuilder(builder)) return false;
    return capture.builders.get(builder)?.native !== undefined;
  }

  nodeReference(builder: unknown): ComponentTreeNodeReference | undefined {
    const capture = this.activeScope?.capture;
    if (!capture || capture.cancelled || !isBuilder(builder)) return;
    const node = capture.builders.get(builder);
    if (node?.native) {
      return Object.freeze({
        runtimeInstanceId: capture.runtimeInstanceId,
        renderId: capture.renderId,
        nodeId: node.nodeId,
      });
    }
  }

  private findCapture(runtimeInstanceId: number, renderId: number): Capture | undefined {
    for (let scope = this.activeScope; scope; scope = scope.previous) {
      const capture = scope.capture;
      if (capture?.renderId === renderId && capture.runtimeInstanceId === runtimeInstanceId)
        return capture;
    }
  }

  private clearHoverCandidates(runtimeInstanceId?: number, keepPinned = false): boolean {
    let changed = false;
    for (const [key, candidate] of this.hoverCandidates) {
      if (keepPinned && candidate.pinned) continue;
      if (
        runtimeInstanceId === undefined ||
        candidate.reference.runtimeInstanceId === runtimeInstanceId
      ) {
        this.hoverCandidates.delete(key);
        this.hoverSources.delete(key);
        changed = true;
      }
    }
    if (changed) this.pickerDirty = true;
    return changed;
  }

  clearPickCandidates(): void {
    if (this.clearHoverCandidates()) this.publish();
  }

  recordBounds(reference: ComponentTreeNodeReference | undefined, value: unknown): void {
    if (!reference) return;
    try {
      const { runtimeInstanceId, renderId, nodeId } = reference;
      const bounds = sanitizeBounds(value);
      if (!bounds) return;

      const capture = this.findCapture(runtimeInstanceId, renderId);
      if (capture) {
        const node = capture.nodes[nodeId - 1];
        if (!capture.cancelled && node) node.bounds = bounds;
        return;
      }

      const view = this.views.get(runtimeInstanceId);
      if (view?.renderId !== renderId) return;
      const pending = this.pendingBounds.get(runtimeInstanceId);
      if (pending?.renderId === renderId) pending.nodes.set(nodeId, bounds);
      else
        this.pendingBounds.set(runtimeInstanceId, { renderId, nodes: new Map([[nodeId, bounds]]) });
    } catch {
      return;
    }
  }

  private materializeBounds(): void {
    if (this.pendingBounds.size === 0) return;
    let changed = false;
    for (const [runtimeInstanceId, pending] of this.pendingBounds) {
      const view = this.views.get(runtimeInstanceId);
      if (view?.renderId !== pending.renderId) continue;
      let viewChanged = false;
      const nodes = view.nodes.map((node) => {
        const bounds = pending.nodes.get(node.nodeId);
        if (!bounds || node.kind === "unobserved" || sameBounds(node.bounds, bounds)) return node;
        viewChanged = true;
        return Object.freeze({ ...node, bounds });
      });
      if (!viewChanged) continue;
      changed = true;
      this.views.set(runtimeInstanceId, Object.freeze({ ...view, nodes: Object.freeze(nodes) }));
    }
    this.pendingBounds.clear();
    if (!changed) return;
    this.currentSnapshot = Object.freeze({
      ...this.currentSnapshot,
      revision: this.currentSnapshot.revision + 1,
      views: Object.freeze([...this.views.values()]),
    });
  }

  isPicking(): boolean {
    return this.picking;
  }

  rootIdFor(runtimeInstanceId: number, renderId: number): number | undefined {
    const view = this.views.get(runtimeInstanceId);
    return view?.renderId === renderId ? view.rootId : undefined;
  }

  isRecording(): boolean {
    return this.recording;
  }

  resetScope(): void {
    this.activeScope = undefined;
  }

  capturing(): boolean {
    const capture = this.activeScope?.capture;
    return capture !== undefined && !capture.cancelled && !capture.overBudget;
  }

  setRecording(enabled: boolean): void {
    if (this.recording === enabled) return;
    this.recording = enabled;
    if (enabled) return;
    this.pendingBounds.clear();
    this.highlights.clear();
    this.clearHoverCandidates();
    this.publish();
  }

  setPicking(enabled: boolean): void {
    const changed = this.picking !== enabled;
    this.picking = enabled;
    const cleared = enabled ? false : this.clearHoverCandidates(undefined, true);
    if (changed || cleared) this.publish();
  }

  private indexFor(view: ComponentTreeView): ViewIndex {
    let index = this.nodeIndex.get(view);
    if (!index) {
      const parents = new Map<number, number>();
      for (const node of view.nodes)
        for (const childId of node.childIds) parents.set(childId, node.nodeId);
      const componentNames = new Map<number, string>();
      for (const callsite of view.jsxCallsites) {
        if (callsite.kind === "component" && callsite.name && !componentNames.has(callsite.nodeId))
          componentNames.set(callsite.nodeId, callsite.name);
      }
      if (!componentNames.has(view.rootId))
        componentNames.set(view.rootId, viewComponentName(view.roleId));
      index = {
        nodes: new Map(view.nodes.map((node) => [node.nodeId, node])),
        parents,
        componentNames,
      };
      this.nodeIndex.set(view, index);
    }
    return index;
  }

  boundsFor(reference: ComponentTreeNodeReference): NodeBounds | undefined {
    const pending = this.pendingBounds.get(reference.runtimeInstanceId);
    if (pending?.renderId === reference.renderId) {
      const bounds = pending.nodes.get(reference.nodeId);
      if (bounds) return bounds;
    }
    const view = this.views.get(reference.runtimeInstanceId);
    if (view?.renderId !== reference.renderId) return;
    const node = this.indexFor(view).nodes.get(reference.nodeId);
    return node && node.kind !== "unobserved" ? node.bounds : undefined;
  }

  private namedPickableNode(view: ComponentTreeView, index: ViewIndex, nodeId: number): boolean {
    const node = index.nodes.get(nodeId);
    if (!node || !index.componentNames.has(nodeId)) return false;
    if (node.kind === "unobserved" || node.pickable === false) return false;
    const bounds = this.boundsFor({
      runtimeInstanceId: view.runtimeInstanceId,
      renderId: view.renderId,
      nodeId,
    });
    return !(bounds && (bounds.width <= 0 || bounds.height <= 0));
  }

  pickTargetFor(reference: ComponentTreeNodeReference): ComponentTreeNodeReference | undefined {
    const { runtimeInstanceId, renderId, nodeId } = reference;
    const valid =
      isPositiveInteger(runtimeInstanceId) &&
      isPositiveInteger(renderId) &&
      isPositiveInteger(nodeId);
    const view = valid ? this.views.get(runtimeInstanceId) : undefined;
    if (!view || view.renderId !== renderId) return;
    const index = this.indexFor(view);
    const visited = new Set<number>();
    for (let current: number | undefined = nodeId; current !== undefined;) {
      if (visited.has(current) || !index.nodes.has(current)) return;
      visited.add(current);
      if (this.namedPickableNode(view, index, current))
        return Object.freeze({ runtimeInstanceId, renderId, nodeId: current });
      current = index.parents.get(current);
    }
    return;
  }

  pickLabel(reference: ComponentTreeNodeReference): string | undefined {
    const target = this.pickTargetFor(reference);
    if (!target) return;
    const view = this.views.get(target.runtimeInstanceId);
    return view ? this.indexFor(view).componentNames.get(target.nodeId) : undefined;
  }

  private updateHoverCandidate(reference: ComponentTreeNodeReference, hovered: boolean): boolean {
    const key = hoverKey(reference);
    if (!hovered) {
      if (this.hoverCandidates.get(key)?.pinned) return false;
      return this.hoverCandidates.delete(key);
    }
    if (this.hoverCandidates.has(key)) return false;
    if (this.hoverCandidates.size >= maxPickerCandidates) {
      const oldestUnpinned = [...this.hoverCandidates].find(([, candidate]) => !candidate.pinned);
      if (oldestUnpinned) this.hoverCandidates.delete(oldestUnpinned[0]);
      this.droppedPickerCandidates++;
      if (!oldestUnpinned) return true;
    }
    this.hoverCandidates.set(
      key,
      Object.freeze({
        reference: Object.freeze({
          runtimeInstanceId: reference.runtimeInstanceId,
          renderId: reference.renderId,
          nodeId: reference.nodeId,
        }),
        pinned: false,
      }),
    );
    return true;
  }

  recordHover(reference: ComponentTreeNodeReference | undefined, hovered: boolean): void {
    if (!this.picking || !reference) return;
    try {
      const target = this.pickTargetFor(reference);
      if (!target) return;
      const key = hoverKey(target);
      const source = hoverKey(reference);
      const sources = this.hoverSources.get(key) ?? new Set<string>();
      if (hovered) sources.add(source);
      else sources.delete(source);
      if (sources.size > 0) this.hoverSources.set(key, sources);
      else this.hoverSources.delete(key);
      if (this.updateHoverCandidate(target, sources.size > 0)) this.pickerDirty = true;
    } catch {
      return;
    }
  }

  pinHover(reference: ComponentTreeNodeReference | undefined): void {
    if (!this.picking || !reference) return;
    try {
      const current = this.pickTargetFor(reference);
      if (!current) return;
      const key = hoverKey(current);
      const candidate = this.hoverCandidates.get(key);
      if (candidate?.pinned) return;
      this.hoverCandidates.set(
        key,
        Object.freeze({ reference: Object.freeze(current), pinned: true }),
      );
      this.publish();
      this.clearHoverCandidates(undefined, true);
      this.pickerDirty = true;
    } catch {
      return;
    }
  }

  setHighlight(runtimeInstanceId: number, bounds: HighlightBounds | undefined): void {
    if (
      bounds &&
      Number.isFinite(bounds.x) &&
      Number.isFinite(bounds.y) &&
      bounds.width > 0 &&
      bounds.height > 0
    )
      this.highlights.set(runtimeInstanceId, Object.freeze({ ...bounds }));
    else this.highlights.delete(runtimeInstanceId);
  }

  highlightFor(runtimeInstanceId: number): HighlightBounds | undefined {
    return this.highlights.get(runtimeInstanceId);
  }

  nativeSourceId(builder: unknown): string | undefined {
    const capture = this.activeScope?.capture;
    if (!capture || capture.cancelled || !isBuilder(builder)) return;
    return capture.builders.get(builder)?.native?.sourceId;
  }

  closeView(runtimeInstanceId: number): void {
    this.cancelCaptures(runtimeInstanceId);
    this.lastJsxProps.delete(runtimeInstanceId);
    this.pendingBounds.delete(runtimeInstanceId);
    this.highlights.delete(runtimeInstanceId);
    const removedView = this.views.delete(runtimeInstanceId);
    const removedCandidates = this.clearHoverCandidates(runtimeInstanceId);
    if (removedView || removedCandidates) this.publish();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  snapshot(): ComponentTreeSnapshot {
    this.materializeBounds();
    if (this.pickerDirty) {
      this.pickerDirty = false;
      this.currentSnapshot = Object.freeze({
        ...this.currentSnapshot,
        picker: Object.freeze({
          enabled: this.picking,
          candidates: Object.freeze([...this.hoverCandidates.values()]),
          droppedCandidates: this.droppedPickerCandidates,
        }),
      });
    }
    return this.currentSnapshot;
  }
}

function withProps(view: ComponentTreeView, propsOf?: () => unknown): ComponentTreeView {
  if (!propsOf) return view;
  return Object.freeze({ ...view, props: previewFields(propsOf(), noFieldsSkip) });
}

function dropInnerComponentMarker(callsites: { name?: string }[]): void {
  if (callsites.at(-1)?.name !== undefined) callsites.pop();
}

export function createComponentTreeCollector(options: CollectorOptions): ComponentTreeCollector {
  return new ComponentTreeCollector(options);
}
