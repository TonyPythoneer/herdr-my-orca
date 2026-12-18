import { expect, test, vi } from "vite-plus/test";
import type { LayoutConfigNode } from "@/settings/layouts/layout-schema";
import type {
  ComponentTreeNode,
  ComponentTreeSnapshot,
  ComponentTreeView,
} from "@/devtools/observability/component-tree";
import { createComponentTreeCollector } from "@/devtools/observability/component-tree";
import { getObservationRecording } from "@/devtools/observability/recorder";
import {
  ancestorKeys,
  createDevtoolsModel,
  DevtoolsRows,
  treeRowOpen,
} from "@/devtools/ui/devtools-model";
import { aotLayoutTree } from "@/devtools/ui/layout-tree";
import NativeDevtools from "@/devtools/ui/native-devtools";
import type { DevtoolsRow } from "@/devtools/ui/devtools-view.types";
import { aotFixture } from "@/test/support/aot-tree-fixture";

const SOURCE = "src/app/Scan.tsx#L1:C1";
const ROOT_BOUNDS = { x: 0, y: 0, width: 1200, height: 900 };

function boundsFor(index: number) {
  return { x: 10 + (index % 40) * 20, y: 10 + Math.floor(index / 40) * 20, width: 18, height: 18 };
}

function observed(
  nodeId: number,
  childIds: number[],
  extra: Partial<Extract<ComponentTreeNode, { kind: "div" }>> = {},
): ComponentTreeNode {
  return {
    nodeId,
    kind: "div",
    sourceId: SOURCE,
    childIds,
    coverage: "observed",
    bounds: boundsFor(nodeId),
    ...extra,
  } as ComponentTreeNode;
}

function chainView(): ComponentTreeView {
  const depth = 130;
  const nodes: ComponentTreeNode[] = [];
  for (let nodeId = 1; nodeId <= depth; nodeId++) {
    nodes.push(
      observed(nodeId, nodeId < depth ? [nodeId + 1] : [], {
        semanticId: `chain-${nodeId}`,
        ...(nodeId === 1 ? { bounds: ROOT_BOUNDS } : {}),
      }),
    );
  }
  nodes.push(observed(131, [], { bounds: undefined }));
  nodes.push(observed(132, [], { bounds: { x: 30, y: 30, width: 0, height: 12 } }));
  nodes.push({ nodeId: 133, kind: "unobserved", childIds: [], coverage: "unobserved" });
  nodes.push(observed(134, [135]));
  nodes.push(observed(135, []));
  nodes.push(observed(136, []));
  nodes.push({ ...observed(137, []), pickable: false } as ComponentTreeNode);
  const root = nodes[0] as Extract<ComponentTreeNode, { kind: "div" }>;
  const deep = nodes[129] as Extract<ComponentTreeNode, { kind: "div" }>;
  nodes[129] = { ...deep, childIds: [136] };
  nodes[0] = { ...root, childIds: [2, 131, 132, 133, 137] };
  return {
    roleId: "orca-header",
    runtimeInstanceId: 11,
    renderId: 3,
    rootId: 1,
    nodes,
    jsxCallsites: [
      { instanceId: 1, nodeId: 1, kind: "component", sourceId: SOURCE, name: "Header" },
      { instanceId: 2, nodeId: 65, kind: "component", sourceId: SOURCE, name: "Middle" },
      { instanceId: 3, nodeId: 65, kind: "div", sourceId: SOURCE },
      { instanceId: 4, nodeId: 130, kind: "component", sourceId: SOURCE, name: "Deep/Leaf" },
      { instanceId: 5, nodeId: 131, kind: "component", sourceId: SOURCE, name: "NoBounds" },
      { instanceId: 6, nodeId: 132, kind: "component", sourceId: SOURCE, name: "ZeroBounds" },
      { instanceId: 7, nodeId: 133, kind: "component", sourceId: SOURCE, name: "Unobserved" },
      { instanceId: 8, nodeId: 999, kind: "component", sourceId: SOURCE, name: "MissingNode" },
      { instanceId: 9, nodeId: 134, kind: "component", sourceId: SOURCE, name: "Detached" },
      { instanceId: 10, nodeId: 136, kind: "component", sourceId: SOURCE, name: "SlashChild" },
      { instanceId: 11, nodeId: 137, kind: "component", sourceId: SOURCE, name: "NoHandler" },
    ],
    droppedNodes: 0,
    droppedAttachments: 0,
    droppedJsxCallsites: 0,
  } as ComponentTreeView;
}

function wideView(roleId: string, runtimeInstanceId: number, count: number): ComponentTreeView {
  const nodes: ComponentTreeNode[] = [observed(1, [], { bounds: ROOT_BOUNDS })];
  const childIds: number[] = [];
  for (let nodeId = 2; nodeId <= count + 1; nodeId++) {
    childIds.push(nodeId);
    nodes.push(observed(nodeId, [], { semanticId: `${roleId}-${nodeId}` }));
  }
  nodes[0] = observed(1, childIds, { bounds: ROOT_BOUNDS });
  return {
    roleId,
    runtimeInstanceId,
    renderId: 1,
    rootId: 1,
    nodes,
    jsxCallsites: childIds.map((nodeId, index) => ({
      instanceId: index + 1,
      nodeId,
      kind: "component" as const,
      sourceId: SOURCE,
      name: `Wide${nodeId}`,
    })),
    droppedNodes: 0,
    droppedAttachments: 0,
    droppedJsxCallsites: 0,
  } as ComponentTreeView;
}

const mod = (role: string, props: Record<string, unknown> = {}) => ({
  mod: "orca",
  props: { ...props, role },
});

const layout: LayoutConfigNode = {
  id: "root",
  type: "column",
  children: [
    { id: "header-slot", type: "block", content: mod("orca-header") },
    { id: "shared-a", type: "block", content: mod("orca-shared", { pane: "a" }) },
    { id: "shared-b", type: "block", content: mod("orca-shared", { pane: "b" }) },
    { id: "pending-slot", type: "block", content: mod("orca-pending") },
    { id: "dup", type: "block" },
    { id: "dup", type: "block" },
  ],
};

function scanSnapshot(): ComponentTreeSnapshot {
  const sharedA = { ...wideView("orca-shared", 21, 120), props: { pane: '"a"' } };
  const sharedUnmatched = { ...wideView("orca-shared", 22, 5), props: { pane: '"z"' } };
  const overlay = { ...wideView("orca-overlay", 23, 3), props: { overlay: '"o1"' } };
  const outside = wideView("orca-outside", 24, 3);
  return {
    revision: 1,
    droppedViews: 0,
    picker: { enabled: false, candidates: [], droppedCandidates: 0 },
    views: [chainView(), sharedA, sharedUnmatched, overlay, outside],
  } as ComponentTreeSnapshot;
}

function rowsOf(snapshot: ComponentTreeSnapshot) {
  const aot = aotFixture(layout, { [SOURCE]: "Scan" });
  const tree = new DevtoolsRows(snapshot, aotLayoutTree(aot, layout), aot.callsites);
  return { aot, components: tree.componentRows(false), builders: tree.builderRows() };
}

function modelFor(
  snapshot: ComponentTreeSnapshot,
  mode: "components" | "builders",
  row: DevtoolsRow,
  expanded: ReadonlySet<string>,
) {
  return createDevtoolsModel({
    snapshot,
    recording: getObservationRecording(),
    mode,
    query: "",
    selection: row.selection,
    pickedRowId: row.id,
    pickedPulse: true,
    expanded,
    aot: aotFixture(layout, { [SOURCE]: "Scan" }),
    layout,
  });
}

function expandedFor(row: DevtoolsRow, rows: readonly DevtoolsRow[]): Set<string> {
  const flipped = new Set<string>();
  const ancestors = ancestorKeys(row.treeKey);
  for (const ancestor of rows) {
    if (ancestor === row) break;
    const key = ancestor.treeKey;
    if (key && ancestors.has(key) && !treeRowOpen(ancestor, flipped)) flipped.add(key);
  }
  return flipped;
}

type Failure = { element: string; reason: string };

function scanRows(
  snapshot: ComponentTreeSnapshot,
  mode: "components" | "builders",
  rows: readonly DevtoolsRow[],
): { total: number; layoutRegions: number; failures: Failure[]; intrinsic: Failure[] } {
  const failures: Failure[] = [];
  const intrinsic: Failure[] = [];
  let layoutRegions = 0;
  const seenIds = new Set<string>();
  for (const row of rows) {
    const element = `${mode}:${row.id}:${row.label}`;
    if (seenIds.has(row.id)) failures.push({ element, reason: "duplicate row id" });
    seenIds.add(row.id);
    if (!row.label.trim()) failures.push({ element, reason: "empty label" });
    if (`${row.description} ${row.highlightNote ?? ""}`.includes("layout outline only"))
      failures.push({ element, reason: "jargon label" });
    if ((row.highlightNote ?? "").includes("not pickable"))
      failures.push({ element, reason: "jargon note" });
    const expanded = expandedFor(row, rows);
    const model = modelFor(snapshot, mode, row, expanded);
    if (row.toggleOnly || row.coverage === "pending") {
      if (!row.highlightNote) failures.push({ element, reason: "pending not marked" });
      intrinsic.push({ element, reason: row.highlightNote ?? "pending/not rendered" });
      continue;
    }
    if (model.selectedRow?.id !== row.id)
      failures.push({
        element,
        reason: `selectedRow=${model.selectedRow?.id ?? "none"} expected ${row.id}`,
      });
    if (model.pickedRowId !== row.id) failures.push({ element, reason: "pickedRowId mismatch" });
    const visibleIndex = model.rows.findIndex((candidate) => candidate.id === row.id);
    if (visibleIndex < 0) failures.push({ element, reason: "row not visible after expansion" });
    if (row.expandable && !(row.childCount !== undefined && row.childCount > 0))
      failures.push({ element, reason: "expandable row missing child count" });
    if (row.selection.kind === "layout") {
      layoutRegions += 1;
      if (row.highlightNote)
        failures.push({ element, reason: "layout region marked unhighlightable" });
      if (!row.description.startsWith("layout region"))
        failures.push({ element, reason: `layout description=${row.description}` });
      if (!model.details) failures.push({ element, reason: "layout details missing" });
      else {
        if (model.details.title !== row.label || model.details.nodeId !== row.nodeId)
          failures.push({ element, reason: "layout details mismatch" });
        if (model.details.linkedTitle !== "contains")
          failures.push({ element, reason: "layout contains title missing" });
        if (model.details.linkedRows.length !== (row.childCount ?? 0))
          failures.push({ element, reason: "layout children mismatch" });
        if (!model.details.props?.includes("outline = shown in the app window"))
          failures.push({ element, reason: "layout outline note missing" });
      }
      continue;
    }
    const view = snapshot.views.find(
      (candidate) =>
        candidate.runtimeInstanceId === row.selection.runtimeInstanceId &&
        candidate.renderId === row.selection.renderId,
    );
    const node = view?.nodes.find((candidate) => candidate.nodeId === row.nodeId);
    if (!view || !node) {
      if (!row.highlightNote) failures.push({ element, reason: "missing node not marked" });
      intrinsic.push({ element, reason: row.highlightNote ?? "missing node" });
    } else if (node.kind === "unobserved" || node.pickable === false) {
      if (!row.highlightNote) failures.push({ element, reason: "non-pickable not marked" });
      intrinsic.push({ element, reason: row.highlightNote ?? "non-pickable" });
    } else if (!node.bounds) {
      if (row.highlightNote) failures.push({ element, reason: "bounds-on-hover marked" });
      intrinsic.push({ element, reason: "bounds recorded on hover" });
    } else if (node.bounds.width <= 0 || node.bounds.height <= 0) {
      if (!row.highlightNote) failures.push({ element, reason: "zero-size not marked" });
      intrinsic.push({ element, reason: row.highlightNote ?? "zero-size" });
    } else {
      const root = view.nodes.find((candidate) => candidate.nodeId === view.rootId);
      const rootBounds = root && root.kind !== "unobserved" ? root.bounds : undefined;
      if (!rootBounds) failures.push({ element, reason: "missing root bounds" });
      else {
        const rect = {
          x: node.bounds.x - rootBounds.x,
          y: node.bounds.y - rootBounds.y,
          width: node.bounds.width,
          height: node.bounds.height,
        };
        if (
          rect.x < 0 ||
          rect.y < 0 ||
          rect.x + rect.width > rootBounds.width ||
          rect.y + rect.height > rootBounds.height
        )
          failures.push({ element, reason: "highlight rect outside root" });
      }
    }
    if (row.selection.kind !== "layout" && !model.details)
      failures.push({ element, reason: "details missing" });
    else if (model.details.title !== row.label || model.details.nodeId !== row.nodeId)
      failures.push({
        element,
        reason: `details=${model.details.title}#${model.details.nodeId}`,
      });
  }
  return { total: rows.length, layoutRegions, failures, intrinsic };
}

test("every component and builder element can be highlighted, selected, and detailed", () => {
  const snapshot = scanSnapshot();
  const { components, builders } = rowsOf(snapshot);
  const componentScan = scanRows(snapshot, "components", components);
  const builderScan = scanRows(snapshot, "builders", builders);
  const nodeTotal = snapshot.views.reduce((sum, view) => sum + view.nodes.length, 0);
  const callsiteTotal = snapshot.views.reduce((sum, view) => sum + view.jsxCallsites.length, 0);
  const builderNodeIds = new Set(
    builders.map((row) => `${row.selection.runtimeInstanceId}:${row.nodeId}`),
  );
  const missingBuilders = snapshot.views.flatMap((view) =>
    view.nodes
      .filter((node) => !builderNodeIds.has(`${view.runtimeInstanceId}:${node.nodeId}`))
      .map((node) => `${view.roleId}#${node.nodeId}`),
  );
  const componentNodeIds = new Set(
    components
      .filter((row) => row.selection.kind === "jsx")
      .map((row) => `${row.selection.runtimeInstanceId}:${row.nodeId}`),
  );
  const missingCallsites = snapshot.views.flatMap((view) =>
    view.jsxCallsites
      .filter((site) => !componentNodeIds.has(`${view.runtimeInstanceId}:${site.nodeId}`))
      .map((site) => `${view.roleId}:${site.name ?? site.instanceId}#${site.nodeId}`),
  );
  expect({
    views: snapshot.views.length,
    nodes: nodeTotal,
    callsites: callsiteTotal,
    components: componentScan.total,
    builders: builderScan.total,
    layoutRegions: componentScan.layoutRegions + builderScan.layoutRegions,
    intrinsicCount: componentScan.intrinsic.length + builderScan.intrinsic.length,
    missingBuilders,
    missingCallsites,
    componentFailures: componentScan.failures,
    builderFailures: builderScan.failures,
    intrinsic: [...componentScan.intrinsic, ...builderScan.intrinsic],
  }).toEqual({
    views: 5,
    nodes: 272,
    callsites: 142,
    components: 157,
    builders: 272,
    layoutRegions: 8,
    intrinsicCount: expect.any(Number),
    missingBuilders: [],
    missingCallsites: [],
    componentFailures: [],
    builderFailures: [],
    intrinsic: expect.arrayContaining([expect.objectContaining({ reason: "zero size on screen" })]),
  });
});

test("pick lock lands on the owning named component row for every observed node", () => {
  const snapshot = scanSnapshot();
  const failures: Failure[] = [];
  let total = 0;
  for (const view of snapshot.views) {
    for (const node of view.nodes) {
      if (node.kind === "unobserved" || node.pickable === false) continue;
      if (node.bounds && (node.bounds.width <= 0 || node.bounds.height <= 0)) continue;
      total += 1;
      const reference = {
        runtimeInstanceId: view.runtimeInstanceId,
        renderId: view.renderId,
        nodeId: node.nodeId,
      };
      const pinnedSnapshot = {
        ...snapshot,
        picker: {
          enabled: true,
          candidates: [{ reference, pinned: true }],
          droppedCandidates: 0,
        },
      } as ComponentTreeSnapshot;
      const highlight = vi.fn();
      const inspector = new NativeDevtools(
        {
          collector: {
            snapshot: () => pinnedSnapshot,
            subscribe: () => () => undefined,
            setPicking: vi.fn(),
            setRecording: vi.fn(),
            clearPickCandidates: vi.fn(),
          },
          actions: {
            setOverride: vi.fn(),
            clearOverrides: vi.fn(),
            highlight,
            clearHighlights: vi.fn(),
            refreshTargets: vi.fn(),
          },
          source: {
            consoleEntries: () => [],
            subscribeConsole: () => () => undefined,
            recording: getObservationRecording,
            subscribeRecording: () => () => undefined,
            layout: () => layout,
            layoutOutlines: true,
            sharedState: () => [],
            stateWrites: () => [],
            subscribeStateWrites: () => () => undefined,
            close: vi.fn(),
            untracked: (operation: () => unknown) => operation(),
          },
        } as never,
        aotFixture(layout, { [SOURCE]: "Scan" }),
      );
      Reflect.set(inspector, "search", { value: () => "", set_value: vi.fn() });
      const scroll = Reflect.get(inspector, "treeScroll") as {
        scroll_to_item: ReturnType<typeof vi.fn>;
      };
      scroll.scroll_to_item = vi.fn();
      Reflect.apply(Reflect.get(inspector, "confirmPick") as () => void, inspector, [
        reference,
        { notify: vi.fn() },
      ]);
      const element = `${view.roleId}#${node.nodeId}`;
      if (Reflect.get(inspector, "mode") !== "components")
        failures.push({ element, reason: "pick did not land in components" });
      const pickedRowId = Reflect.get(inspector, "pickedRowId") as string | undefined;
      const selection = Reflect.get(inspector, "selection") as
        | { kind: string; runtimeInstanceId: number; nodeId: number }
        | undefined;
      if (selection && selection.kind !== "jsx")
        failures.push({ element, reason: "pick selection is not a component" });
      if (!pickedRowId) failures.push({ element, reason: "no picked row" });
      if (!selection || selection.runtimeInstanceId !== view.runtimeInstanceId)
        failures.push({ element, reason: "selection view mismatch" });
      if (highlight.mock.calls.length !== 1)
        failures.push({ element, reason: "highlight action not called once" });
      if (scroll.scroll_to_item.mock.calls.length !== 1)
        failures.push({ element, reason: "scroll not called once" });
      const scrollCall = scroll.scroll_to_item.mock.calls[0] as [number, string] | undefined;
      if (!scrollCall || !Number.isInteger(scrollCall[0]) || scrollCall[0] < 0)
        failures.push({ element, reason: "invalid scroll index" });
      if (scrollCall?.[1] !== "center") failures.push({ element, reason: "scroll not centered" });
      if (Reflect.get(inspector, "pickedPulse") !== true)
        failures.push({ element, reason: "pulse not started" });
    }
  }
  expect({ total, failures }).toEqual({ total: 269, failures: [] });
});

test("details survive a render change", () => {
  const snapshot = scanSnapshot();
  const { components } = rowsOf(snapshot);
  const middle = components.find((row) => row.label === "Middle");
  expect(middle).toBeDefined();
  if (!middle || middle.selection.kind !== "jsx") return;
  const stale = {
    ...middle.selection,
    renderId: middle.selection.renderId + 100,
  };
  const model = createDevtoolsModel({
    snapshot,
    recording: getObservationRecording(),
    mode: "components",
    query: "",
    selection: stale,
    expanded: expandedFor(middle, components),
    aot: aotFixture(layout, { [SOURCE]: "Scan" }),
    layout,
  });
  expect(model.selectedRow?.id).toBe(middle.id);
  expect(model.details?.title).toBe("Middle");
});

test.for(["components", "builders"] as const)("%s starts fully collapsed by default", (mode) => {
  const snapshot = scanSnapshot();
  const model = createDevtoolsModel({
    snapshot,
    recording: getObservationRecording(),
    mode,
    query: "",
    aot: aotFixture(layout, { [SOURCE]: "Scan" }),
    layout,
  });
  expect(model.rows.length).toBeGreaterThan(0);
  expect(Math.max(...model.rows.map((row) => row.depth))).toBe(0);
  expect(model.treeAllExpanded).toBe(false);
  for (const row of model.rows) {
    if (row.expandable) expect(row.expanded).toBe(false);
    if (row.expandable) expect(row.childCount).toBeGreaterThan(0);
  }
});

test.for(["components", "builders"] as const)("%s expand all then collapse all", (mode) => {
  const snapshot = scanSnapshot();
  const { components, builders } = rowsOf(snapshot);
  const allRows = mode === "components" ? components : builders;
  const expanded = new Set(allRows.flatMap((r) => (r.expandable && r.treeKey ? [r.treeKey] : [])));
  const base = { snapshot, recording: getObservationRecording(), mode, query: "" };
  const aot = aotFixture(layout, { [SOURCE]: "Scan" });
  const open = createDevtoolsModel({ ...base, expanded, aot, layout });
  expect(open.treeAllExpanded).toBe(true);
  expect(open.rows.length).toBe(allRows.length);
  const closed = createDevtoolsModel({ ...base, expanded: new Set(), aot, layout });
  expect(closed.treeAllExpanded).toBe(false);
  expect(closed.rows.every((row) => row.depth === 0)).toBe(true);
});

test.for([
  ["components", "Deep/Leaf"],
  ["builders", "chain-130"],
] as const)("search in %s expands the ancestors of %s", ([mode, query]) => {
  const snapshot = scanSnapshot();
  const model = createDevtoolsModel({
    snapshot,
    recording: getObservationRecording(),
    mode,
    query,
    aot: aotFixture(layout, { [SOURCE]: "Scan" }),
    layout,
  });
  const matchIndex = model.rows.findIndex((row) =>
    mode === "components" ? row.label === query : row.description.includes(query),
  );
  expect(matchIndex).toBeGreaterThan(0);
  const ancestors = model.rows.slice(0, matchIndex);
  expect(ancestors.length).toBeGreaterThan(1);
  for (const ancestor of ancestors) {
    if (ancestor.expandable) expect(ancestor.expanded).toBe(true);
  }
  expect(model.rows[matchIndex]?.depth).toBeGreaterThan(1);
});

test("collector resolves zero-size and handler-less elements to the owning named component", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Scan.tsx"] });
  const zero = { child: () => zero };
  const noHandler = { child: () => noHandler };
  const root = { child: () => root };
  collector.captureView({ roleId: "orca-header", runtimeInstanceId: 41 }, () => {
    collector.markBuilder(root, { kind: "div", sourceId: SOURCE, opaque: true });
    collector.markBuilder(zero, { kind: "div", sourceId: SOURCE, opaque: true });
    collector.markBuilder(noHandler, {
      kind: "div",
      sourceId: SOURCE,
      opaque: true,
      pickable: false,
    });
    collector.attachChild(root, zero);
    collector.attachChild(root, noHandler);
    return root;
  });
  const view = collector.snapshot().views[0];
  expect(view).toBeDefined();
  if (!view) return;
  const zeroNode = view.nodes[1];
  const noHandlerNode = view.nodes[2];
  expect(noHandlerNode).toMatchObject({ pickable: false });
  collector.recordBounds(
    { runtimeInstanceId: 41, renderId: view.renderId, nodeId: zeroNode?.nodeId ?? 0 },
    { x: 0, y: 0, width: 0, height: 10 },
  );
  collector.setPicking(true);
  for (const node of [zeroNode, noHandlerNode]) {
    const reference = {
      runtimeInstanceId: 41,
      renderId: view.renderId,
      nodeId: node?.nodeId ?? 0,
    };
    expect(collector.pickTargetFor(reference)).toEqual({
      runtimeInstanceId: 41,
      renderId: view.renderId,
      nodeId: view.rootId,
    });
    expect(collector.pickLabel(reference)).toBe("Header");
    collector.recordHover(reference, true);
  }
  expect(collector.snapshot().picker.candidates).toEqual([
    {
      reference: { runtimeInstanceId: 41, renderId: view.renderId, nodeId: view.rootId },
      pinned: false,
    },
  ]);
  collector.setHighlight(41, { x: 0, y: 0, width: 0, height: 10 });
  expect(collector.highlightFor(41)).toBeUndefined();
  collector.closeView(41);
});

test("pick resolves native elements to the smallest named customized component", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Scan.tsx"] });
  const make = () => ({
    child() {
      return this;
    },
  });
  const root = make();
  const header = make();
  const headerNative = make();
  const bottomNavigation = make();
  const button = make();
  const icon = make();
  const detached = make();
  collector.captureView({ roleId: "orca-header", runtimeInstanceId: 42 }, () => {
    collector.markBuilder(root, { kind: "v_flex", sourceId: SOURCE, opaque: true });
    collector.markBuilder(header, { kind: "h_flex", sourceId: SOURCE, opaque: true });
    collector.markComponent(header, "Header", SOURCE);
    collector.markBuilder(headerNative, { kind: "div", sourceId: SOURCE, opaque: true });
    collector.markBuilder(bottomNavigation, { kind: "h_flex", sourceId: SOURCE, opaque: true });
    collector.markComponent(bottomNavigation, "BottomNavigation", SOURCE);
    collector.markBuilder(button, { kind: "GpuiBaseButton", sourceId: SOURCE, opaque: true });
    collector.markBuilder(icon, { kind: "svg", sourceId: SOURCE, opaque: true });
    collector.markBuilder(detached, { kind: "div", sourceId: SOURCE, opaque: true });
    collector.attachChild(root, header);
    collector.attachChild(header, headerNative);
    collector.attachChild(header, bottomNavigation);
    collector.attachChild(bottomNavigation, button);
    collector.attachChild(button, icon);
    return root;
  });
  const view = collector.snapshot().views[0];
  expect(view).toBeDefined();
  if (!view) return;
  const byKind = (kind: string, occurrence = 0) =>
    view.nodes.filter((node) => node.kind === kind)[occurrence];
  const headerNode = byKind("h_flex", 0);
  const bottomNode = byKind("h_flex", 1);
  const iconNode = byKind("svg");
  const nativeNode = byKind("div", 0);
  const detachedNode = byKind("div", 1);
  const headerBounds = { x: 0, y: 0, width: 800, height: 60 };
  const bottomBounds = { x: 0, y: 60, width: 800, height: 48 };
  for (const [node, bounds] of [
    [headerNode, headerBounds],
    [bottomNode, bottomBounds],
    [iconNode, { x: 10, y: 70, width: 16, height: 16 }],
  ] as const)
    collector.recordBounds(
      { runtimeInstanceId: 42, renderId: view.renderId, nodeId: node?.nodeId ?? 0 },
      bounds,
    );
  const referenceOf = (node: ComponentTreeNode | undefined) => ({
    runtimeInstanceId: 42,
    renderId: view.renderId,
    nodeId: node?.nodeId ?? 0,
  });
  expect(collector.pickTargetFor(referenceOf(iconNode))).toEqual(referenceOf(bottomNode));
  expect(collector.pickLabel(referenceOf(iconNode))).toBe("BottomNavigation");
  expect(collector.boundsFor(referenceOf(bottomNode))).toEqual(bottomBounds);
  expect(collector.pickTargetFor(referenceOf(nativeNode))).toEqual(referenceOf(headerNode));
  expect(collector.pickLabel(referenceOf(nativeNode))).toBe("Header");
  expect(collector.pickTargetFor(referenceOf(detachedNode))).toBeUndefined();
  expect(collector.pickLabel(referenceOf(detachedNode))).toBeUndefined();
  collector.setPicking(true);
  collector.recordHover(referenceOf(iconNode), true);
  collector.pinHover(referenceOf(iconNode));
  expect(collector.snapshot().picker.candidates).toEqual([
    { reference: referenceOf(bottomNode), pinned: true },
  ]);
  collector.closeView(42);
});

test("every named customized component can be framed, locked, and highlighted in the tree", () => {
  const snapshot = scanSnapshot();
  const { components } = rowsOf(snapshot);
  const failures: Failure[] = [];
  const targets = new Map<string, { view: ComponentTreeView; nodeId: number; name: string }>();
  for (const view of snapshot.views) {
    targets.set(`${view.runtimeInstanceId}:${view.rootId}`, {
      view,
      nodeId: view.rootId,
      name: view.roleId,
    });
    for (const callsite of view.jsxCallsites) {
      if (callsite.kind !== "component" || !callsite.name) continue;
      const node = view.nodes.find((candidate) => candidate.nodeId === callsite.nodeId);
      if (!node || node.kind === "unobserved" || node.pickable === false) continue;
      if (node.bounds && (node.bounds.width <= 0 || node.bounds.height <= 0)) continue;
      targets.set(`${view.runtimeInstanceId}:${callsite.nodeId}`, {
        view,
        nodeId: callsite.nodeId,
        name: callsite.name,
      });
    }
  }
  for (const { view, nodeId, name } of targets.values()) {
    const element = `${view.roleId}:${name}#${nodeId}`;
    const node = view.nodes.find((candidate) => candidate.nodeId === nodeId);
    if (!node || node.kind === "unobserved") {
      failures.push({ element, reason: "component node missing" });
      continue;
    }
    if (node.bounds && (node.bounds.width <= 0 || node.bounds.height <= 0))
      failures.push({ element, reason: "component frame is zero-size" });
    const row = components.find(
      (candidate) =>
        candidate.selection.kind === "jsx" &&
        candidate.selection.runtimeInstanceId === view.runtimeInstanceId &&
        candidate.nodeId === nodeId &&
        !candidate.label.startsWith("<") &&
        !candidate.label.startsWith("Component #"),
    );
    if (!row) failures.push({ element, reason: "no named component tree row" });
  }
  expect({ total: targets.size, failures }).toEqual({ total: 141, failures: [] });
});
