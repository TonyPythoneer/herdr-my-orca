import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { handler } from "../../../support/agent-config-test-host.js";
import { actionButton } from "../../../../declarative-ui/definitions/welcome-page/native-welcome-page";
import {
  WELCOME_PAGE__ADD_PROJECT_BUTTON_ID,
  WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID,
} from "../../../../config/definitions/ui-ids/welcome-page-ids.js";

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };

function nodeOf(element: unknown): Rec {
  return (element as { __node: Rec }).__node;
}

function callOf(node: Rec, name: string): [string, unknown[]] | undefined {
  return node.c.find(([call]) => call === name);
}

function callsOf(node: Rec, name: string): [string, unknown[]][] {
  return node.c.filter(([call]) => call === name);
}

function hoverOf(node: Rec): [string, unknown[]][] {
  const inner = node.c.find(([call]) => call === "hover")?.[1] as Rec | undefined;
  return inner ? inner.c : [];
}

const t = {
  border: "#333333",
  muted: "#222222",
  foreground: "#ffffff",
  canvas: "#000000",
} as const;

const BUTTON_BACKGROUND = "#f0f0f012";
const BUTTON_HOVER_BACKGROUND = "#f0f0f01f";

beforeEach(() => {
  setAgentConfigRuntime({ key: "welcome", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("welcome action button", () => {
  it("renders an icon-plus-label action button", () => {
    const onClick = () => undefined;
    const node = nodeOf(
      actionButton(
        {
          id: WELCOME_PAGE__ADD_PROJECT_BUTTON_ID,
          icon: "folder-plus",
          label: "Add project",
          onActivate: onClick,
        },
        t,
      ),
    );

    expect(node.c.map(([call]) => call)).toEqual([
      "id",
      "h",
      "px",
      "flex_none",
      "flex",
      "items_center",
      "justify_center",
      "rounded",
      "text_size",
      "text_color",
      "font_medium",
      "bg",
      "border_1",
      "border_color",
      "role",
      "accessibility_label",
      "cursor_pointer",
      "on_click",
      "hover",
      "child",
    ]);
    expect(callOf(node, "id")?.[1]).toEqual([WELCOME_PAGE__ADD_PROJECT_BUTTON_ID]);
    expect(callOf(node, "flex_none")).toBeDefined();
    expect(callOf(node, "h")?.[1]).toEqual([36]);
    expect(callOf(node, "px")?.[1]).toEqual([16]);
    expect(callOf(node, "items_center")).toBeDefined();
    expect(callOf(node, "rounded")?.[1]).toEqual([6]);
    expect(callOf(node, "border_1")).toBeDefined();
    expect(callOf(node, "border_color")?.[1]).toEqual([t.border]);
    expect(callOf(node, "bg")?.[1]).toEqual([BUTTON_BACKGROUND]);
    expect(callOf(node, "text_size")?.[1]).toEqual([14]);
    expect(callOf(node, "font_medium")).toBeDefined();
    expect(callOf(node, "text_color")?.[1]).toEqual([t.foreground]);
    expect(callOf(node, "cursor_pointer")).toBeDefined();
    expect(callOf(node, "role")?.[1]).toEqual(["button"]);
    expect(callOf(node, "accessibility_label")?.[1]).toEqual(["Add project"]);
    expect(hoverOf(node)).toEqual([["bg", [BUTTON_HOVER_BACKGROUND]]]);
    expect(callOf(node, "on_click")).toBeDefined();
    expect(handler(WELCOME_PAGE__ADD_PROJECT_BUTTON_ID, "on_click")).toBe(onClick);

    const children = callsOf(node, "child");
    expect(children).toHaveLength(1);
    const content = children[0][1][0] as Rec;
    expect(callOf(content, "gap")?.[1]).toEqual([6]);
    const [iconChild, labelChild] = callsOf(content, "child");
    expect((iconChild[1][0] as Rec).n).toBe("svg");
    expect(callOf(iconChild[1][0] as Rec, "size")?.[1]).toEqual([14]);
    expect(callOf(iconChild[1][0] as Rec, "flex_none")).toBeDefined();
    expect(labelChild[1][0]).toBe("Add project");
  });

  it("keeps the create-workspace action on its own id and activation", () => {
    const onActivate = () => undefined;
    const node = nodeOf(
      actionButton(
        {
          id: WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID,
          icon: "git-branch-plus",
          label: "Create workspace",
          onActivate,
        },
        t,
      ),
    );

    expect(callOf(node, "id")?.[1]).toEqual([WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID]);
    expect(callOf(node, "accessibility_label")?.[1]).toEqual(["Create workspace"]);
    expect(handler(WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID, "on_click")).toBe(onActivate);
  });
});
