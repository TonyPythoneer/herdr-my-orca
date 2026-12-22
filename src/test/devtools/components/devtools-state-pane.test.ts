import { expect, test, vi } from "vite-plus/test";
import { recordedElement } from "@/test/stubs/gpui-recording";

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { recordedElement: element } = await import("@/test/stubs/gpui-recording");
  return { View: class {}, div: () => element("div") };
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { recordedElement: element } = await import("@/test/stubs/gpui-recording");
  return {
    v_flex: () => element("v_flex"),
    h_flex: () => element("h_flex"),
    TextView: { html: () => element("TextView") },
  };
});
vi.mock("@/test/stubs/herdr.ts", () => ({ theme: () => ({}) }));

import DevtoolsStatePane from "@/devtools/components/DevtoolsStatePane.herdr";

test.each([{ expandable: true }, { expandable: false }])(
  "rendering a row reads editText only for editable leaves (expandable=$expandable)",
  ({ expandable }) => {
    let reads = 0;
    const node = {
      path: "nested",
      label: "nested",
      depth: 1,
      kind: "object",
      value: "Object (1 keys)",
      expandable,
      expanded: true,
      editable: true,
      copyText: "{}",
      get editText() {
        reads = reads + 1;
        return "app.counter.nested={}";
      },
    };
    const model = {
      stateStores: [],
      stateStoreTotal: 0,
      stateStoreQuery: "",
      selectedStateInfo: undefined,
      stateTree: [node],
      editingStatePath: undefined,
    };
    const pane = new DevtoolsStatePane({
      model,
      colors: {},
      copiedId: undefined,
      onCopyText: () => {},
      stateStoreSearchInput: recordedElement("input"),
      stateSearchInput: recordedElement("input"),
      stateEditInput: recordedElement("input"),
      onSelectStateStore: () => {},
      onClearStateStoreSearch: () => {},
      onToggleStateTreeNode: () => {},
      onStartStateEdit: () => {},
      onConfirmStateEdit: () => {},
      onCancelStateEdit: () => {},
    } as never);
    expect(() => pane.render()).not.toThrow();
    expect(reads).toBe(expandable ? 0 : 1);
  },
);
