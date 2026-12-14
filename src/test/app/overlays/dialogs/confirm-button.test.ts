import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, clickRecorded, hovered } from "@/test/stubs/gpui-recording";
import ConfirmButton from "@/app/overlays/dialogs/ConfirmButton.herdr";

const style = {
  bg: "#111111",
  fg: "#222222",
  border: "#333333",
} as const;

beforeEach(() => {
  setAgentConfigRuntime({ key: "confirm", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("confirm button", () => {
  test.for([
    { id: "yes", label: "Confirm" },
    { id: "no", label: "Cancel" },
  ])("renders a styled $label action with the $id id", ({ id, label }) => {
    const onClick = vi.fn();
    const node = ConfirmButton({ id, label, buttonStyle: style, onActivate: onClick });

    expect(calls(node, "id")).toEqual([[id]]);
    expect(calls(node, "role")).toEqual([["button"]]);
    expect(calls(node, "accessibility_label")).toEqual([[label]]);
    expect(calls(node, "child")).toEqual([[label]]);
    expect(calls(node, "h")).toEqual([[32]]);
    expect(calls(node, "px")).toEqual([[14]]);
    expect(calls(node, "rounded")).toEqual([[6]]);
    expect(calls(node, "border_color")).toEqual([[style.border]]);
    expect(calls(node, "bg")).toEqual([[style.bg]]);
    expect(calls(node, "text_color")).toEqual([[style.fg]]);
    expect(calls(node, "text_size")).toEqual([[12]]);
    expect(calls(node, "cursor_pointer")).toHaveLength(1);
    expect(calls(hovered(node) as never, "opacity")).toEqual([[0.88]]);

    clickRecorded(node);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
