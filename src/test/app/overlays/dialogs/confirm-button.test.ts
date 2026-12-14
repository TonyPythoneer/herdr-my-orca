import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, clickRecorded } from "@/test/stubs/gpui-recording";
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
  ])("renders a $label action with the $id id", ({ id, label }) => {
    const onClick = vi.fn();
    const node = ConfirmButton({ id, label, buttonStyle: style, onActivate: onClick });

    expect(calls(node, "id")).toEqual([[id]]);
    expect(calls(node, "role")).toEqual([["button"]]);
    expect(calls(node, "accessibility_label")).toEqual([[label]]);
    expect(calls(node, "child")).toEqual([[label]]);

    clickRecorded(node);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
