import { APP_PREFIX } from "../../../../config/definitions/app.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { handler } from "../../../support/agent-config-test-host.js";
import {
  copyLaunchCommandButton,
  type LaunchCommandPreviewInput,
} from "../../../../declarative-ui/definitions/agent-launch/command-preview";

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };

function nodeOf(element: unknown): Rec {
  return (element as { __node: Rec }).__node;
}

function callOf(node: Rec, name: string): [string, unknown[]] | undefined {
  return node.c.find(([call]) => call === name);
}

function hoverOf(node: Rec): [string, unknown[]][] {
  const inner = node.c.find(([call]) => call === "hover")?.[1] as Rec | undefined;
  return inner ? inner.c : [];
}

const t = {
  foreground: "#111111",
  muted: "#222222",
  hover: "#333333",
} as const;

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
  it("renders a labeled copy button in the agent-launch-options surface", () => {
    const node = nodeOf(copyLaunchCommandButton(t, buildInput()));

    expect(callOf(node, "id")?.[1]).toEqual(["agent-launch-options--copy-launch-command-button"]);
    expect(callOf(node, "px")?.[1]).toEqual([8]);
    expect(callOf(node, "h")?.[1]).toEqual([24]);
    expect(callOf(node, "rounded")?.[1]).toEqual([6]);
    expect(callOf(node, "flex")).toBeDefined();
    expect(callOf(node, "items_center")).toBeDefined();
    expect(callOf(node, "role")?.[1]).toEqual(["button"]);
    expect(callOf(node, "accessibility_label")?.[1]).toEqual(["Copy command"]);
    expect(callOf(node, "cursor_pointer")).toBeDefined();
    expect(hoverOf(node)).toEqual([["bg", [t.hover]]]);
    expect(callOf(node, "child")?.[1]).toEqual(["Copy"]);
  });

  it("uses the agent-settings id on the settings surface", () => {
    const node = nodeOf(copyLaunchCommandButton(t, buildInput({ isSettingsSurface: true })));

    expect(callOf(node, "id")?.[1]).toEqual(["agent-settings--copy-launch-command-button"]);
  });

  it("only copies when the preview is current", () => {
    const input = buildInput();
    const { copy, isPreviewCurrent } = input;
    const node = nodeOf(copyLaunchCommandButton(t, input));
    const id = callOf(node, "id")?.[1][0];
    const press = handler(id, "on_click");
    expect(typeof press).toBe("function");

    press({}, { notify: () => undefined });
    expect(copy).toHaveBeenCalledWith(`${APP_PREFIX} agent run --verbose`, expect.anything());

    (isPreviewCurrent as ReturnType<typeof vi.fn>).mockReturnValueOnce(false);
    press({}, { notify: () => undefined });
    expect(copy).toHaveBeenCalledTimes(1);
  });
});
