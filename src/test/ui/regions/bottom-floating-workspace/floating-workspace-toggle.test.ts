import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { recordedElement } from "../../../stubs/gpui-recording.js";
import { APP_PREFIX } from "../../../../config/definitions/app.js";
import {
  FLOATING_WORKSPACE_TOGGLE__BUTTON_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_HIDE_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_LOCATION_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_ID,
  FLOATING_WORKSPACE_TOGGLE__MENU_RESET_ID,
  FLOATING_WORKSPACE_TOGGLE__TOOLTIP_ID,
} from "../../../../config/definitions/ui-ids/floating-workspace-toggle-ids.js";
import BottomFloatingWorkspace, {
  FLOATING_WORKSPACE_MENU_COPY,
} from "../../../../ui/regions/bottom-floating-workspace/native-bottom-floating-workspace.js";
import { FLOATING_WORKSPACE_TOGGLE_COPY } from "../../../../ui/regions/bottom-floating-workspace/floating-workspace-toggle.js";
import FloatingWorkspace from "../../../../ui/overlays/floating-workspace/native-floating-workspace.js";
import { handler, resetHost, treeOf, world } from "../bottom-status-bar/host.js";

vi.mock("../../../stubs/gpui-kit.ts", async () =>
  (await import("../bottom-status-bar/host.js")).gpuiKit({
    PathBuilder: { fill: () => ({ add_polygon: (points: unknown) => ({ build: () => points }) }) },
  }),
);
vi.mock("../../../stubs/gpui-base.ts", async () => {
  const { gpuiBase } = await import("../bottom-status-bar/host.js");
  const { recordedElement } = await import("../../../stubs/gpui-recording.js");
  return gpuiBase({ HoverCard: { new: (id: string) => recordedElement("HoverCard", id) } });
});
vi.mock("../../../stubs/herdr.ts", async () =>
  (await import("../bottom-status-bar/host.js")).herdr({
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
  world.shared = { [`${APP_PREFIX}-floating-workspace.attention`]: true };
  world.keys = [
    { section: "", action: `${APP_PREFIX}-floating-workspace.toggle`, keys: "ctrl-alt-a" },
  ];
  const view = new BottomFloatingWorkspace();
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

  world.shared = { [`${APP_PREFIX}-floating-workspace.open`]: true };
  world.keys = [];
  assert.ok(treeOf(view.render()).includes("Minimize Floating Workspace"));
});

test("idle floating workspace toggle omits the shortcut key caps", () => {
  resetHost();
  const bar = treeOf(new BottomFloatingWorkspace().render());
  assert.ok(bar.includes("Show Floating Workspace"));
  assert.ok(!bar.includes("#a1a1aa"));
});

test("right-click opens the dedicated floating-workspace menu route", () => {
  resetHost();
  const event = {
    position: { x: 700, y: 580 },
    bounds: { x: 700, y: 580, width: 20, height: 20 },
  };
  new BottomFloatingWorkspace().render();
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
  const view = new BottomFloatingWorkspace();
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
  new BottomFloatingWorkspace().render();
  handler("on_mouse_down", FLOATING_WORKSPACE_TOGGLE__BUTTON_ID)?.(
    {
      position: { x: 700, y: 580 },
      bounds: { x: 700, y: 580, width: 20, height: 20 },
    },
    { stop_propagation: () => undefined },
  );
  world.props = { route: "floating-workspace-menu", overlay: "native-popup-2" };
  const view = new BottomFloatingWorkspace();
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
  new BottomFloatingWorkspace().render();
  handler("on_mouse_down", FLOATING_WORKSPACE_TOGGLE__BUTTON_ID)?.(
    {
      position: { x: 700, y: 580 },
      bounds: { x: 700, y: 580, width: 20, height: 20 },
    },
    { stop_propagation: () => undefined },
  );
  world.props = { route: "floating-workspace-menu", overlay: "native-popup-2" };
  const menu = new BottomFloatingWorkspace();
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
  const view = new BottomFloatingWorkspace();
  view.init();
  view.render();
  handler("on_click", FLOATING_WORKSPACE_TOGGLE__MENU_RESET_ID)?.();
  assert.equal(world.shared[`${APP_PREFIX}-floating-workspace.layout`], null);
  world.shared[`${APP_PREFIX}-floating-workspace.open`] = true;
  handler("on_click", FLOATING_WORKSPACE_TOGGLE__MENU_HIDE_ID)?.();
  assert.equal(world.shared[`${APP_PREFIX}-floating-workspace.hidden`], true);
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
  world.shared = { [`${APP_PREFIX}-floating-workspace.hidden`]: true };
  const bar = treeOf(new BottomFloatingWorkspace().render());
  assert.ok(!bar.includes(FLOATING_WORKSPACE_TOGGLE__BUTTON_ID));
  assert.ok(bar.includes('["border_t",[1]]'));
  assert.deepEqual(
    world.runs.filter(([command]) => command === "layout.resize"),
    [["layout.resize", { id: "bottom-floating-workspace", px: 12 }]],
  );
});
