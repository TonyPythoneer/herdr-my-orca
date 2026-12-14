import { APP_PREFIX } from "@/settings/definitions/app";
import { afterEach, beforeEach, it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { handler } from "@/test/support/agent-config-test-host";
import {
  byId,
  calls,
  children,
  clickRecorded,
  hovered,
  type Builder,
} from "@/test/stubs/gpui-recording";

type WelcomePageState = {
  calls: unknown[];
  keys: Array<{ action: string; keys: string | number }> | undefined;
  spaces: Array<{ id: string }> | undefined;
  theme: Record<string, string | undefined>;
};
const state = vi.hoisted((): WelcomePageState => ({
  calls: [],
  keys: [],
  spaces: [],
  theme: { foreground: "#ffffff", muted: "#888888", border: "#333333", canvas: "#000000" },
}));

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return { View: class {}, div: () => recordedElement("div"), svg: () => recordedElement("svg") };
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    v_flex: () => recordedElement("v_flex"),
    h_flex: () => recordedElement("h_flex"),
    Button: { new: (id: string) => recordedElement("Button").id(id) },
  };
});
vi.mock("@/test/stubs/herdr.ts", () => ({
  theme: () => state.theme,
  run: (...args: unknown[]) => {
    state.calls.push(["run", ...args]);
  },
  openOverlay: (spec: unknown) => {
    state.calls.push(["open", spec]);
  },
  spaces: () => state.spaces,
  keys: () => state.keys,
  shared: () => undefined,
}));

import WelcomePage, { welcomePageModel } from "@/app/pages/welcome/WelcomePage.herdr";
import WelcomePageView from "@/app/pages/welcome/WelcomePageView.herdr";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import {
  WELCOME_PAGE__ADD_PROJECT_BUTTON_ID,
  WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID,
} from "@/settings/definitions/ui-ids/welcome-page-ids";

beforeEach(() => {
  setAgentConfigRuntime({ key: "welcome", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

function nodes(root: Builder): Builder[] {
  return [root, ...children(root).flatMap(nodes)];
}

function treeOf(value: unknown): Builder {
  assert.ok((value as { __node?: unknown } | null)?.__node);
  const tree = value as Builder;
  assert.deepEqual(duplicateRecordedIds(tree), []);
  return tree;
}

function argOf(node: Builder, name: string): unknown {
  const call = calls(node, name)[0];
  assert.ok(call, name);
  return call[0];
}

function callback(node: Builder, name: string) {
  const fn = handler(argOf(node, "id") as string, name);
  assert.ok(fn, name);
  return fn;
}

it("Add project opens the project admission menu and Create workspace opens the new menu", () => {
  assert.deepEqual(
    [WELCOME_PAGE__ADD_PROJECT_BUTTON_ID, WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID],
    ["welcome-page--add-project-button", "welcome-page--create-workspace-button"],
  );
  state.calls = [];
  const tree = treeOf(new WelcomePage().render());
  clickRecorded(byId(tree, WELCOME_PAGE__ADD_PROJECT_BUTTON_ID) as Builder);
  clickRecorded(byId(tree, WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID) as Builder);
  assert.deepEqual(state.calls, [
    [
      "open",
      {
        mod: `${APP_PREFIX}-workspace-settings`,
        kind: "popup",
        width: 240,
        height: 120,
        at: "pointer",
        props: { addProjectMenu: true },
      },
    ],
    ["open", { mod: `${APP_PREFIX}-new-tab-menu`, kind: "window", frame: "none", width: 288 }],
  ]);
});

it("renders shortcut caps in binding order with plus separators", () => {
  state.keys = [{ action: "space.new", keys: "Ctrl + Shift + N" }];
  state.spaces = [{ id: "s" }];
  const tree = treeOf(new WelcomePage().render());
  const labels = nodes(tree).flatMap((node) =>
    calls(node, "child").flatMap(([value]) => (typeof value === "string" ? [value] : [])),
  );
  assert.deepEqual(labels.slice(labels.lastIndexOf("Create workspace")), [
    "Create workspace",
    "Ctrl",
    "+",
    "Shift",
    "+",
    "N",
    "Move up workspace",
    "Move down workspace",
  ]);
});

it("passes theme tokens through unchanged when missing or not #-prefixed", () => {
  const previous = state.theme;
  state.theme = { foreground: "rgb(1, 2, 3)", muted: "", border: "transparent", canvas: undefined };
  state.spaces = [];
  const tree = treeOf(new WelcomePage().render());
  state.theme = previous;
  assert.equal(
    argOf(byId(tree, WELCOME_PAGE__ADD_PROJECT_BUTTON_ID) as Builder, "border_color"),
    "transparent",
  );
  assert.equal(
    argOf(byId(tree, WELCOME_PAGE__ADD_PROJECT_BUTTON_ID) as Builder, "text_color"),
    "rgb(1, 2, 3)",
  );
  assert.deepEqual(
    calls(tree, "bg").filter(([value]) => value !== undefined),
    [],
  );
  assert.ok(nodes(tree).some((n) => calls(n, "text_color").some(([value]) => value === "")));
});

it("treats missing keys and projects as empty, like legacy", () => {
  const previous = { keys: state.keys, spaces: state.spaces };
  state.keys = undefined;
  state.spaces = undefined;
  const tree = treeOf(new WelcomePage().render());
  Object.assign(state, previous);
  assert.ok(
    nodes(tree).some((n) =>
      calls(n, "child").some(([value]) => value === "Add a project to get started."),
    ),
  );
  assert.ok(nodes(tree).every((n) => calls(n, "child").every(([value]) => value !== "+")));
});

it("button hover paints the legacy hover background", () => {
  const tree = treeOf(new WelcomePage().render());
  const style = hovered(byId(tree, WELCOME_PAGE__ADD_PROJECT_BUTTON_ID) as Builder);
  assert.ok(style);
  assert.equal(argOf(style, "bg"), "#f0f0f01f");
});

it.each([
  { hasProjects: true, text: "Select a project from the sidebar to begin." },
  { hasProjects: false, text: "Add a project to get started." },
])(
  "the welcome view renders from an injected model: hasProjects $hasProjects",
  ({ hasProjects, text }) => {
    const view = WelcomePageView({ model: { ...welcomePageModel(), hasProjects } });
    assert.ok(nodes(view).some((n) => calls(n, "child").some(([value]) => value === text)));
  },
);
