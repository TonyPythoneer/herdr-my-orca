import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { recordedElement } from "@/test/stubs/gpui-recording";
import { APP_PREFIX } from "@/settings/definitions/app";
import {
  FLOATING_WORKSPACE_TOGGLE__BUTTON_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_HIDE_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_LOCATION_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_RESET_ID,
  FLOATING_WORKSPACE_TOGGLE__TOOLTIP_ID,
} from "@/settings/definitions/ui-ids/floating-workspace-toggle-ids";
import FloatingWorkspaceButton, {
  FLOATING_WORKSPACE_MENU_COPY,
} from "@/app/components/footer/floating-workspace/FloatingWorkspaceButton.herdr";
import { FLOATING_WORKSPACE_TOGGLE_COPY } from "@/app/components/footer/floating-workspace/floating-workspace-toggle";
import FloatingWorkspace from "@/app/components/floating/FloatingWorkspace.herdr";
import { handler, resetHost, treeOf, world } from "@/test/app/components/footer/status-bar/host";

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit({
    PathBuilder: { fill: () => ({ add_polygon: (points: unknown) => ({ build: () => points }) }) },
  }),
);
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { gpuiBase } = await import("@/test/app/components/footer/status-bar/host");
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return gpuiBase({ HoverCard: { new: (id: string) => recordedElement("HoverCard", id) } });
});
vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr({
    layout: () =>
      (globalThis as { __herdrLayout?: () => unknown }).__herdrLayout?.() ?? {
        id: "root",
        children: [{ id: "bottom-floating-workspace", hidden: false }],
      },

    agents: () => [],
  }),
);

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal("window", {
    viewport_size: () => ({ width: 800, height: 600 }),
    paint_path: (path: unknown) => recordedElement("paint_path", path),
  });
});

const menuCopyRows = [
  ["moveToFloating", "Move to Floating Button"],
  ["moveToStatus", "Move to Status Bar"],
  ["reset", "Reset position/size"],
  ["hide", "Hide Floating Workspace"],
] as const;

const toggleCopyRows = [
  ["show", "Show Floating Workspace"],
  ["minimize", "Minimize Floating Workspace"],
  ["newActivity", ", new activity"],
] as const;

test.for(toggleCopyRows)("floating workspace toggle copy %s is exact", ([key, expected]) =>
  assert.equal(FLOATING_WORKSPACE_TOGGLE_COPY[key], expected),
);

test.for(menuCopyRows)("floating workspace menu copy %s is exact", ([key, expected]) =>
  assert.equal(FLOATING_WORKSPACE_MENU_COPY[key], expected),
);

test("floating workspace toggle preserves open, attention and shortcut labels", () => {
  resetHost();
  world.shared = { [`${APP_PREFIX}-floating-workspace.state`]: { kind: "attention" } };
  world.keys = [
    { section: "", action: `${APP_PREFIX}-floating-workspace.toggle`, keys: "ctrl-alt-a" },
  ];
  const view = new FloatingWorkspaceButton();
  const bar = treeOf(view.render());
  assert.ok(bar.includes("Show Floating Workspace, new activity"));
  const tip = bar.slice(bar.indexOf(FLOATING_WORKSPACE_TOGGLE__TOOLTIP_ID));
  assert.ok(["⌃", "⌥", "A"].every((key) => tip.includes(`"${key}"`)));
  assert.ok(!bar.includes("ctrl-alt-a"));
  assert.ok(bar.includes("#f59e0b"));
  assert.ok(bar.includes(FLOATING_WORKSPACE_TOGGLE__TOOLTIP_ID));
  assert.ok(bar.includes('["role",["button"]]'));
  assert.ok(bar.includes("paint_path"));
  handler("on_click", FLOATING_WORKSPACE_TOGGLE__BUTTON_ID)?.();
  assert.deepEqual(world.runs.at(-1), [`${APP_PREFIX}-floating-workspace.toggle`, undefined]);

  world.shared = { [`${APP_PREFIX}-floating-workspace.state`]: { kind: "open" } };
  world.keys = [];
  assert.ok(treeOf(view.render()).includes("Minimize Floating Workspace"));
});

test("idle floating workspace toggle omits the shortcut key caps", () => {
  resetHost();
  const bar = treeOf(new FloatingWorkspaceButton().render());
  assert.ok(bar.startsWith('{"n":"h_flex","a":[],"c":[["size_full",[]],["items_center",[]],'));
  assert.ok(bar.includes("Show Floating Workspace"));
  assert.ok(!bar.includes("#a1a1aa"));
});

test("right-click opens the dedicated floating-workspace menu route", () => {
  resetHost();
  const event = {
    position: { x: 700, y: 580 },
    bounds: { x: 700, y: 580, width: 20, height: 20 },
  };
  new FloatingWorkspaceButton().render();
  let stopped = false;
  handler("on_mouse_down", FLOATING_WORKSPACE_TOGGLE__BUTTON_ID)?.(event, {
    stop_propagation: () => {
      stopped = true;
    },
  });
  const open = world.runs.find(([name]) => name === "openOverlay")?.[1] as
    | Record<string, unknown>
    | undefined;
  assert.equal(stopped, true);
  assert.equal(open?.mod, APP_PREFIX);
  assert.equal(open?.key, "floating-workspace-menu");
  assert.deepEqual(open?.props, {
    role: `${APP_PREFIX}-bottom-floating-workspace`,
    route: "floating-workspace-menu",
  });
  assert.deepEqual(open?.at, { x: 568, y: 448 });
});

test("menu renders the location action first and exposes reset and hide actions", () => {
  resetHost();
  vi.stubGlobal("__herdrLayout", () => ({
    id: "root",
    children: [{ id: "bottom-floating-workspace", hidden: true }],
  }));
  world.props = { route: "floating-workspace-menu", overlay: "native-popup-2" };
  const view = new FloatingWorkspaceButton();
  view.init();
  const tree = treeOf(view.render());
  assert.ok(tree.includes(FLOATING_WORKSPACE_TOGGLE__MENU_ID));
  for (const id of [
    FLOATING_WORKSPACE_TOGGLE__MENU_LOCATION_ID,
    FLOATING_WORKSPACE_TOGGLE__MENU_RESET_ID,
    FLOATING_WORKSPACE_TOGGLE__MENU_HIDE_ID,
  ])
    assert.ok(tree.includes(id), id);
  assert.ok(tree.indexOf("Move to Status Bar") < tree.indexOf("Reset position/size"));
  assert.ok(tree.indexOf("Reset position/size") < tree.indexOf("Hide Floating Workspace"));
});

test("menu location action shows the status-bar segment and closes the menu", () => {
  resetHost();
  vi.stubGlobal("__herdrLayout", () => ({
    id: "root",
    children: [{ id: "bottom-floating-workspace", hidden: true }],
  }));
  new FloatingWorkspaceButton().render();
  handler("on_mouse_down", FLOATING_WORKSPACE_TOGGLE__BUTTON_ID)?.(
    {
      position: { x: 700, y: 580 },
      bounds: { x: 700, y: 580, width: 20, height: 20 },
    },
    { stop_propagation: () => undefined },
  );
  world.props = { route: "floating-workspace-menu", overlay: "native-popup-2" };
  const view = new FloatingWorkspaceButton();
  view.init();
  view.render();
  handler("on_click", FLOATING_WORKSPACE_TOGGLE__MENU_LOCATION_ID)?.();
  assert.ok(
    world.runs.some(
      ([name, args]) => name === "layout.show" && args?.id === "bottom-floating-workspace",
    ),
  );
  assert.deepEqual(world.runs.at(-1), ["closeOverlay", { id: "native-popup-2" }]);
});

test("menu location action hides the status-bar segment to move the trigger to floating button", () => {
  resetHost();
  vi.stubGlobal("__herdrLayout", () => ({
    id: "root",
    children: [{ id: "bottom-floating-workspace", hidden: false }],
  }));
  new FloatingWorkspaceButton().render();
  handler("on_mouse_down", FLOATING_WORKSPACE_TOGGLE__BUTTON_ID)?.(
    {
      position: { x: 700, y: 580 },
      bounds: { x: 700, y: 580, width: 20, height: 20 },
    },
    { stop_propagation: () => undefined },
  );
  world.props = { route: "floating-workspace-menu", overlay: "native-popup-2" };
  const menu = new FloatingWorkspaceButton();
  menu.init();
  menu.render();
  handler("on_click", FLOATING_WORKSPACE_TOGGLE__MENU_LOCATION_ID)?.();
  assert.ok(
    world.runs.some(
      ([name, args]) => name === "layout.hide" && args?.id === "bottom-floating-workspace",
    ),
  );
  vi.stubGlobal("__herdrLayout", () => ({
    id: "root",
    children: [{ id: "bottom-floating-workspace", hidden: true }],
  }));
  assert.ok(
    treeOf(new FloatingWorkspace().render()).includes(FLOATING_WORKSPACE_TOGGLE__BUTTON_ID),
  );
});

test("reset clears saved workspace geometry and hide closes the panel", () => {
  resetHost();
  vi.stubGlobal("__herdrLayout", () => ({
    id: "root",
    children: [{ id: "bottom-floating-workspace", hidden: false }],
  }));
  world.props = { route: "floating-workspace-menu", overlay: "native-popup-2" };
  const view = new FloatingWorkspaceButton();
  view.init();
  view.render();
  handler("on_click", FLOATING_WORKSPACE_TOGGLE__MENU_RESET_ID)?.();
  assert.equal(world.shared[`${APP_PREFIX}-floating-workspace.layout`], null);
  world.shared[`${APP_PREFIX}-floating-workspace.state`] = { kind: "open" };
  handler("on_click", FLOATING_WORKSPACE_TOGGLE__MENU_HIDE_ID)?.();
  assert.deepEqual(world.shared[`${APP_PREFIX}-floating-workspace.state`], { kind: "hidden" });
  assert.ok(world.runs.some(([name]) => name === `${APP_PREFIX}-floating-workspace.toggle`));
});

test("floating-button location renders the same accessible toggle only while the slot is hidden", () => {
  resetHost();
  vi.stubGlobal("__herdrLayout", () => ({
    id: "root",
    children: [{ id: "bottom-floating-workspace", hidden: true }],
  }));
  const view = new FloatingWorkspace();
  const tree = treeOf(view.render());
  assert.ok(tree.includes(FLOATING_WORKSPACE_TOGGLE__BUTTON_ID));
  assert.ok(tree.includes("Show Floating Workspace"));
  assert.ok(tree.includes("paint_path"));
  handler("on_click", FLOATING_WORKSPACE_TOGGLE__BUTTON_ID)?.();
  assert.ok(world.runs.some(([name]) => name === `${APP_PREFIX}-floating-workspace.toggle`));

  vi.stubGlobal("__herdrLayout", () => ({
    id: "root",
    children: [{ id: "bottom-floating-workspace", hidden: false }],
  }));
  assert.ok(!treeOf(view.render()).includes(FLOATING_WORKSPACE_TOGGLE__BUTTON_ID));
});

test("hiding the status-bar toggle keeps a painted slot that still carries the edge padding", () => {
  resetHost();
  world.shared = { [`${APP_PREFIX}-floating-workspace.state`]: { kind: "hidden" } };
  const bar = treeOf(new FloatingWorkspaceButton().render());
  assert.ok(!bar.includes(FLOATING_WORKSPACE_TOGGLE__BUTTON_ID));
  assert.ok(bar.includes('["border_t",[1]]'));
  assert.deepEqual(
    world.runs.filter(([command]) => command === "layout.resize"),
    [
      ["layout.resize", { id: "bottom-floating-workspace", px: 12 }],
      ["layout.resize", { id: "right-region", px: 148 }],
    ],
  );
});

test.for([
  [{ [`${APP_PREFIX}-floating-workspace.hidden`]: true }, false],
  [
    {
      [`${APP_PREFIX}-floating-workspace.hidden`]: true,
      [`${APP_PREFIX}-floating-workspace.open`]: true,
      [`${APP_PREFIX}-floating-workspace.attention`]: true,
    },
    false,
  ],
  [
    {
      [`${APP_PREFIX}-floating-workspace.open`]: true,
      [`${APP_PREFIX}-floating-workspace.attention`]: true,
    },
    true,
  ],
  [{ [`${APP_PREFIX}-floating-workspace.attention`]: true }, true],
  [{ [`${APP_PREFIX}-floating-workspace.open`]: false }, true],
] as const)("legacy floating-workspace keys seed the toggle button %j", ([sharedSeed, visible]) => {
  resetHost();
  world.shared = { ...sharedSeed };
  const bar = treeOf(new FloatingWorkspaceButton().render());
  assert.equal(bar.includes(FLOATING_WORKSPACE_TOGGLE__BUTTON_ID), visible);
});
