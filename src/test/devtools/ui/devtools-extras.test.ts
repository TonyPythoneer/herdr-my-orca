import { expect, test, vi } from "vite-plus/test";
import type { DevtoolsViewModel } from "@/devtools/ui/devtools-view.types";
import { escapeHtml } from "@/devtools/ui/DevtoolsView.herdr";
import { MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import { createComponentTreeCollector } from "@/devtools/observability/component-tree";
import { getObservationRecording } from "@/devtools/observability/recorder";
import { aotFixture } from "@/test/support/aot-tree-fixture";
import NativeDevtools, { createDevtoolsModel, parseEdit } from "@/devtools/ui/native-devtools";
import { createLocalDevtoolsStore } from "@/devtools/store/local";
import type {
  DevtoolsActions,
  DevtoolsCollector,
  DevtoolsSource,
  DevtoolsStore,
} from "@/devtools/store/types";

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

const sourceId = "src/app/Component.tsx#L1:C1";

test.for([
  ["a number", "p=24", { key: "p", value: 24 }],
  ["a JSON string", 'title="Edited"', { key: "title", value: "Edited" }],
  ["plain text", "title=Edited", { key: "title", value: "Edited" }],
  ["a zero-argument method", "relative", { key: "relative", value: undefined }],
  ["spaces around the parts", "  gap = 8 ", { key: "gap", value: 8 }],
  ["an empty key", "=3", undefined],
] as const)("parses an edit with %s", ([, text, expected]) => {
  expect(parseEdit(text)).toEqual(expected);
});

function capturedCollector() {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 21 };
  const root = {
    child() {
      return this;
    },
  };
  collector.captureView(
    view,
    () => {
      collector.markBuilder(root, { kind: "div", sourceId, style: ".p(16)", opaque: true });
      collector.markJsx(root, "component", sourceId, { title: "Tabs" });
      return root;
    },
    () => ({ open: true }),
  );
  return { collector, view, renderId: collector.snapshot().views[0]?.renderId ?? 0 };
}

test("details show style, props, state and the edit target; console mode shows entries", () => {
  const { collector, view, renderId } = capturedCollector();
  const builderModel = createDevtoolsModel({
    snapshot: collector.snapshot(),
    recording: getObservationRecording(),
    mode: "builders",
    query: "",
    selection: { kind: "builder", runtimeInstanceId: view.runtimeInstanceId, renderId, nodeId: 1 },
  });
  expect(builderModel.details).toMatchObject({
    style: ".p(16)",
    state: ["open = true"],
    editTarget: { kind: "builder", sourceId },
  });
  const componentModel = createDevtoolsModel({
    snapshot: collector.snapshot(),
    recording: getObservationRecording(),
    mode: "components",
    query: "",
    selection: {
      kind: "jsx",
      runtimeInstanceId: view.runtimeInstanceId,
      renderId,
      instanceId: 1,
      nodeId: 1,
    },
  });
  expect(componentModel.details).toMatchObject({
    props: ['title = "Tabs"'],
    editTarget: { kind: "jsx", sourceId },
  });
  const consoleModel = createDevtoolsModel({
    snapshot: collector.snapshot(),
    recording: getObservationRecording(),
    mode: "console",
    query: "",
    console: [{ sequence: 1, timestampMs: 1, level: "warn", text: "disk full" }],
  });
  expect(consoleModel.rows).toEqual([]);
  expect(consoleModel.console).toEqual([{ sequence: 1, level: "warn", text: "disk full" }]);
});

test("applying an edit sends the override for the selected item and clears the field", () => {
  const { collector, view, renderId } = capturedCollector();
  const actions: DevtoolsActions = {
    setOverride: vi.fn(),
    clearOverrides: vi.fn(),
    highlight: vi.fn(),
    clearHighlights: vi.fn(),
    refreshTargets: vi.fn(),
  };
  const inspector = new NativeDevtools(storeOf(collector, actions));
  let text = "p=24";
  Reflect.set(inspector, "edit", {
    value: () => text,
    set_value: (value: string) => (text = value),
  });
  Reflect.set(inspector, "mode", "builders");
  Reflect.set(inspector, "selection", {
    kind: "builder",
    runtimeInstanceId: view.runtimeInstanceId,
    renderId,
    nodeId: 1,
  });
  const apply = Reflect.get(inspector, "applyEdit") as
    | ((...args: unknown[]) => unknown)
    | undefined;
  const clear = Reflect.get(inspector, "clearEdits");
  if (typeof apply !== "function" || typeof clear !== "function") return;
  const cx = { notify: vi.fn() };
  Reflect.apply(apply, inspector, [cx]);
  Reflect.apply(clear, inspector, [cx]);
  expect(actions.setOverride).toHaveBeenCalledWith({ kind: "builder", sourceId }, "p", 24);
  expect(text).toBe("");
  expect(actions.clearOverrides).toHaveBeenCalledTimes(1);
});

test("the Components tab nests named components by builder containment", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 22 };
  const make = () => ({
    child() {
      return this;
    },
  });
  const renderTree = () =>
    collector.captureView(view, () => {
      const root = make();
      const list = make();
      const row = make();
      for (const item of [root, list, row]) collector.markBuilder(item, { kind: "div", sourceId });
      collector.attachChild(root, list);
      collector.attachChild(list, row);
      collector.markComponent(row, "repositoryRow", sourceId);
      collector.markComponent(list, "repositoryList", sourceId);
      collector.markComponent(root, "Tabs.render", sourceId);
      return root;
    });
  renderTree();
  const modelWith = (expanded: ReadonlySet<string>, query = "") =>
    createDevtoolsModel({
      snapshot: collector.snapshot(),
      recording: getObservationRecording(),
      mode: "components",
      query,
      expanded,
      aot: aotFixture(),
    });
  const rowsOf = (model: ReturnType<typeof modelWith>) =>
    model.rows.map(({ label, depth, expanded }) => [label, depth, expanded]);
  const header = "Root@0/HeaderTabBar@0";
  const headerView = `${header}/Header@0`;
  const tabs = `${headerView}/Tabs.render@0`;
  const list = `${tabs}/repositoryList@0`;
  const siblings = [
    ["Body", 1, true],
    ["LeftSidebar", 2, false],
    ["MainContent", 2, true],
    ["TerminalPage", 3, true],
    ["PaneHeader", 4, undefined],
    ["WelcomePage", 3, false],
    ["AgentSettingsPage", 3, false],
    ["ModelProvidersPage", 3, false],
    ["TasksPage", 3, false],
    ["UsageStatsPage", 3, false],
    ["RightSidebar", 2, false],
    ["FloatingWorkspace", 2, false],
    ["Footer", 1, false],
  ];
  expect(rowsOf(modelWith(new Set()))).toEqual([
    ["Root", 0, true],
    ["HeaderTabBar", 1, false],
    ...siblings,
  ]);
  expect(rowsOf(modelWith(new Set([header])))).toEqual([
    ["Root", 0, true],
    ["HeaderTabBar", 1, true],
    ["Header", 2, false],
    ...siblings,
  ]);
  expect(rowsOf(modelWith(new Set([header, headerView, tabs, list])))).toEqual([
    ["Root", 0, true],
    ["HeaderTabBar", 1, true],
    ["Header", 2, true],
    ["Tabs.render", 3, true],
    ["repositoryList", 4, true],
    ["repositoryRow", 5, undefined],
    ...siblings,
  ]);
  expect(rowsOf(modelWith(new Set(["Root@0"])))).toEqual([["Root", 0, false]]);
  expect(rowsOf(modelWith(new Set(), "repositoryRow"))).toEqual([["repositoryRow", 5, undefined]]);
  const row = modelWith(new Set([header, headerView, tabs, list])).rows[5];
  if (!row) throw new Error("repositoryRow missing");
  const selected = createDevtoolsModel({
    snapshot: collector.snapshot(),
    recording: getObservationRecording(),
    mode: "components",
    query: "",
    expanded: new Set([header, headerView, tabs, list]),
    selection: row.selection,
    aot: aotFixture(),
  });
  expect(selected.selectedRow?.label).toBe("repositoryRow");
  renderTree();
  const afterRender = createDevtoolsModel({
    snapshot: collector.snapshot(),
    recording: getObservationRecording(),
    mode: "components",
    query: "",
    selection: row.selection,
    aot: aotFixture(),
  });
  expect(afterRender.selectedRow?.label).toBe("repositoryRow");
  expect(afterRender.selectedRow?.selection.renderId).not.toBe(row.selection.renderId);
  expect(selected.details?.builder).toMatchObject({
    label: "div #3",
    selection: { kind: "builder", nodeId: 3 },
  });
  expect(rowsOf(selected).map(([label]) => label)).toEqual([
    "Root",
    "HeaderTabBar",
    "Header",
    "Tabs.render",
    "repositoryList",
    "repositoryRow",
    "Body",
    "LeftSidebar",
    "MainContent",
    "TerminalPage",
    "PaneHeader",
    "WelcomePage",
    "AgentSettingsPage",
    "ModelProvidersPage",
    "TasksPage",
    "UsageStatsPage",
    "RightSidebar",
    "FloatingWorkspace",
    "Footer",
  ]);
  const collapsed = createDevtoolsModel({
    snapshot: collector.snapshot(),
    recording: getObservationRecording(),
    mode: "components",
    query: "",
    selection: row.selection,
    expanded: new Set([header, headerView, tabs]),
    aot: aotFixture(),
  });
  expect(collapsed.rows.map(({ label }) => label)).not.toContain("repositoryRow");
  expect(collapsed.rows.map(({ label }) => label)).toContain("repositoryList");
  expect(collapsed.selectedRow?.label).toBe("repositoryRow");
  expect(collapsed.details?.title).toBe("repositoryRow");
});

test("the tree waits for the opening render round before listing components", () => {
  const collector = createComponentTreeCollector({ sourceFiles: [] });
  const focus = { focus: vi.fn(), release: vi.fn() };
  const pending: Array<[number, (cx: unknown) => void]> = [];
  const timerNotify = vi.fn();
  const cx = {
    focus_handle: () => focus,
    notify: vi.fn(),
    spawn: (run: (owner: unknown) => void) => run(cx),
    timer: {
      after: (ms: number, run: (cx: unknown) => void) => {
        pending.push([ms, run]);
        return { cancel: () => undefined, is_done: () => false };
      },
    },
  };
  const inspector = new NativeDevtools(
    storeOf(collector, {
      setOverride: vi.fn(),
      clearOverrides: vi.fn(),
      highlight: vi.fn(),
      clearHighlights: vi.fn(),
      refreshTargets: () => 400,
    }),
    aotFixture(),
  );
  inspector.init({}, cx as never);
  const model = () =>
    Reflect.apply(
      Reflect.get(inspector, "model") as () => DevtoolsViewModel,
      inspector,
      [],
    ) as DevtoolsViewModel;
  expect(model()).toMatchObject({ collecting: true });
  expect(model().rows.map((row) => row.label)).toEqual([
    "Root",
    "HeaderTabBar",
    "Body",
    "LeftSidebar",
    "MainContent",
    "TerminalPage",
    "PaneHeader",
    "WelcomePage",
    "AgentSettingsPage",
    "ModelProvidersPage",
    "TasksPage",
    "UsageStatsPage",
    "RightSidebar",
    "FloatingWorkspace",
    "Footer",
  ]);
  expect(pending.map(([ms]) => ms)).toEqual([550]);
  Reflect.set(inspector, "collectingUntil", 0);
  pending[0]?.[1]({ notify: timerNotify });
  expect(timerNotify).toHaveBeenCalledOnce();
  expect(model()).toMatchObject({ collecting: false });
  inspector.close(cx as never);
});

test.for([
  ["plain text", "plain text"],
  ['<b class="x">a & b</b>', "&lt;b class=&quot;x&quot;&gt;a &amp; b&lt;/b&gt;"],
] as const)("escapeHtml(%s) keeps console text literal", ([text, expected]) => {
  expect(escapeHtml(text)).toBe(expected);
});

test("opening DevTools during the app's warm-up waits before recording", () => {
  const collector = createComponentTreeCollector({ sourceFiles: [] });
  collector.setRecording(false);
  const pending: Array<[number, (cx: unknown) => void]> = [];
  const timer = {
    after: (ms: number, run: (cx: unknown) => void) => {
      pending.push([ms, run]);
      return { cancel: () => undefined, is_done: () => false };
    },
  };
  const cx = {
    focus_handle: () => ({ focus: vi.fn(), release: vi.fn() }),
    notify: vi.fn(),
    timer,
    spawn: (run: (owner: unknown) => void) => run(cx),
  };
  const refreshTargets = vi.fn(() => 0);
  const inspector = new NativeDevtools(
    storeOf(collector, {
      setOverride: vi.fn(),
      clearOverrides: vi.fn(),
      highlight: vi.fn(),
      clearHighlights: vi.fn(),
      refreshTargets,
      warmupMs: vi.fn().mockReturnValueOnce(500).mockReturnValue(0),
    }),
  );
  inspector.init({}, cx as never);
  expect(collector.isRecording()).toBe(false);
  expect(refreshTargets).not.toHaveBeenCalled();
  expect(pending.map(([ms]) => ms)).toEqual([500]);
  pending[0]?.[1]({ ...cx, timer });
  expect(collector.isRecording()).toBe(true);
  expect(refreshTargets).toHaveBeenCalledOnce();
  inspector.close(cx as never);
});

test("reopening DevTools shows the last captured tree at once while it refreshes", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  collector.captureView({ roleId: MOD__HEADER_ID, runtimeInstanceId: 31 }, () => {
    const root = { child: () => root };
    collector.markBuilder(root, { kind: "div", sourceId });
    collector.markComponent(root, "Tabs.render", sourceId);
    return root;
  });
  collector.setRecording(false);
  const timer = {
    after: () => ({ cancel: () => undefined, is_done: () => false }),
  };
  const cx = {
    focus_handle: () => ({ focus: vi.fn(), release: vi.fn() }),
    notify: vi.fn(),
    timer,
    spawn: (run: (owner: unknown) => void) => run(cx),
  };
  const refreshTargets = vi.fn(() => 400);
  const inspector = new NativeDevtools(
    storeOf(collector, {
      setOverride: vi.fn(),
      clearOverrides: vi.fn(),
      highlight: vi.fn(),
      clearHighlights: vi.fn(),
      refreshTargets,
    }),
    aotFixture(),
  );
  inspector.init({}, cx as never);
  const model = Reflect.apply(
    Reflect.get(inspector, "model") as () => DevtoolsViewModel,
    inspector,
    [],
  ) as DevtoolsViewModel;
  expect(refreshTargets).toHaveBeenCalledOnce();
  expect(model).toMatchObject({ collecting: false });
  expect(model.rows.map(({ label, depth }) => [label, depth])).toEqual([
    ["Root", 0],
    ["HeaderTabBar", 1],
    ["Body", 1],
    ["LeftSidebar", 2],
    ["MainContent", 2],
    ["TerminalPage", 3],
    ["PaneHeader", 4],
    ["WelcomePage", 3],
    ["AgentSettingsPage", 3],
    ["ModelProvidersPage", 3],
    ["TasksPage", 3],
    ["UsageStatsPage", 3],
    ["RightSidebar", 2],
    ["FloatingWorkspace", 2],
    ["Footer", 1],
  ]);
  inspector.close(cx as never);
});
