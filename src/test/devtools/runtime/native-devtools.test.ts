import { expect, test, vi } from "vite-plus/test";
import { callsOf, element, type AsyncContext, type FocusHandle } from "gpui-kit";
import { MAIN_LAYOUT } from "@/settings/layouts/main";
import type { LayoutConfigNode } from "@/settings/layouts/layout-schema";
import { BOTTOM_NAVIGATION__STATS_TOOLTIP_ID } from "@/settings/definitions/ui-ids/bottom-navigation-ids";
import {
  MOD__BOTTOM_NAVIGATION_ID,
  MOD__BOTTOM_STATUS_BAR_ID,
  MOD__DEVTOOLS_ID,
  MOD__HEADER_ID,
  MOD__PANE_HEADER_ID,
} from "@/settings/definitions/mod-ids";
import { createComponentTreeCollector } from "@/devtools/services/component-tree";
import {
  getObservationRecording,
  observeInvalidationRequest,
  observeLifecycle,
  observeStoreAction,
} from "@/devtools/services/recorder";
import type { DevtoolsViewModel } from "@/devtools/models/devtools-view.types";
import NativeDevtools, { createDevtoolsModel } from "@/devtools/runtime/native-devtools";
import { createLocalDevtoolsStore } from "@/devtools/stores/local";
import type {
  DevtoolsActions,
  DevtoolsCollector,
  DevtoolsSource,
  DevtoolsStore,
} from "@/devtools/models/types";
import { aotFixture } from "@/test/support/aot-tree-fixture";

const NO_ACTIONS: DevtoolsActions = Object.freeze({
  setOverride: () => undefined,
  clearOverrides: () => undefined,
  highlight: () => undefined,
  clearHighlights: () => undefined,
  refreshTargets: () => undefined,
});

function storeOf(
  collector: DevtoolsCollector,
  actions: DevtoolsActions = NO_ACTIONS,
  source?: DevtoolsSource,
): DevtoolsStore {
  return { ...createLocalDevtoolsStore(collector, actions), ...(source ? { source } : {}) };
}

const source = "src/app/Component.tsx#L10:C3";
const snapshot = {
  revision: 5,
  droppedViews: 1,
  picker: {
    enabled: true,
    candidates: [{ reference: { runtimeInstanceId: 11, renderId: 3, nodeId: 2 }, pinned: false }],
    droppedCandidates: 0,
  },
  views: [
    {
      roleId: "orca-header",
      runtimeInstanceId: 11,
      renderId: 3,
      rootId: 1,
      nodes: [
        {
          nodeId: 1,
          kind: "v_flex",
          sourceId: "src/app/tree.ts#L1:C1",
          semanticId: "header--tabs",
          childIds: [2, 3],
          coverage: "opaque",
          bounds: { x: 1, y: 2, width: 300, height: 40 },
        },
        {
          nodeId: 2,
          kind: "div",
          sourceId: source,
          childIds: [],
          coverage: "observed",
        },
        { nodeId: 3, kind: "unobserved", childIds: [], coverage: "unobserved" },
      ],
      jsxCallsites: [
        { instanceId: 1, nodeId: 2, kind: "component", sourceId: source },
        { instanceId: 2, nodeId: 2, kind: "div", sourceId: source },
      ],
      droppedNodes: 1,
      droppedAttachments: 2,
      droppedJsxCallsites: 0,
    },
  ],
};

const recording = {
  schemaVersion: 4,
  buildId: "test-build",
  profile: "debug",
  runtimeId: "test-runtime",
  clock: "wall-clock-epoch-ms",
  startedAtMs: 100,
  droppedEvents: 1,
  events: [
    {
      sequence: 1,
      timestampMs: 110,
      kind: "component.render",
      target: {
        kind: "component",
        symbolId: source,
        callId: 20,
        ownerView: { roleId: "orca-header", runtimeInstanceId: 11 },
      },
      durationMs: 4,
      outcome: "success",
    },
    {
      sequence: 2,
      timestampMs: 120,
      kind: "view.render",
      target: { kind: "view", roleId: "orca-header", runtimeInstanceId: 11 },
      durationMs: 8,
      outcome: "success",
    },
    {
      sequence: 3,
      timestampMs: 130,
      kind: "component.render",
      target: {
        kind: "component",
        symbolId: source,
        callId: 21,
        ownerView: { roleId: "orca-header", runtimeInstanceId: 12 },
      },
      durationMs: 3,
      outcome: "success",
    },
    {
      sequence: 4,
      timestampMs: 140,
      kind: "storage.read",
      target: { kind: "storage-operation", operationId: "/private/home/settings.json" },
      durationMs: 1,
      outcome: "success",
    },
    {
      sequence: 5,
      timestampMs: 150,
      kind: "component.render",
      target: {
        kind: "component",
        symbolId: source,
        callId: 22,
        ownerView: { roleId: "orca-header", runtimeInstanceId: 11 },
      },
      durationMs: 2,
      outcome: "success",
    },
    {
      sequence: 6,
      timestampMs: 160,
      kind: "view.render",
      target: { kind: "view", roleId: MOD__DEVTOOLS_ID, runtimeInstanceId: 99 },
      durationMs: 1,
      outcome: "success",
    },
  ],
};

test("the Components tab starts from the real layout rows", () => {
  const collector = createComponentTreeCollector({ sourceFiles: [] });
  const model = createDevtoolsModel({
    snapshot: collector.snapshot(),
    recording: getObservationRecording(),
    mode: "components",
    query: "",
    aot: aotFixture(),
  });
  expect(
    model.rows.map(({ label, depth, expanded, childCount }) => [
      label,
      depth,
      expanded,
      childCount,
    ]),
  ).toEqual([["Root", 0, false, 3]]);
  expect(model.treeAllExpanded).toBe(false);
  const bodyOpen = createDevtoolsModel({
    snapshot: collector.snapshot(),
    recording: getObservationRecording(),
    mode: "components",
    query: "",
    expanded: new Set(["Root@0", "Root@0/Body@0"]),
    aot: aotFixture(),
  });
  expect(bodyOpen.rows.map(({ label, depth, expanded }) => [label, depth, expanded])).toEqual([
    ["Root", 0, true],
    ["HeaderTabBar", 1, false],
    ["Body", 1, true],
    ["LeftSidebar", 2, false],
    ["MainContent", 2, false],
    ["RightSidebar", 2, false],
    ["FloatingWorkspace", 2, false],
    ["Footer", 1, false],
  ]);
});

function buildModel(input: Parameters<typeof createDevtoolsModel>[0]): DevtoolsViewModel {
  return createDevtoolsModel(input);
}

test("component and builder selections follow explicit links without inventing parents", async () => {
  const model = await buildModel({
    snapshot: { ...snapshot, picker: { enabled: false, candidates: [], droppedCandidates: 0 } },
    recording,
    mode: "components",
    query: "Component.tsx",
    selection: { kind: "jsx", runtimeInstanceId: 11, renderId: 3, instanceId: 1, nodeId: 2 },
    aot: aotFixture(MAIN_LAYOUT, { [source]: "Component" }),
  });
  expect(model).toBeDefined();
  if (model === undefined) return;

  expect(model.rows).toMatchObject([
    { group: "", label: "Root", depth: 0, expanded: true },
    { group: "", label: "HeaderTabBar", depth: 1, expanded: true },
    { group: "", label: "Header", depth: 2, expanded: true },
    {
      group: "",
      label: "Component #1",
      description: `${source} → div #2`,
      depth: 3,
    },
    {
      group: "",
      label: "<div> #2",
      description: `${source} → div #2`,
      depth: 3,
    },
  ]);
  expect(model.details).toMatchObject({
    sourceId: source,
    nodeId: 2,
    coverage: "observed",
    linkedRows: [{ label: "Component #1" }, { label: "<div> #2" }],
  });
  expect(model.details?.bounds).toBeUndefined();
  expect(model.events).toMatchObject([
    { sequence: 1, title: "component.render", durationMs: 4 },
    { sequence: 2, title: "view.render", durationMs: 8 },
    { sequence: 5, title: "component.render", durationMs: 2 },
  ]);
  expect(model.picker).toMatchObject({
    enabled: false,
    candidates: [],
  });
});

test("builder mode follows observed edges and filters recorder events to the owning view", async () => {
  const model = await buildModel({
    snapshot: { ...snapshot, picker: { enabled: false, candidates: [], droppedCandidates: 0 } },
    recording,
    mode: "builders",
    query: "",
    expanded: new Set(["v_flex #1@0"]),
    selection: { kind: "builder", runtimeInstanceId: 11, renderId: 3, nodeId: 1 },
  });
  expect(model).toBeDefined();
  if (model === undefined) return;

  expect(model.rows).toMatchObject([
    { label: "v_flex #1", depth: 0, coverage: "opaque" },
    { label: "div #2", depth: 1, coverage: "observed" },
    { label: "Unobserved node #3", depth: 1, coverage: "unobserved" },
  ]);
  expect(model.details).toMatchObject({
    nodeId: 1,
    childIds: [2, 3],
    linkedRows: [],
  });
  expect(model.events).toMatchObject([
    { sequence: 1, title: "component.render" },
    { sequence: 2, title: "view.render" },
    { sequence: 5, title: "component.render" },
  ]);
  expect(JSON.stringify(model)).not.toContain("/private/home");
});

test("search finds approved semantic UI IDs in the builder view", async () => {
  const model = await buildModel({
    snapshot: { ...snapshot, picker: { enabled: false, candidates: [], droppedCandidates: 0 } },
    recording,
    mode: "builders",
    query: "header--tabs",
  });
  expect(model).toBeDefined();
  if (model === undefined) return;

  expect(model.rows).toMatchObject([{ label: "v_flex #1", semanticId: "header--tabs" }]);
});

test("unscoped recorder rows omit private storage arguments and inspector renders", async () => {
  const model = await buildModel({ snapshot, recording, mode: "components", query: "" });
  expect(model).toBeDefined();
  if (model === undefined) return;

  expect(model.events).toMatchObject([
    { sequence: 1, detail: source },
    { sequence: 2, detail: "orca-header" },
    { sequence: 3, detail: source },
    { sequence: 4, detail: "storage operation" },
    { sequence: 5, detail: source },
  ]);
  expect(JSON.stringify(model)).not.toContain("/private/home/settings.json");
  expect(JSON.stringify(model)).not.toContain(MOD__DEVTOOLS_ID);
});

test("builder details preserve every JSX occurrence and event history keeps only recent rows", async () => {
  const repeatedEvents = Array.from({ length: 50 }, (_, index) => ({
    ...recording.events[0],
    sequence: index + 1,
    target: {
      kind: "component",
      symbolId: source,
      callId: index + 1,
      ownerView: { roleId: "orca-header", runtimeInstanceId: 11 },
    },
  }));
  const model = createDevtoolsModel({
    snapshot,
    recording: { ...recording, events: repeatedEvents, droppedEvents: 3 },
    mode: "builders",
    query: "",
    selection: { kind: "builder", runtimeInstanceId: 11, renderId: 3, nodeId: 2 },
  });

  expect(model.details?.linkedRows).toMatchObject([
    { label: "Component #1" },
    { label: "<div> #2" },
  ]);
  const events = model.events as Array<{ sequence: number }>;
  expect(events).toHaveLength(40);
  expect(events[0]?.sequence).toBe(11);
  expect(events.at(-1)?.sequence).toBe(50);
  expect(model.dropped.events).toBe(3);
});

test("one hovered candidate previews its named component while ambiguous candidates stay unselected", async () => {
  const singleCandidate = {
    ...snapshot,
    picker: {
      enabled: true,
      candidates: [{ reference: { runtimeInstanceId: 11, renderId: 3, nodeId: 2 }, pinned: false }],
      droppedCandidates: 0,
    },
  };
  const preview = await buildModel({
    snapshot: singleCandidate,
    recording,
    mode: "builders",
    query: "",
  });
  expect(preview).toBeDefined();
  if (preview === undefined) return;
  expect(preview.details).toMatchObject({ title: "Header", nodeId: 1 });
  expect(preview.picker.candidates).toMatchObject([{ label: "Header" }]);

  const ambiguous = await buildModel({
    snapshot: {
      ...snapshot,
      picker: {
        enabled: true,
        candidates: [
          { reference: { runtimeInstanceId: 11, renderId: 3, nodeId: 2 }, pinned: false },
          { reference: { runtimeInstanceId: 11, renderId: 3, nodeId: 1 }, pinned: false },
        ],
        droppedCandidates: 0,
      },
    },
    recording,
    mode: "builders",
    query: "",
  });
  expect(ambiguous).toBeDefined();
  if (ambiguous === undefined) return;
  expect(ambiguous.details).toBeUndefined();
  expect(ambiguous.picker.candidates.map((candidate) => candidate.label)).toEqual([
    "Header",
    "Header",
  ]);
});

function pickFixture(runtimeInstanceId: number, query = "") {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const builder = {
    child() {
      return this;
    },
  };
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId };
  collector.captureView(view, () =>
    collector.markBuilder(builder, { kind: "div", sourceId: source, opaque: true }),
  );
  const renderId = collector.snapshot().views[0]?.renderId ?? 0;
  const reference = { runtimeInstanceId, renderId, nodeId: 1 };
  const highlight = vi.fn();
  const inspector = new NativeDevtools(
    storeOf(collector, {
      setOverride: vi.fn(),
      clearOverrides: vi.fn(),
      highlight,
      clearHighlights: vi.fn(),
      refreshTargets: vi.fn(),
    }),
  );
  let currentQuery = query;
  const search = {
    value: () => currentQuery,
    set_value: vi.fn((value: string) => (currentQuery = value)),
  };
  Reflect.set(inspector, "search", search);
  const confirm = (cx: { notify(): void }) =>
    Reflect.apply(Reflect.get(inspector, "confirmPick") as () => void, inspector, [reference, cx]);
  return { collector, inspector, reference, renderId, highlight, search, confirm };
}

test.for([
  { name: "an unpinned candidate", pinned: false, query: "", selects: false, clearsSearch: false },
  { name: "a pinned candidate", pinned: true, query: "", selects: true, clearsSearch: false },
  {
    name: "a pinned candidate hidden by the search",
    pinned: true,
    query: "no-such-component",
    selects: true,
    clearsSearch: true,
  },
])("Pick confirms $name", ({ pinned, query, selects, clearsSearch }) => {
  const fixture = pickFixture(111, query);
  const cx = { notify: vi.fn() };
  try {
    fixture.collector.setPicking(true);
    fixture.collector.recordHover(fixture.reference, true);
    if (pinned) fixture.collector.pinHover(fixture.reference);
    fixture.confirm(cx);

    expect(Reflect.get(fixture.inspector, "selection")).toEqual(
      selects
        ? {
            kind: "jsx",
            runtimeInstanceId: 111,
            renderId: fixture.renderId,
            instanceId: 0,
            nodeId: 1,
            builderSourceId: source,
          }
        : undefined,
    );
    expect(Reflect.get(fixture.inspector, "mode")).toBe("components");
    expect(Reflect.get(fixture.inspector, "pickedRowId") !== undefined).toBe(selects);
    expect(Reflect.get(fixture.inspector, "pickedPulse")).toBe(selects);
    expect(fixture.collector.snapshot().picker.enabled).toBe(!selects);
    expect(fixture.highlight.mock.calls).toEqual(selects ? [[fixture.reference]] : []);
    expect(cx.notify).toHaveBeenCalledTimes(selects ? 1 : 0);
    expect(fixture.search.set_value.mock.calls).toEqual(clearsSearch ? [[""]] : []);
  } finally {
    fixture.collector.closeView(111);
  }
});

test("a redelivered pinned pick confirms only once and keeps its highlight", () => {
  const fixture = pickFixture(112);
  const cx = { notify: vi.fn() };
  try {
    fixture.collector.setPicking(true);
    fixture.collector.recordHover(fixture.reference, true);
    fixture.collector.pinHover(fixture.reference);
    fixture.confirm(cx);
    const selection = Reflect.get(fixture.inspector, "selection");
    const pickedRowId = Reflect.get(fixture.inspector, "pickedRowId");
    fixture.collector.setPicking(true);
    fixture.collector.recordHover(fixture.reference, true);
    fixture.collector.pinHover(fixture.reference);
    fixture.confirm(cx);
    fixture.confirm(cx);
    expect(fixture.highlight).toHaveBeenCalledOnce();
    expect(cx.notify).toHaveBeenCalledOnce();
    expect(Reflect.get(fixture.inspector, "selection")).toEqual(selection);
    expect(Reflect.get(fixture.inspector, "pickedRowId")).toBe(pickedRowId);
    expect(Reflect.get(fixture.inspector, "pickedPulse")).toBe(true);
    expect(fixture.collector.snapshot().picker).toMatchObject({ enabled: false, candidates: [] });
  } finally {
    fixture.collector.closeView(112);
  }
});

test("the picked row marker follows the selection across a rerender", () => {
  const model = createDevtoolsModel({
    snapshot: { ...snapshot, picker: { enabled: false, candidates: [], droppedCandidates: 0 } },
    recording,
    mode: "components",
    query: "",
    selection: { kind: "jsx", runtimeInstanceId: 11, renderId: 3, instanceId: 1, nodeId: 2 },
    pickedRowId: "stale-row-from-previous-render",
    pickedPulse: false,
    aot: aotFixture(),
  });
  expect(model.selectedRow).toBeDefined();
  expect(model.pickedRowId).toBe(model.selectedRow?.id);
});

test.for([
  { name: "a navigation button", nodeId: 1, selection: { kind: "jsx", nodeId: 1 } },
  { name: "the gap between navigation buttons", nodeId: 2, selection: { kind: "jsx", nodeId: 2 } },
])("Pick selects $name in the components tree", ({ nodeId, selection }) => {
  const collector = createComponentTreeCollector({
    sourceFiles: ["src/app/Component.tsx"],
    staticIds: [BOTTOM_NAVIGATION__STATS_TOOLTIP_ID],
  });
  const builder = () => ({
    child() {
      return this;
    },
  });
  const [button, buttons] = [builder(), builder()];
  collector.captureView({ roleId: MOD__BOTTOM_NAVIGATION_ID, runtimeInstanceId: 114 }, () => {
    collector.markBuilder(button, {
      kind: "GpuiBaseHoverCard",
      sourceId: source,
      semanticId: BOTTOM_NAVIGATION__STATS_TOOLTIP_ID,
      opaque: true,
    });
    collector.markComponent(button, "navButton", source);
    collector.markBuilder(buttons, { kind: "h_flex", sourceId: source, opaque: true });
    collector.attachChild(buttons, button);
    return buttons;
  });
  const renderId = collector.snapshot().views[0]?.renderId ?? 0;
  const reference = { runtimeInstanceId: 114, renderId, nodeId };
  const inspector = new NativeDevtools(
    storeOf(collector, {
      setOverride: vi.fn(),
      clearOverrides: vi.fn(),
      highlight: vi.fn(),
      clearHighlights: vi.fn(),
      refreshTargets: vi.fn(),
    }),
  );
  try {
    collector.setPicking(true);
    collector.recordHover(reference, true);
    collector.pinHover(reference);
    Reflect.apply(Reflect.get(inspector, "confirmPick") as () => void, inspector, [
      reference,
      { notify: vi.fn() },
    ]);
    expect(Reflect.get(inspector, "mode")).toBe("components");
    expect(Reflect.get(inspector, "selection")).toMatchObject(selection);
  } finally {
    collector.closeView(114);
  }
});

test("a selection survives a snapshot that briefly misses its view", () => {
  const fixture = pickFixture(113);
  const shown = Reflect.get(fixture.inspector, "selectionViewShown") as () => boolean;
  fixture.collector.setPicking(true);
  fixture.collector.recordHover(fixture.reference, true);
  fixture.collector.pinHover(fixture.reference);
  fixture.confirm({ notify: vi.fn() });
  expect(Reflect.apply(shown, fixture.inspector, [])).toBe(true);
  fixture.collector.closeView(113);
  expect(Reflect.apply(shown, fixture.inspector, [])).toBe(false);
  expect(Reflect.get(fixture.inspector, "selection")).toBeDefined();
});

test("cross-view navigation keeps the selection and entering a tree list clears the search", () => {
  const navigationSnapshot = {
    ...snapshot,
    picker: { enabled: false, candidates: [], droppedCandidates: 0 },
    views: [
      {
        ...snapshot.views[0],
        nodes: [
          snapshot.views[0]!.nodes[0]!,
          { ...snapshot.views[0]!.nodes[1]!, sourceId: "src/app/tree.ts#L1:C1" },
          snapshot.views[0]!.nodes[2]!,
        ],
      },
    ],
  };
  const createInspector = (query: string) => {
    const inspector = new NativeDevtools(storeOf({ snapshot: () => navigationSnapshot } as never));
    const search = { value: () => query, set_value: vi.fn((value: string) => (query = value)) };
    Reflect.set(inspector, "search", search);
    return { inspector, search };
  };
  const cx = { notify: vi.fn() };

  const switching = createInspector("Component.tsx");
  Reflect.set(switching.inspector, "mode", "components");
  Reflect.set(switching.inspector, "selection", {
    kind: "jsx",
    runtimeInstanceId: 11,
    renderId: 3,
    instanceId: 1,
    nodeId: 2,
  });
  const setMode = Reflect.get(switching.inspector, "setMode") as
    | ((...args: unknown[]) => unknown)
    | undefined;
  if (typeof setMode !== "function") return;
  Reflect.apply(setMode, switching.inspector, ["builders", cx]);
  expect(Reflect.get(switching.inspector, "selection")).toEqual({
    kind: "builder",
    runtimeInstanceId: 11,
    renderId: 3,
    nodeId: 2,
  });
  expect(switching.search.set_value).toHaveBeenCalledWith("");

  const followingLink = createInspector("tree.ts");
  Reflect.set(followingLink.inspector, "mode", "builders");
  const select = Reflect.get(followingLink.inspector, "select") as
    | ((...args: unknown[]) => unknown)
    | undefined;
  if (typeof select !== "function") return;
  const linkedComponent = {
    kind: "jsx",
    runtimeInstanceId: 11,
    renderId: 3,
    instanceId: 1,
    nodeId: 2,
  } as const;
  Reflect.apply(select, followingLink.inspector, [linkedComponent, cx]);
  expect(Reflect.get(followingLink.inspector, "selection")).toMatchObject(linkedComponent);
  expect(Reflect.get(followingLink.inspector, "mode")).toBe("components");
  expect(followingLink.search.set_value).toHaveBeenCalledWith("");
  expect(cx.notify).toHaveBeenCalledTimes(2);
});

test.each([
  { layoutId: "body", viewIds: [2] },
  { layoutId: "footer", viewIds: [1] },
  { layoutId: "terminal-page", viewIds: [2] },
])(
  "selecting $layoutId clears the previous outline without highlighting descendant views",
  ({ layoutId, viewIds }) => {
    const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
    for (const [index, roleId] of [MOD__BOTTOM_STATUS_BAR_ID, MOD__PANE_HEADER_ID].entries()) {
      collector.captureView({ roleId, runtimeInstanceId: index + 1 }, () =>
        collector.markBuilder({}, { kind: "div", sourceId: source, opaque: true }),
      );
    }
    const actions = {
      setOverride: vi.fn(),
      clearOverrides: vi.fn(),
      highlight: vi.fn(),
      clearHighlights: vi.fn(),
      refreshTargets: vi.fn(),
    };
    const inspector = new NativeDevtools(storeOf(collector, actions), aotFixture());
    const cx = { notify: vi.fn() };
    const selection = { kind: "layout", layoutId, runtimeInstanceId: 0, renderId: 0, nodeId: 0 };
    Reflect.apply(Reflect.get(inspector, "select"), inspector, [selection, cx]);

    expect(Reflect.apply(Reflect.get(inspector, "model"), inspector, [])).toMatchObject({
      selectedRow: { selection, viewIds },
    });
    expect(actions.clearHighlights).toHaveBeenCalledOnce();
    expect(actions.highlight).not.toHaveBeenCalled();
    expect(cx.notify).toHaveBeenCalledOnce();
  },
);

test("selects a native container while its child views are still being collected", () => {
  const collector = createComponentTreeCollector({ sourceFiles: [] });
  const inspector = new NativeDevtools(storeOf(collector), aotFixture());
  Reflect.set(inspector, "collectingUntil", Date.now() + 10_000);
  const selection = {
    kind: "layout",
    layoutId: "terminal-page",
    runtimeInstanceId: 0,
    renderId: 0,
    nodeId: 0,
  };
  Reflect.apply(Reflect.get(inspector, "select"), inspector, [selection, { notify: vi.fn() }]);
  expect(Reflect.apply(Reflect.get(inspector, "model"), inspector, [])).toMatchObject({
    collecting: true,
    selectedRow: { selection },
  });
});

test.each([
  { active: "other-page", sidebarPx: 240, hidden: false, state: "inactive" },
  { active: "sidebar", sidebarPx: 0, hidden: false, state: "collapsed" },
  { active: "sidebar", sidebarPx: 240, hidden: true, state: "hidden" },
])("a layout change marks the slot state instead of dropping the row: $state", (changed) => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  collector.captureView({ roleId: MOD__HEADER_ID, runtimeInstanceId: 11 }, () =>
    collector.markBuilder({}, { kind: "div", sourceId: source, opaque: true }),
  );
  const slot = (id: string): Record<string, unknown> => ({
    id,
    type: "block",
    content: { props: { role: MOD__HEADER_ID } },
  });
  const shipped: LayoutConfigNode = {
    id: "root",
    type: "stack",
    active: "sidebar",
    children: [slot("sidebar"), { id: "other-page", type: "block" }],
  };
  const inspector = new NativeDevtools(storeOf(collector), aotFixture(shipped));
  const model = Reflect.get(inspector, "model");
  let layout = { active: "sidebar", sidebarPx: 240, hidden: false };
  vi.stubGlobal("__herdrLayout", () => ({
    type: "stack",
    id: "root",
    active: layout.active,
    children: [
      {
        id: "sidebar",
        type: "block",
        size: { px: layout.sidebarPx },
        hidden: layout.hidden,
        content: { props: { role: MOD__HEADER_ID } },
      },
      { id: "other-page", type: "block" },
    ],
  }));
  try {
    (Reflect.get(inspector, "expanded") as Set<string>).add("Root@0");
    const initial = Reflect.apply(model, inspector, []) as DevtoolsViewModel;
    expect(initial.rows.find((row) => row.label === "Sidebar")?.description).toBe(
      "layout region · sidebar · block",
    );
    layout = changed;
    const rows = (Reflect.apply(model, inspector, []) as DevtoolsViewModel).rows;
    expect(rows.map((row) => row.label)).toContain("OtherPage");
    expect(rows.find((row) => row.label === "Sidebar")?.description).toContain(changed.state);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("a selection survives a render replacement and a search that hides it", async () => {
  const model = await buildModel({
    snapshot: { ...snapshot, picker: { enabled: false, candidates: [], droppedCandidates: 0 } },
    recording,
    mode: "components",
    query: "missing",
    selection: { kind: "jsx", runtimeInstanceId: 11, renderId: 2, instanceId: 1, nodeId: 2 },
    aot: aotFixture(),
  });
  expect(model).toBeDefined();
  if (model === undefined) return;

  expect(model.rows.length).toBeGreaterThan(0);
  expect(model.selectedRow).toBeDefined();
  expect(model.details).toBeDefined();
});

test.each([
  { sourceId: source, semanticId: "same-control", keepsSelection: true },
  { sourceId: source, semanticId: "different-control", keepsSelection: false },
  { sourceId: "src/app/Component.tsx#L20:C3", semanticId: "same-control", keepsSelection: false },
])(
  "matches a selected control after a rerender with $sourceId and $semanticId",
  ({ sourceId, semanticId, keepsSelection }) => {
    const collector = createComponentTreeCollector({
      sourceFiles: ["src/app/Component.tsx"],
      staticIds: ["same-control", "different-control"],
    });
    const identity = { roleId: MOD__HEADER_ID, runtimeInstanceId: 11 };
    const capture = (sourceId: string, semanticId: string) =>
      collector.captureView(identity, () => {
        const builder = collector.markBuilder({}, { kind: "div", sourceId, opaque: true });
        collector.markSemanticId(builder, semanticId);
        return builder;
      });
    capture(source, "same-control");

    const actions = {
      setOverride: vi.fn(),
      clearOverrides: vi.fn(),
      highlight: vi.fn(),
      clearHighlights: vi.fn(),
      refreshTargets: vi.fn(),
    };
    const inspector = new NativeDevtools(storeOf(collector, actions));
    Reflect.set(inspector, "mode", "builders");
    const model = () => Reflect.apply(Reflect.get(inspector, "model"), inspector, []);
    const selection = model().rows[0].selection;
    const cx = { notify: vi.fn() };
    Reflect.apply(Reflect.get(inspector, "select"), inspector, [selection, cx]);
    expect(model().selectedRow?.semanticId).toBe("same-control");
    capture(sourceId, semanticId);
    expect(model().selectedRow?.semanticId).toBe(keepsSelection ? "same-control" : undefined);

    actions.highlight.mockClear();
    Reflect.apply(Reflect.get(inspector, "select"), inspector, [selection, cx]);
    expect(actions.highlight).toHaveBeenCalledTimes(keepsSelection ? 1 : 0);
  },
);

function immediateTimer(notify: () => unknown) {
  return {
    after(_ms: number, run: (cx: unknown) => void) {
      run({ notify });
      return { cancel: () => undefined, is_done: () => true };
    },
  };
}

test.each(["hidden by search", "builder mode closed"])(
  "selection authority when a selection is %s",
  (reason) => {
    const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
    collector.captureView({ roleId: MOD__HEADER_ID, runtimeInstanceId: 111 }, () =>
      collector.markBuilder({}, { kind: "div", sourceId: source, opaque: true }),
    );
    const actions = {
      setOverride: vi.fn(),
      clearOverrides: vi.fn(),
      highlight: vi.fn(),
      clearHighlights: vi.fn(),
      refreshTargets: vi.fn(),
    };
    const inspector = new NativeDevtools(storeOf(collector, actions));
    const notify = vi.fn();
    const cx = {
      timer: immediateTimer(notify),
      focus_handle: () => ({ focus: vi.fn(), release: vi.fn() }),
      notify,
      spawn: (run: (owner: unknown) => void) => run(cx),
    } as unknown as AsyncContext;
    inspector.init({}, cx);
    try {
      const builder = { kind: "builder", runtimeInstanceId: 111, renderId: 1, nodeId: 1 };
      Reflect.apply(Reflect.get(inspector, "select"), inspector, [builder, cx]);
      expect(actions.highlight).toHaveBeenCalledOnce();
      if (reason === "hidden by search") {
        Reflect.get(inspector, "search").set_value("missing");
        inspector.render(cx);
      } else {
        Reflect.apply(Reflect.get(inspector, "setMode"), inspector, ["components", cx]);
      }
      if (reason === "hidden by search") {
        expect(Reflect.get(inspector, "selection")).toMatchObject(builder);
        expect(actions.clearHighlights).not.toHaveBeenCalled();
      } else {
        expect(Reflect.get(inspector, "selection")).toBeUndefined();
        expect(actions.clearHighlights).toHaveBeenCalledOnce();
      }
    } finally {
      inspector.close(cx);
    }
  },
);

test("tree changes coalesce into one delayed inspector refresh", () => {
  const collector = createComponentTreeCollector({ sourceFiles: [] });
  const focus = { focus: vi.fn(), release: vi.fn() } as unknown as FocusHandle;
  const pending: Array<(cx: unknown) => void> = [];
  const targetNotify = vi.fn();
  const inspectorNotify = vi.fn();
  const ambientNotify = vi.fn();
  const timer = {
    after: vi.fn((_ms: number, run: (cx: unknown) => void) => {
      pending.push(run);
      return { cancel: () => undefined, is_done: () => false };
    }),
  };
  const cx = {
    focus_handle: () => focus,
    notify: ambientNotify,
    timer,
    spawn: (run: (owner: unknown) => void) => run({ notify: inspectorNotify, timer }),
  } as unknown as AsyncContext;
  const inspector = new NativeDevtools(storeOf(collector));
  inspector.init({}, cx);
  collector.setPicking(true);
  collector.setPicking(false);
  collector.setPicking(true);
  expect(timer.after).toHaveBeenCalledOnce();
  expect(timer.after).toHaveBeenCalledWith(expect.any(Number), expect.any(Function), {
    owner: null,
  });
  pending.shift()?.({ notify: targetNotify });
  expect(inspectorNotify).toHaveBeenCalledOnce();
  expect(targetNotify).not.toHaveBeenCalled();
  expect(ambientNotify).not.toHaveBeenCalled();
  collector.setPicking(false);
  expect(timer.after).toHaveBeenCalledTimes(2);
  inspector.close(cx);
});

test("closing the inspector disables picking and releases both subscriptions", () => {
  const collector = createComponentTreeCollector({ sourceFiles: [] });
  const focus = { focus: vi.fn(), release: vi.fn() } as unknown as FocusHandle;
  const notify = vi.fn();
  const cx = {
    focus_handle: () => focus,
    notify,
    timer: immediateTimer(notify),
    spawn: (run: (owner: unknown) => void) => run(cx),
  } as unknown as AsyncContext;
  const inspector = new NativeDevtools(storeOf(collector));

  inspector.init({}, cx);
  observeLifecycle("view.init", MOD__HEADER_ID, 100, () => undefined);
  expect(notify).not.toHaveBeenCalled();
  Reflect.set(inspector, "mode", "events");
  collector.setPicking(true);
  observeLifecycle("view.init", MOD__HEADER_ID, 101, () => undefined);
  expect(notify).toHaveBeenCalledTimes(2);

  inspector.close(cx);
  expect(collector.snapshot().picker.enabled).toBe(false);
  const closedNotifications = notify.mock.calls.length;
  collector.setPicking(true);
  observeLifecycle("view.init", MOD__HEADER_ID, 102, () => undefined);

  expect(notify).toHaveBeenCalledTimes(closedNotifications);
  expect(focus.focus).toHaveBeenCalledOnce();
  expect(focus.release).toHaveBeenCalledOnce();
});

test.each([{ advanceMs: 2_001 }, { advanceMs: 10_000 }])(
  "an unacknowledged picking override falls back to the snapshot after $advanceMs ms",
  ({ advanceMs }) => {
    const collector = createComponentTreeCollector({ sourceFiles: [] });
    const focus = { focus: vi.fn(), release: vi.fn() } as unknown as FocusHandle;
    const notify = vi.fn();
    const cx = {
      focus_handle: () => focus,
      notify,
      timer: immediateTimer(notify),
      spawn: (run: (owner: unknown) => void) => run(cx),
    } as unknown as AsyncContext;
    const inspector = new NativeDevtools(storeOf(collector));
    inspector.init({}, cx);
    const picking = () =>
      Reflect.apply(Reflect.get(inspector, "picking") as () => boolean, inspector, []);
    const toggle = () =>
      Reflect.apply(Reflect.get(inspector, "togglePicking") as (c: unknown) => void, inspector, [
        cx,
      ]);
    let now = Date.now();
    const spy = vi.spyOn(Date, "now").mockImplementation(() => now);
    collector.setPicking = () => undefined;
    try {
      toggle();
      expect(picking()).toBe(true);
      now = now + advanceMs;
      expect(picking()).toBe(false);
    } finally {
      spy.mockRestore();
      inspector.close(cx);
    }
  },
);

test("inspector refresh does not recursively record its instrumented notify", () => {
  const collector = createComponentTreeCollector({ sourceFiles: [] });
  const focus = { focus: vi.fn(), release: vi.fn() } as unknown as FocusHandle;
  const notify = vi.fn(() =>
    observeInvalidationRequest(
      "src/devtools/runtime/native-devtools.tsx#L1:C1",
      {},
      () => undefined,
    ),
  );
  const inspector = new NativeDevtools(storeOf(collector));
  const cx = {
    focus_handle: () => focus,
    notify,
    timer: immediateTimer(notify),
    spawn: (run: (owner: unknown) => void) => run(cx),
  } as unknown as AsyncContext;
  inspector.init({}, cx);
  Reflect.set(inspector, "mode", "events");
  const before = getObservationRecording().events.at(-1)?.sequence ?? 0;

  observeStoreAction("test.action", () => undefined);

  expect(notify).toHaveBeenCalledOnce();
  expect(getObservationRecording().events.at(-1)?.sequence).toBe(before + 1);

  const togglePicking = Reflect.get(inspector, "togglePicking") as
    | ((...args: unknown[]) => unknown)
    | undefined;
  if (typeof togglePicking === "function") Reflect.apply(togglePicking, inspector, [cx]);
  expect(notify).toHaveBeenCalledTimes(3);
  expect(getObservationRecording().events.at(-1)?.sequence).toBe(before + 1);
  inspector.close(cx);
});

test.each([
  {
    picking: false,
    paths: [
      [
        [-1431, -859],
        [7, -859],
        [7, -17],
        [-1431, -17],
      ],
    ],
  },
  { picking: true, paths: [] },
])(
  "outlines a selected layout region in window space while picking is $picking",
  ({ picking, paths }) => {
    const collector = createComponentTreeCollector({ sourceFiles: [] });
    const outlineTask = { cancel: vi.fn(), is_done: () => false };
    const notify = vi.fn();
    const cx = {
      focus_handle: () => ({ focus: vi.fn(), release: vi.fn() }),
      notify,
      timer: { ...immediateTimer(notify), every: vi.fn(() => outlineTask) },
      spawn: (run: (owner: unknown) => void) => run(cx),
    } as unknown as AsyncContext;
    const paintPath = vi.fn((path: object) => element("path", path));
    vi.stubGlobal("__herdrWindow", () => ({ platform: "macos", titlebar: "none" }));
    vi.stubGlobal("__herdrSettings", () => ({ zoom: 1 }));
    vi.stubGlobal("__herdrLayout", () => MAIN_LAYOUT);
    vi.stubGlobal("window", {
      viewport_size: () => ({ width: 1440, height: 900 }),
      paint_path: paintPath,
    });
    const inspector = new NativeDevtools(storeOf(collector), aotFixture());
    try {
      inspector.init({}, cx);
      const selection = {
        kind: "layout",
        layoutId: "body",
        runtimeInstanceId: 0,
        renderId: 0,
        nodeId: 0,
      };
      Reflect.apply(Reflect.get(inspector, "select"), inspector, [selection, cx]);
      collector.setPicking(picking);
      inspector.render(cx);
      const drawn = paintPath.mock.calls.map(([path]) =>
        callsOf(path)
          .filter(([name]) => name === "move_to" || name === "line_to")
          .map(([, point]) => point),
      );
      expect(drawn).toEqual(paths);
      inspector.close(cx);
      expect(outlineTask.cancel).toHaveBeenCalledTimes(paths.length);
    } finally {
      vi.unstubAllGlobals();
    }
  },
);
