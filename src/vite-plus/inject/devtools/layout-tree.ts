import { MAIN_LAYOUT } from "@/app";
import { APP_PREFIX } from "@/config/definitions/app";
import {
  BOTTOM_BAR__FILL,
  BOTTOM_BAR__LEFT_REGION,
  BOTTOM_BAR__RIGHT_REGION,
} from "@/config/layouts/bottom-bar-regions";
import { type LayoutConfigNode, parseLayoutConfig } from "@/config/layouts/layout-schema";
import { previewValue } from "@/vite-plus/inject/observability/value-preview";
import { DEVTOOLS__COMPONENT_ROW_ID_PREFIX } from "@/config/definitions/ui-ids/devtools-ids";
import type { ComponentTreeView } from "@/vite-plus/inject/observability/component-tree";
import type { DevtoolsRow } from "@/vite-plus/inject/devtools/devtools-view";
import {
  displayName,
  isOverlayView,
  partName,
  showsParts,
} from "@/vite-plus/inject/devtools/view-names";

export type LayoutMount = Readonly<{ role: string; props: Readonly<Record<string, string>> }>;

export type LayoutTreeNode = Readonly<{
  name: string;
  description: string;
  mounts: readonly LayoutMount[];
  nativeTerminal: boolean;
  hidden: boolean;
  children: readonly LayoutTreeNode[];
}>;

const BOTTOM_BAR_ID = "bottom-bar";
const APP_NAME_NODE = "App";
const FOOTER_NODE = "Footer";
const OVERLAYS_NODE = "Overlays";
const TERMINAL_CONTENT_KEYS = ["terminal", "tab", "context", "agent"] as const;

export function pascalName(id: string): string {
  return id
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`)
    .join("");
}

export function viewName(roleId: string): string {
  const prefix = `${APP_PREFIX}-`;
  return pascalName(roleId.startsWith(prefix) ? roleId.slice(prefix.length) : roleId);
}

function viewLabel(roleId: string, props?: Readonly<Record<string, string>>): string {
  return displayName(roleId, props) ?? viewName(roleId);
}

function nodeName(id: string): string {
  if (id === "root") return APP_NAME_NODE;
  if (id === BOTTOM_BAR_ID) return FOOTER_NODE;
  return pascalName(id);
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

function region(name: string, ids: ReadonlySet<string>, children: LayoutTreeNode[]) {
  const members = children.filter((child) => ids.has(child.description));
  if (members.length === 0) return [];
  return [
    {
      name,
      description: name,
      mounts: [],
      nativeTerminal: false,
      hidden: false,
      children: members,
    },
  ];
}

const BOTTOM_REGION_SLOTS = new Map([
  ["LeftRegion", [...BOTTOM_BAR__LEFT_REGION.map((slot) => slot.id), BOTTOM_BAR__FILL.id]],
  ["RightRegion", BOTTOM_BAR__RIGHT_REGION.map((slot) => slot.id)],
]);

export function layoutRegionMembers(layoutId: string): readonly string[] | undefined {
  return BOTTOM_REGION_SLOTS.get(layoutId);
}

function bottomRegions(children: LayoutTreeNode[]): LayoutTreeNode[] {
  const left = new Set(layoutRegionMembers("LeftRegion"));
  const right = new Set(layoutRegionMembers("RightRegion"));
  const middle = children.filter(
    (child) => !left.has(child.description) && !right.has(child.description),
  );
  return [
    ...region("LeftRegion", left, children),
    ...middle,
    ...region("RightRegion", right, children),
  ];
}

function collapsedSize(node: LayoutConfigNode): boolean {
  const size: unknown = node.size;
  return typeof size === "object" && size !== null && Reflect.get(size, "px") === 0;
}

function isNativeTerminal(content: unknown): boolean {
  if (typeof content !== "object" || content === null) return false;
  return TERMINAL_CONTENT_KEYS.some((key) => typeof Reflect.get(content, key) === "string");
}

export function layoutTree(node: LayoutConfigNode, hidden = false): LayoutTreeNode {
  const id = node.id ?? node.type;
  const active = node.type === "stack" && typeof node.active === "string" ? node.active : undefined;
  const children = [
    ...(node.children ?? []).map((child) =>
      layoutTree(child, hidden || (active !== undefined && child.id !== active)),
    ),
    ...(node.floating ?? []).map((child) => layoutTree(child, hidden)),
  ];
  return {
    name: nodeName(id),
    description: id,
    mounts: contentMounts(node.content),
    nativeTerminal: isNativeTerminal(node.content),
    hidden: hidden || node.hidden === true || collapsedSize(node),
    children: id === BOTTOM_BAR_ID ? bottomRegions(children) : children,
  };
}

const APP_LAYOUT = layoutTree(MAIN_LAYOUT);

export function currentLayoutTree(live: unknown): LayoutTreeNode {
  try {
    return live === undefined || live === null ? APP_LAYOUT : layoutTree(parseLayoutConfig(live));
  } catch {
    return APP_LAYOUT;
  }
}

type ViewRows = (view: ComponentTreeView) => readonly DevtoolsRow[];

const NO_SELECTION = Object.freeze({
  kind: "jsx",
  runtimeInstanceId: 0,
  renderId: 0,
  instanceId: 0,
  nodeId: 0,
} as const);

function containerRow(
  node: LayoutTreeNode,
  depth: number,
  contents: readonly DevtoolsRow[] = [],
): DevtoolsRow {
  const viewIds = [
    ...new Set(
      contents
        .filter((row) => row.selection.kind === "jsx" && row.selection.runtimeInstanceId > 0)
        .map((row) => row.selection.runtimeInstanceId),
    ),
  ];
  return {
    id: `${DEVTOOLS__COMPONENT_ROW_ID_PREFIX}layout-${node.description}`,
    selection: {
      kind: "layout",
      layoutId: node.description,
      runtimeInstanceId: 0,
      renderId: 0,
      nodeId: 0,
    },
    group: "",
    label: node.name,
    description: `layout ${node.description}`,
    depth,
    coverage: "layout",
    nodeId: 0,
    viewIds,
    revealsNativeTerminal: node.nativeTerminal || contents.some((row) => row.revealsNativeTerminal),
  };
}

function pendingViewRow(node: LayoutTreeNode, mount: LayoutMount, depth: number, index: number) {
  return {
    ...containerRow(node, depth),
    selection: NO_SELECTION,
    toggleOnly: true,
    id: `${DEVTOOLS__COMPONENT_ROW_ID_PREFIX}layout-${node.description}-${index}`,
    label: viewLabel(mount.role, mount.props),
    description: `${mount.role} · collecting`,
    coverage: "pending",
  };
}

function skeletonRows(node: LayoutTreeNode, depth: number): DevtoolsRow[] {
  if (node.hidden) return [];
  const [onlyMount] = node.mounts;
  if (!node.nativeTerminal && onlyMount && node.mounts.length === 1 && node.children.length === 0)
    return [pendingViewRow(node, onlyMount, depth, 0)];
  const childDepth = depth + 1;
  const mounts = node.mounts.map((mount, index) => pendingViewRow(node, mount, childDepth, index));
  const children = node.children.flatMap((child) => skeletonRows(child, childDepth));
  if (!node.nativeTerminal && mounts.length === 0 && children.length === 0) return [];
  return [containerRow(node, depth, children), ...mounts, ...children];
}

export function layoutSkeletonRows(layout: LayoutTreeNode = APP_LAYOUT): DevtoolsRow[] {
  return skeletonRows(layout, 0);
}

function viewRows(view: ComponentTreeView, depth: number, componentRows: ViewRows) {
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
    label: viewLabel(view.roleId, view.props),
    description: `${view.roleId} · View ${view.runtimeInstanceId}`,
    depth,
    coverage: "view",
    nodeId: view.rootId,
  };
  const inner = componentRows(view).map((row) => ({
    ...row,
    group: "",
    depth: row.depth + depth + 1,
  }));
  return [root, ...inner];
}

type Placement = Readonly<{
  byRole: Map<string, ComponentTreeView[]>;
  shared: ReadonlySet<string>;
  componentRows: ViewRows;
}>;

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

function partRows(view: ComponentTreeView, depth: number, componentRows: ViewRows) {
  const rows = componentRows(view);
  const names = rows.map((row) => partName(view.roleId, row));
  const partIndexes = names.flatMap((name, index) => (name === undefined ? [] : [index]));
  const lastPart = partIndexes.at(-1);
  if (lastPart === undefined) return viewRows(view, depth, componentRows);
  const partDepth = Math.min(...partIndexes.map((index) => rows[index]?.depth ?? 0));
  return rows.flatMap((row, index) => {
    const wrapper = row.depth < partDepth && index < lastPart;
    if (wrapper) return [];
    return [
      {
        ...row,
        group: "",
        label: names[index] ?? row.label,
        depth: depth + Math.max(0, row.depth - partDepth),
      },
    ];
  });
}

function shownAsParts(node: LayoutTreeNode): boolean {
  const [onlyMount] = node.mounts;
  return node.mounts.length === 1 && onlyMount !== undefined && showsParts(onlyMount.role);
}

function placedRows(node: LayoutTreeNode, depth: number, placement: Placement): DevtoolsRow[] {
  if (node.hidden) return [];
  const views = node.mounts.flatMap((mount) => takeViews(mount, placement));
  if (shownAsParts(node) && node.children.length === 0)
    return views.flatMap((view) => partRows(view, depth, placement.componentRows));
  const childDepth = depth + 1;
  const children = node.children.flatMap((child) => placedRows(child, childDepth, placement));
  const [onlyView] = views;
  if (!node.nativeTerminal && onlyView && views.length === 1 && node.children.length === 0)
    return viewRows(onlyView, depth, placement.componentRows);
  const own = views.flatMap((view) => viewRows(view, childDepth, placement.componentRows));
  if (!node.nativeTerminal && own.length === 0 && children.length === 0) return [];
  return [containerRow(node, depth, [...own, ...children]), ...own, ...children];
}

function roleCounts(node: LayoutTreeNode, counts = new Map<string, number>()) {
  for (const { role } of node.mounts) counts.set(role, (counts.get(role) ?? 0) + 1);
  for (const child of node.children) roleCounts(child, counts);
  return counts;
}

export function layoutComponentRows(
  views: readonly ComponentTreeView[],
  componentRows: ViewRows,
  layout: LayoutTreeNode = APP_LAYOUT,
): DevtoolsRow[] {
  const byRole = new Map<string, ComponentTreeView[]>();
  const placeable = views.filter((view) => !isOverlayView(view.props));
  for (const view of placeable) byRole.set(view.roleId, [...(byRole.get(view.roleId) ?? []), view]);
  const counts = roleCounts(layout);
  const shared = new Set([...counts].filter(([, count]) => count > 1).map(([role]) => role));
  const placed = placedRows(layout, 0, { byRole, shared, componentRows });
  const unplaced = views.filter((view) => isOverlayView(view.props) || !counts.has(view.roleId));
  const overlays = unplaced.flatMap((view) => viewRows(view, 1, componentRows));
  return [
    ...placed,
    ...(overlays.length > 0
      ? [
          containerRow(
            {
              name: OVERLAYS_NODE,
              description: "overlays",
              mounts: [],
              nativeTerminal: false,
              hidden: false,
              children: [],
            },
            0,
            overlays,
          ),
          ...overlays,
        ]
      : []),
  ];
}
