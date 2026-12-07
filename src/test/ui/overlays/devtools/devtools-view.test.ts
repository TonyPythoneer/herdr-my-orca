import { expect, test } from "vite-plus/test";
import { Input, InputState } from "gpui-base";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";

test("renders accessible native DevTools controls and routes inspector actions", async () => {
  const module = await import("@/ui/overlays/devtools/devtools-view").catch(() => undefined);
  expect(module).toBeDefined();
  if (!module) return;
  const render = Reflect.get(module, "devtoolsView");
  expect(typeof render).toBe("function");
  if (typeof render !== "function") return;

  const runtime = setAgentConfigRuntime({ key: "devtools-test", argv: [] });
  const sourceId = "src/ui/header.tsx#L7:C2";
  const selection = { kind: "jsx", runtimeInstanceId: 11, renderId: 3, instanceId: 1, nodeId: 2 };
  const linkedRow = {
    id: "devtools--component-row-11-3-1",
    selection,
    group: "orca-header · View 11",
    label: "Component #1",
    description: `${sourceId} → div #2`,
    depth: 0,
    coverage: "observed",
    sourceId,
    expandable: true,
    expanded: true,
    treeKey: "App@0/Header@0",
  };
  const actions: unknown[] = [];
  const model = {
    mode: "components",
    query: "Header",
    rows: [linkedRow],
    selectedRow: linkedRow,
    details: {
      title: "Component #1",
      sourceId,
      nodeId: 2,
      coverage: "observed",
      childIds: [],
      linkedRows: [linkedRow],
    },
    events: [
      {
        sequence: 12,
        title: "component.render",
        detail: sourceId,
        durationMs: 4,
        outcome: "success",
      },
    ],
    picker: {
      enabled: true,
      candidates: [
        {
          reference: { runtimeInstanceId: 11, renderId: 3, nodeId: 2 },
          pinned: true,
          label: "div #2",
          sourceId,
        },
      ],
    },
    dropped: { views: 0, nodes: 0, attachments: 0, jsxCallsites: 0, pickCandidates: 0, events: 1 },
  };
  const renderProps = {
    model,
    pagination: { page: 0, selectPage: (page: number) => actions.push(["page", page]) },
    searchInput: Input.new(InputState.new({ placeholder: "Search components and builders" })),
    onModeChange: (mode: string) => actions.push(["mode", mode]),
    onSelect: (value: unknown) => actions.push(["select", value]),
    onToggleExpanded: (key: string) => actions.push(["toggle", key]),
    onPickToggle: () => actions.push(["pick"]),
    onConfirmPick: (value: unknown) => actions.push(["confirm", value]),
    onCopySource: (value: string) => actions.push(["copy", value]),
    onClose: () => actions.push(["close"]),
  };
  const view = Reflect.apply(render, module, [renderProps]);
  try {
    const tree = JSON.stringify(Reflect.get(view, "__node"));
    expect(tree).toContain("Component #1");
    expect(tree).toContain(sourceId);
    expect(tree).not.toContain("component.render");
    expect(tree).toContain("Show Builders");
    const layoutSelection = {
      kind: "layout",
      layoutId: "terminal-page",
      runtimeInstanceId: 0,
      renderId: 0,
      nodeId: 0,
    };
    const layoutRow = {
      ...linkedRow,
      label: "TerminalPage",
      description: "layout terminal-page",
      selection: layoutSelection,
    };
    const layoutView = Reflect.apply(render, module, [
      {
        ...renderProps,
        model: { ...model, rows: [], selectedRow: layoutRow, details: undefined },
      },
    ]);
    const layoutDetails = JSON.stringify(Reflect.get(layoutView, "__node"));
    expect(layoutDetails).toContain("<TerminalPage>");
    expect(layoutDetails).toContain("layout terminal-page");
    expect(layoutDetails).not.toContain("Select an element in the tree");
    for (const id of [linkedRow.id, `${linkedRow.id}-toggle`]) {
      expect(tree).toContain(`"n":"Button","a":[],"c":[["id",["${id}"]]`);
    }
    const profiler = JSON.stringify(
      Reflect.get(
        Reflect.apply(render, module, [{ ...renderProps, model: { ...model, mode: "events" } }]),
        "__node",
      ),
    );
    expect(profiler).toContain("component.render");
    expect(profiler).toContain("4 ms");

    const byId = (id: string) =>
      runtime.handlers.find(([name, , targetId]) => name === "on_click" && targetId === id)?.[1];
    const disclosure = byId(`${linkedRow.id}-toggle`);
    expect(disclosure).toBeDefined();
    if (disclosure)
      Reflect.apply(disclosure, undefined, [
        {},
        { stop_propagation: () => actions.push(["stop propagation"]) },
      ]);
    for (const id of [
      linkedRow.id,
      "devtools--builders-tab-button",
      "devtools--pick-button",
      "devtools--copy-source-button",
      "devtools--pick-candidate-row-11-3-2",
      "devtools--close-button",
    ]) {
      const handler = byId(id);
      expect(handler).toBeDefined();
      if (handler) Reflect.apply(handler, undefined, [{}, {}]);
    }

    expect(actions).toEqual([
      ["toggle", linkedRow.treeKey],
      ["stop propagation"],
      ["select", selection],
      ["mode", "builders"],
      ["pick"],
      ["copy", sourceId],
      ["confirm", { runtimeInstanceId: 11, renderId: 3, nodeId: 2 }],
      ["close"],
    ]);

    const rows = Array.from({ length: 350 }, (_, index) => ({
      ...linkedRow,
      id: `devtools--component-row-11-3-${index + 20}`,
      label: `Component ${index + 20}`,
      selection: { ...selection, instanceId: index + 20 },
    }));
    Reflect.apply(render, module, [{ ...renderProps, model: { ...model, rows } }]);
    const nextPage = byId("devtools--tree-next");
    expect(nextPage).toBeDefined();
    if (nextPage) Reflect.apply(nextPage, undefined, [{}, {}]);
    expect(actions.at(-1)).toEqual(["page", 1]);
    Reflect.apply(render, module, [
      {
        ...renderProps,
        model: { ...model, rows },
        pagination: { ...renderProps.pagination, page: 3 },
      },
    ]);
    const last = rows.at(-1);
    if (!last) throw new Error("Missing last test row");
    const lastClick = byId(last.id);
    expect(lastClick).toBeDefined();
    if (lastClick) Reflect.apply(lastClick, undefined, [{}, {}]);
    expect(actions.at(-1)).toEqual(["select", last.selection]);
  } finally {
    clearAgentConfigRuntime();
  }
});
