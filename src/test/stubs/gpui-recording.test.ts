import { expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import {
  byId,
  calls,
  child,
  clickRecorded,
  hovered,
  recordedElement,
} from "@/test/stubs/gpui-recording";

test.each([
  { method: "px", expected: [[2], [4]] },
  { method: "missing", expected: [] },
])("calls returns every $method invocation", ({ method, expected }) => {
  const node = recordedElement("div").px(2).px(4);
  expect(calls(node, method)).toEqual(expected);
});

test("byId finds a nested node and child honors when()", () => {
  const leaf = recordedElement("div").id("leaf");
  const root = recordedElement("div").when(true, (el) => el.child(leaf));
  expect(byId(root, "leaf")).toBe(leaf);
  expect(child(root, (node) => node === leaf)).toBe(leaf);
});
test("hovered reads the style builder and clickRecorded invokes the recorded handler", () => {
  setAgentConfigRuntime({ key: "test", argv: [] });
  const onActivate = vi.fn();
  const button = recordedElement("Button")
    .id("button")
    .hover((style) => style.bg("#fff"))
    .on_click(onActivate);
  expect(calls(hovered(button) as never, "bg")).toEqual([["#fff"]]);
  clickRecorded(button);
  expect(onActivate).toHaveBeenCalledTimes(1);
  clearAgentConfigRuntime();
});
