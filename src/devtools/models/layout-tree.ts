import { APP_PREFIX } from "@/settings/definitions/app";
import { DEVTOOLS__COMPONENT_ROW_ID_PREFIX } from "@/settings/definitions/ui-ids/devtools-ids";
import { type LayoutConfigNode, parseLayoutConfig } from "@/settings/layouts/layout-schema";
import type { AotTree } from "@/devtools/models/aot-tree";
import type { DevtoolsRow } from "@/devtools/models/devtools-view.types";
import type { ComponentTreeView } from "@/devtools/services/component-tree";
import { previewValue } from "@/devtools/models/value-preview";

export type LayoutMount = Readonly<{ role: string; props: Readonly<Record<string, string>> }>;

export type LayoutNodeState =
  | "hidden"
  | "inactive"
  | "collapsed"
  | "missing-in-live"
  | "only-in-live";

export type LayoutTreeNode = Readonly<{
  id: string;
  kind: string;
  mounts: readonly LayoutMount[];
  nativeTerminal: boolean;
  state: readonly LayoutNodeState[];
  note?: string;
  children: readonly LayoutTreeNode[];
}>;

const OUTSIDE_LAYOUT_ID = "outside-layout";
const TERMINAL_CONTENT_KEYS = ["terminal", "tab", "context", "agent"] as const;

const MISSING_AOT_TREE: LayoutTreeNode = Object.freeze({
  id: "aot-tree-missing",
  kind: "error",
  mounts: [],
  nativeTerminal: false,
  state: [],
  children: [],
});

export function roleLabel(roleId: string): string {
  const prefix = `${APP_PREFIX}-`;
  return roleId.startsWith(prefix) ? roleId.slice(prefix.length) : roleId;
}

export function componentLabel(id: string): string {
  return id
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function mountOf(value: object): LayoutMount | undefined {
  const props: unknown = Reflect.get(value, "props");
  if (typeof props !== "object" || props === null) return;
  const role: unknown = Reflect.get(props, "role");
  if (typeof role !== "string") return;
  const rest = Object.entries(props)
    .filter(([key]) => key !== "role")
    .map(([key, item]) => [key, previewValue(item)]);
  return { role, props: Object.fromEntries(rest) };
}

function contentMounts(value: unknown, found: LayoutMount[] = []): LayoutMount[] {
  if (typeof value !== "object" || value === null) return found;
  const mount = Array.isArray(value) ? undefined : mountOf(value);
  if (mount) found.push(mount);
  else for (const child of Object.values(value)) contentMounts(child, found);
  return found;
}

function isNativeTerminal(content: unknown): boolean {
  if (typeof content !== "object" || content === null) return false;
  return TERMINAL_CONTENT_KEYS.some((key) => typeof Reflect.get(content, key) === "string");
}

function isCollapsed(node: LayoutConfigNode): boolean {
  const size: unknown = node.size;
  return typeof size === "object" && size !== null && Reflect.get(size, "px") === 0;
}

function nodeId(node: LayoutConfigNode): string {
  return node.id ?? node.type;
}

type LiveEntry = Readonly<{ node: LayoutConfigNode; parent: LayoutConfigNode | undefined }>;

type LiveIndex = ReadonlyMap<string, LiveEntry>;

function stateFlags(
  node: LayoutConfigNode,
  parent: LayoutConfigNode | undefined,
): LayoutNodeState[] {
  const states: LayoutNodeState[] = [];
  if (node.hidden === true) states.push("hidden");
  if (isCollapsed(node)) states.push("collapsed");
  if (
    parent !== undefined &&
    parent.type === "stack" &&
    typeof parent.active === "string" &&
    parent.active !== node.id
  )
    states.push("inactive");
  return states;
}

function statesOf(
  node: LayoutConfigNode,
  parent: LayoutConfigNode | undefined,
  live: LiveIndex | undefined,
): LayoutNodeState[] {
  if (live === undefined) return stateFlags(node, parent);
  const entry = live.get(nodeId(node));
  if (entry === undefined) return ["missing-in-live"];
  return stateFlags(entry.node, entry.parent);
}

function liveIndex(
  node: LayoutConfigNode,
  parent: LayoutConfigNode | undefined,
  index = new Map<string, LiveEntry>(),
): LiveIndex {
  index.set(nodeId(node), { node, parent });
  for (const child of node.children ?? []) liveIndex(child, node, index);
  for (const child of node.floating ?? []) liveIndex(child, undefined, index);
  return index;
}

function layoutIds(node: LayoutConfigNode, ids = new Set<string>()): Set<string> {
  ids.add(nodeId(node));
  for (const child of [...(node.children ?? []), ...(node.floating ?? [])]) layoutIds(child, ids);
  return ids;
}

function treeNode(
  node: LayoutConfigNode,
  parent: LayoutConfigNode | undefined,
  live: LiveIndex | undefined,
  note?: string,
): LayoutTreeNode {
  return {
    id: nodeId(node),
    kind: node.type,
    mounts: contentMounts(node.content),
    nativeTerminal: isNativeTerminal(node.content),
    state: statesOf(node, parent, live),
    ...(note === undefined ? {} : { note }),
    children: [
      ...(node.children ?? []).map((child) => treeNode(child, node, live)),
      ...(node.floating ?? []).map((child) => treeNode(child, undefined, live)),
    ],
  };
}

function liveNode(node: LayoutConfigNode): LayoutTreeNode {
  return {
    id: nodeId(node),
    kind: node.type,
    mounts: contentMounts(node.content),
    nativeTerminal: isNativeTerminal(node.content),
    state: ["only-in-live"],
    children: [...(node.children ?? []).map(liveNode), ...(node.floating ?? []).map(liveNode)],
  };
}

function liveOnlyRoots(
  node: LayoutConfigNode,
  parentId: string | undefined,
  aotIds: ReadonlySet<string>,
  found: { node: LayoutConfigNode; parentId: string | undefined }[],
): void {
  const id = nodeId(node);
  if (!aotIds.has(id)) {
    found.push({ node, parentId });
    return;
  }
  for (const child of [...(node.children ?? []), ...(node.floating ?? [])])
    liveOnlyRoots(child, id, aotIds, found);
}

function appendChild(tree: LayoutTreeNode, child: LayoutTreeNode): LayoutTreeNode {
  return { ...tree, children: [...tree.children, child] };
}

function insertLiveNode(
  tree: LayoutTreeNode,
  parentId: string | undefined,
  child: LayoutTreeNode,
): LayoutTreeNode {
  if (parentId === undefined) return appendChild(tree, child);
  let inserted = false;
  const visit = (node: LayoutTreeNode): LayoutTreeNode => {
    if (node.id === parentId) {
      inserted = true;
      return appendChild(node, child);
    }
    return { ...node, children: node.children.map(visit) };
  };
  const next = visit(tree);
  return inserted ? next : appendChild(tree, child);
}

function parseLive(live: unknown): LayoutConfigNode | undefined {
  if (live === undefined || live === null) return undefined;
  try {
    return parseLayoutConfig(live);
  } catch {
    return undefined;
  }
}

export function aotLayoutTree(aot: AotTree | undefined, live: unknown): LayoutTreeNode {
  if (aot === undefined) return MISSING_AOT_TREE;
  const liveRoot = parseLive(live);
  const index = liveRoot === undefined ? undefined : liveIndex(liveRoot, undefined);
  let tree = treeNode(aot.layout, undefined, index, `aot build ${aot.buildId}`);
  if (liveRoot !== undefined) {
    const aotIds = layoutIds(aot.layout);
    const extra: { node: LayoutConfigNode; parentId: string | undefined }[] = [];
    liveOnlyRoots(liveRoot, undefined, aotIds, extra);
    for (const { node, parentId } of extra) tree = insertLiveNode(tree, parentId, liveNode(node));
  }
  return tree;
}

type ViewRows = (view: ComponentTreeView) => readonly DevtoolsRow[];

const NO_SELECTION = Object.freeze({
  kind: "jsx",
  runtimeInstanceId: 0,
  renderId: 0,
  instanceId: 0,
  nodeId: 0,
} as const);

function rowViewIds(contents: readonly DevtoolsRow[]): number[] {
  return [
    ...new Set(
      contents
        .filter((row) => row.selection.kind === "jsx" && row.selection.runtimeInstanceId > 0)
        .map((row) => row.selection.runtimeInstanceId),
    ),
  ];
}

const STATE_LABELS: Readonly<Record<LayoutNodeState, string>> = {
  hidden: "hidden",
  inactive: "inactive tab",
  collapsed: "collapsed",
  "missing-in-live": "not in the live layout",
  "only-in-live": "only in the live layout",
};

function nodeDescription(node: LayoutTreeNode): string {
  const parts = [`layout region · ${node.id} · ${node.kind}`];
  for (const state of node.state) parts.push(STATE_LABELS[state]);
  if (node.nativeTerminal) parts.push("native terminal");
  return parts.join(" · ");
}

function containerRow(
  node: LayoutTreeNode,
  depth: number,
  contents: readonly DevtoolsRow[] = [],
  path = node.id,
): DevtoolsRow {
  return {
    id: `${DEVTOOLS__COMPONENT_ROW_ID_PREFIX}layout-${path}`,
    selection: {
      kind: "layout",
      layoutId: node.id,
      layoutKey: path,
      runtimeInstanceId: 0,
      renderId: 0,
      nodeId: 0,
    },
    group: "",
    label: componentLabel(node.id),
    description: nodeDescription(node),
    depth,
    coverage: "layout",
    nodeId: 0,
    viewIds: rowViewIds(contents),
  };
}

function pendingViewRow(
  node: LayoutTreeNode,
  mount: LayoutMount,
  depth: number,
  index: number,
  path = node.id,
) {
  return {
    ...containerRow(node, depth, [], path),
    selection: NO_SELECTION,
    toggleOnly: true,
    highlightNote: "waiting to render",
    id: `${DEVTOOLS__COMPONENT_ROW_ID_PREFIX}layout-${path}-${index}`,
    label: componentLabel(roleLabel(mount.role)),
    description: `${mount.role} · waiting to render`,
    coverage: "pending",
  };
}

function skeletonRows(node: LayoutTreeNode, depth: number, path = node.id): DevtoolsRow[] {
  const childDepth = depth + 1;
  const mounts = node.mounts.map((mount, index) =>
    pendingViewRow(node, mount, childDepth, index, path),
  );
  const children = node.children.flatMap((child, index) =>
    skeletonRows(child, childDepth, `${path}/${index}-${child.id}`),
  );
  return [containerRow(node, depth, [...mounts, ...children], path), ...mounts, ...children];
}

export function layoutSkeletonRows(tree: LayoutTreeNode): DevtoolsRow[] {
  return skeletonRows(tree, 0);
}

function viewRows(
  view: ComponentTreeView,
  depth: number,
  componentRows: ViewRows,
  callsites: Readonly<Record<string, string>>,
) {
  const builder = view.nodes.find((node) => node.nodeId === view.rootId);
  const root: DevtoolsRow = {
    id: `${DEVTOOLS__COMPONENT_ROW_ID_PREFIX}${view.runtimeInstanceId}-${view.renderId}-0`,
    selection: {
      kind: "jsx",
      runtimeInstanceId: view.runtimeInstanceId,
      renderId: view.renderId,
      instanceId: 0,
      nodeId: view.rootId,
      ...(builder && builder.kind !== "unobserved"
        ? {
            builderSourceId: builder.sourceId,
            ...(builder.semanticId ? { semanticId: builder.semanticId } : {}),
          }
        : {}),
    },
    group: "",
    label: componentLabel(roleLabel(view.roleId)),
    description: `${view.roleId} · View ${view.runtimeInstanceId}`,
    depth,
    coverage: "view",
    nodeId: view.rootId,
  };
  const inner = componentRows(view).map((row) => ({
    ...row,
    group: "",
    depth: row.depth + depth + 1,
    ...(row.sourceId !== undefined && !Object.hasOwn(callsites, row.sourceId)
      ? { description: `${row.description} · not in AOT` }
      : {}),
  }));
  return [root, ...inner];
}

type Placement = Readonly<{
  byRole: Map<string, ComponentTreeView[]>;
  shared: ReadonlySet<string>;
  componentRows: ViewRows;
  callsites: Readonly<Record<string, string>>;
}>;

function isOverlayView(view: ComponentTreeView): boolean {
  return view.props?.overlay !== undefined;
}

function matchesMount(view: ComponentTreeView, mount: LayoutMount): boolean {
  const own = Object.entries(view.props ?? {}).filter(([key]) => key !== "role");
  const wanted = Object.entries(mount.props);
  return (
    own.length === wanted.length && wanted.every(([key, value]) => view.props?.[key] === value)
  );
}

function takeViews(mount: LayoutMount, placement: Placement): ComponentTreeView[] {
  const queue = placement.byRole.get(mount.role) ?? [];
  if (!placement.shared.has(mount.role)) return queue.splice(0);
  const index = queue.findIndex((view) => matchesMount(view, mount));
  return index < 0 ? [] : queue.splice(index, 1);
}

function mountRows(
  node: LayoutTreeNode,
  depth: number,
  placement: Placement,
  path: string,
): DevtoolsRow[] {
  return node.mounts.flatMap((mount, index) => {
    const views = takeViews(mount, placement);
    if (views.length === 0) return [pendingViewRow(node, mount, depth, index, path)];
    return views.flatMap((view) =>
      viewRows(view, depth, placement.componentRows, placement.callsites),
    );
  });
}

function placedRows(
  node: LayoutTreeNode,
  depth: number,
  placement: Placement,
  path = node.id,
): DevtoolsRow[] {
  const childDepth = depth + 1;
  const own = mountRows(node, childDepth, placement, path);
  const children = node.children.flatMap((child, index) =>
    placedRows(child, childDepth, placement, `${path}/${index}-${child.id}`),
  );
  return [containerRow(node, depth, [...own, ...children], path), ...own, ...children];
}

function roleCounts(node: LayoutTreeNode, counts = new Map<string, number>()) {
  for (const { role } of node.mounts) counts.set(role, (counts.get(role) ?? 0) + 1);
  for (const child of node.children) roleCounts(child, counts);
  return counts;
}

function outsideLayoutRows(
  views: readonly ComponentTreeView[],
  componentRows: ViewRows,
  callsites: Readonly<Record<string, string>>,
): DevtoolsRow[] {
  if (views.length === 0) return [];
  const contents = views.flatMap((view) => viewRows(view, 1, componentRows, callsites));
  return [
    {
      id: `${DEVTOOLS__COMPONENT_ROW_ID_PREFIX}layout-${OUTSIDE_LAYOUT_ID}`,
      selection: {
        kind: "layout",
        layoutId: OUTSIDE_LAYOUT_ID,
        layoutKey: OUTSIDE_LAYOUT_ID,
        runtimeInstanceId: 0,
        renderId: 0,
        nodeId: 0,
      },
      group: "",
      label: componentLabel(OUTSIDE_LAYOUT_ID),
      description: "layout region · views not placed in the layout",
      depth: 0,
      coverage: "layout",
      nodeId: 0,
      viewIds: rowViewIds(contents),
    },
    ...contents,
  ];
}

export function layoutComponentRows(
  views: readonly ComponentTreeView[],
  componentRows: ViewRows,
  tree: LayoutTreeNode,
  callsites: Readonly<Record<string, string>>,
): DevtoolsRow[] {
  const byRole = new Map<string, ComponentTreeView[]>();
  for (const view of views)
    if (!isOverlayView(view)) byRole.set(view.roleId, [...(byRole.get(view.roleId) ?? []), view]);
  const counts = roleCounts(tree);
  const shared = new Set([...counts].filter(([, count]) => count > 1).map(([role]) => role));
  const placed = placedRows(tree, 0, { byRole, shared, componentRows, callsites });
  const remaining = new Set([...byRole.values()].flat());
  const unplaced = views.filter(
    (view) => isOverlayView(view) || !counts.has(view.roleId) || remaining.has(view),
  );
  return [...placed, ...outsideLayoutRows(unplaced, componentRows, callsites)];
}
