import { expect, test } from "vite-plus/test";
import { Input, InputState } from "gpui-base";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { nodeOf } from "@/test/support/agent-config-test-host";
import DevtoolsView from "@/devtools/ui/DevtoolsView.herdr";

test("renders accessible native DevTools controls and routes inspector actions", () => {
  const runtime = setAgentConfigRuntime({ key: "devtools-test", argv: [] });
  const sourceId = "src/app/header.tsx#L7:C2";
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
    expanded: false,
    childCount: 12,
    treeKey: "App@0/Header@0",
  };
  const actions: unknown[] = [];
  const model = {
    mode: "components",
    query: "Header",
    rows: [linkedRow],
    selectedRow: linkedRow,
    pickedRowId: linkedRow.id,
    pickedPulse: true,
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
    searchInput: Input.new(InputState.new({ placeholder: "Search components and builders" })),
    timelineSearchInput: Input.new(InputState.new({ placeholder: "Filter by key or caller" })),
    onModeChange: (mode: string) => actions.push(["mode", mode]),
    onSelect: (value: unknown) => actions.push(["select", value]),
    onToggleExpanded: (key: string) => actions.push(["toggle", key]),
    onPickToggle: () => actions.push(["pick"]),
    onConfirmPick: (value: unknown) => actions.push(["confirm", value]),
    onCopySource: (value: string) => actions.push(["copy", value]),
    onClose: () => actions.push(["close"]),
  };
  const props = renderProps as never;
  const view = DevtoolsView(props);
  try {
    const tree = JSON.stringify(nodeOf(view));
    expect(tree).toContain("Component #1");
    expect(tree).toContain("⌖ picked");
    expect(tree).toContain("· 12");
    expect(tree).toContain("1 rows · ▸ expand · scroll ↕ for all");
    expect(tree).not.toContain("devtools--tree-next");
    expect(tree).not.toContain("devtools--tree-previous");
    expect(tree).toContain("#60a5fa");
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
    const layoutView = DevtoolsView({
      ...props,
      model: { ...model, rows: [], selectedRow: layoutRow, details: undefined },
    } as never);
    const layoutDetails = JSON.stringify(nodeOf(layoutView));
    expect(layoutDetails).toContain("<TerminalPage>");
    expect(layoutDetails).toContain("layout terminal-page");
    expect(layoutDetails).not.toContain("Select an element in the tree");
    for (const id of [linkedRow.id, `${linkedRow.id}-toggle`]) {
      expect(tree).toContain(`"n":"Button","a":[],"c":[["id",["${id}"]]`);
    }
    const profiler = JSON.stringify(
      nodeOf(DevtoolsView({ ...props, model: { ...model, mode: "events" } } as never)),
    );
    expect(profiler).toContain("component.render");
    expect(profiler).toContain("4 ms");

    const byId = (id: string) =>
      runtime.handlers.find(([name, , targetId]) => name === "on_click" && targetId === id)?.[1];
    const disclosure = byId(`${linkedRow.id}-toggle`);
    expect(disclosure).toBeDefined();
    disclosure?.({}, { stop_propagation: () => actions.push(["stop propagation"]) });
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
      handler?.({}, {});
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
    const allRows = JSON.stringify(
      nodeOf(DevtoolsView({ ...props, model: { ...model, rows } } as never)),
    );
    expect(allRows).toContain("350 rows · ▸ expand · scroll ↕ for all");
    expect(allRows).toContain("Component 20");
    expect(allRows).toContain("Component 369");
    expect(byId("devtools--tree-next")).toBeUndefined();
    expect(byId("devtools--tree-previous")).toBeUndefined();
    const last = rows.at(-1);
    if (!last) throw new Error("Missing last test row");
    const lastClick = byId(last.id);
    expect(lastClick).toBeDefined();
    lastClick?.({}, {});
    expect(actions.at(-1)).toEqual(["select", last.selection]);
  } finally {
    clearAgentConfigRuntime();
  }
});
