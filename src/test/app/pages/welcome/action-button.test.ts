import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, child, clickRecorded, recordedElement } from "@/test/stubs/gpui-recording";
import WelcomeActionButton from "@/app/pages/welcome/WelcomeActionButton.herdr";
import {
  WELCOME_PAGE__ADD_PROJECT_BUTTON_ID,
  WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID,
} from "@/settings/definitions/ui-ids/welcome-page-ids";

const t = {
  border: "#333333",
  muted: "#222222",
  foreground: "#ffffff",
  canvas: "#000000",
} as const;

vi.mock("@/test/stubs/herdr.ts", () => ({
  theme: () => t,
}));

beforeEach(() => {
  setAgentConfigRuntime({ key: "welcome", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("welcome action button", () => {
  test.for([
    {
      name: "add project",
      id: WELCOME_PAGE__ADD_PROJECT_BUTTON_ID,
      icon: "folder-plus",
      label: "Add project",
    },
    {
      name: "create workspace",
      id: WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID,
      icon: "git-branch-plus",
      label: "Create workspace",
    },
  ])("renders an icon-plus-label action button: $name", ({ id, icon, label }) => {
    const onActivate = vi.fn();
    const node = WelcomeActionButton({ id, icon, label, onActivate });

    expect(calls(node, "id")).toEqual([[id]]);
    expect(calls(node, "role")).toEqual([["button"]]);
    expect(calls(node, "accessibility_label")).toEqual([[label]]);

    const content = child(node, (candidate) => calls(candidate, "gap").length > 0);
    const iconNode = child(content as never, (candidate) => candidate.name === "svg");
    expect(iconNode.name).toBe("svg");
    expect(atomicLabels(content)).toEqual([label]);

    clickRecorded(node);
    expect(onActivate).toHaveBeenCalledTimes(1);
  });
});

function atomicLabels(node: unknown): string[] {
  const entries = (node as { __node?: { c: [string, unknown[]][] } }).__node?.c ?? [];
  return entries.flatMap(([method, args]) =>
    method === "child" && typeof args[0] === "string" ? [args[0]] : [],
  );
}
