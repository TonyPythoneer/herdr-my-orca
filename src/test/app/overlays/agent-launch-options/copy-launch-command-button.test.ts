import { APP_PREFIX } from "@/settings/definitions/app";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, clickRecorded, hovered } from "@/test/stubs/gpui-recording";
import CopyLaunchCommandButton from "@/app/overlays/agent-launch-options/CopyLaunchCommandButton.herdr";
import type { LaunchCommandPreviewInput } from "@/app/overlays/agent-launch-options/command-preview";

const t = {
  foreground: "#111111",
  muted: "#222222",
  hover: "#333333",
} as const;

vi.mock("@/test/stubs/herdr.ts", () => ({
  theme: () => t,
}));

function buildInput(over: Partial<LaunchCommandPreviewInput> = {}): LaunchCommandPreviewInput {
  return {
    command: `${APP_PREFIX} agent run --verbose`,
    argv: ["--verbose"],
    copy: vi.fn(),
    isSettingsSurface: false,
    isPreviewCurrent: vi.fn(() => true),
    ...over,
  };
}

beforeEach(() => {
  setAgentConfigRuntime({ key: "claude", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("copy launch command button", () => {
  test.for([
    {
      surface: "agent-launch-options",
      id: "agent-launch-options--copy-launch-command-button",
      isSettingsSurface: false,
    },
    {
      surface: "agent-settings",
      id: "agent-settings--copy-launch-command-button",
      isSettingsSurface: true,
    },
  ])("renders a labeled copy button in the $surface surface", ({ id, isSettingsSurface }) => {
    const node = CopyLaunchCommandButton({ input: buildInput({ isSettingsSurface }) });

    expect(calls(node, "id")).toEqual([[id]]);
    expect(calls(node, "px")).toEqual([[8]]);
    expect(calls(node, "h")).toEqual([[24]]);
    expect(calls(node, "rounded")).toEqual([[6]]);
    expect(calls(node, "items_center")).toHaveLength(1);
    expect(calls(node, "role")).toEqual([["button"]]);
    expect(calls(node, "accessibility_label")).toEqual([["Copy command"]]);
    expect(calls(node, "cursor_pointer")).toHaveLength(1);
    expect(calls(hovered(node) as never, "bg")).toEqual([[t.hover]]);
    expect(calls(node, "child")).toEqual([["Copy"]]);
  });

  test("only copies when the preview is current", () => {
    const input = buildInput();
    const { copy, isPreviewCurrent } = input;
    const node = CopyLaunchCommandButton({ input });

    clickRecorded(node);
    expect(copy).toHaveBeenCalledWith(`${APP_PREFIX} agent run --verbose`, expect.anything());

    (isPreviewCurrent as ReturnType<typeof vi.fn>).mockReturnValueOnce(false);
    clickRecorded(node);
    expect(copy).toHaveBeenCalledTimes(1);
  });
});
