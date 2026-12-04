import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import { PROVIDER_ORDER } from "../../../../config/definitions/status-bar-provider-logo-icons.js";
import {
  BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY,
} from "../../../../config/definitions/bottom-status-bar-state.js";
import {
  BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_TOGGLE_ID_PREFIX,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_TOGGLE_ID_PREFIX,
} from "../../../../config/definitions/ui-ids/bottom-status-bar-ids.js";
import {
  footerVisibilityMenu,
  openVisibilityMenu,
} from "../../../../declarative-ui/definitions/bottom-status-bar/footer-visibility-menu.js";
import {
  fakeCx,
  handler,
  resetHost,
  treeOf,
  world,
} from "../../../declarative-ui/definitions/bottom-status-bar/host.js";

vi.mock("gpui-kit", async () =>
  (await import("../../../declarative-ui/definitions/bottom-status-bar/host.js")).gpuiKit(),
);
vi.mock("gpui-base", async () =>
  (await import("../../../declarative-ui/definitions/bottom-status-bar/host.js")).gpuiBase(),
);
vi.mock("herdr", async () =>
  (await import("../../../declarative-ui/definitions/bottom-status-bar/host.js")).herdr({
    closeOverlay: (id: string) => {
      world.runs.push(["closeOverlay", { id }]);
    },
  }),
);

afterEach(() => vi.unstubAllGlobals());

test("visibility menu lists ordered providers and persists provider and segment choices", () => {
  resetHost({ theme: { ...world.theme, popover: "#171717" } });
  world.shared[BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY] = { codex: false };
  const tree = treeOf(footerVisibilityMenu("menu-1"));
  assert.ok(tree.includes('["tab_index",[0]]'));
  for (const provider of PROVIDER_ORDER)
    assert.ok(tree.includes(`${BOTTOM_STATUS_BAR__USAGE_VISIBILITY_TOGGLE_ID_PREFIX}${provider}`));
  assert.ok(
    tree.indexOf(`${BOTTOM_STATUS_BAR__USAGE_VISIBILITY_TOGGLE_ID_PREFIX}antigravity`) <
      tree.indexOf(`${BOTTOM_STATUS_BAR__USAGE_VISIBILITY_TOGGLE_ID_PREFIX}claude`),
  );
  assert.ok(tree.includes("Claude Usage"));
  assert.ok(tree.includes("Codex Usage"));
  assert.ok(tree.includes("Resource Manager"));
  assert.ok(tree.includes("Ports"));

  handler("on_click", `${BOTTOM_STATUS_BAR__USAGE_VISIBILITY_TOGGLE_ID_PREFIX}codex`)?.();
  assert.deepEqual(world.shared[BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY], { codex: true });
  handler("on_click", `${BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_TOGGLE_ID_PREFIX}ports`)?.();
  assert.deepEqual(world.shared[BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY], { ports: false });
  assert.deepEqual(world.runs, [
    ["closeOverlay", { id: "menu-1" }],
    ["closeOverlay", { id: "menu-1" }],
  ]);
});

test("visibility menu opens above the requested point with its frozen route payload", () => {
  resetHost();
  vi.stubGlobal("window", { viewport_size: () => ({ width: 1280, height: 800 }) });
  openVisibilityMenu({ x: 240, y: 500 });
  assert.deepEqual(world.runs, [
    [
      "openOverlay",
      {
        mod: "orca-bottom-status-bar",
        kind: "popup",
        key: "visibility-menu",
        width: 224,
        height: 316,
        at: { x: 240, y: 176 },
        props: { route: "visibility-menu", at: { x: 240, y: 500 } },
      },
    ],
  ]);
});

test("visibility menu clamps to the viewport at its bottom-right edge", () => {
  resetHost();
  vi.stubGlobal("window", { viewport_size: () => ({ width: 1000, height: 800 }) });
  openVisibilityMenu({ x: 990, y: 790 });
  assert.deepEqual(world.runs[0]?.[1], {
    mod: "orca-bottom-status-bar",
    kind: "popup",
    key: "visibility-menu",
    width: 224,
    height: 316,
    at: { x: 768, y: 452 },
    props: { route: "visibility-menu", at: { x: 990, y: 790 } },
  });
});

test.each(["enter", "space"])("visibility toggles support %s activation", (key) => {
  resetHost();
  treeOf(footerVisibilityMenu("menu-2"));
  const id = `${BOTTOM_STATUS_BAR__USAGE_VISIBILITY_TOGGLE_ID_PREFIX}claude`;
  const activate = handler("on_key_down", id);
  assert.ok(activate);
  activate({ key }, fakeCx());
  assert.deepEqual(world.shared[BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY], { claude: false });
  assert.deepEqual(world.runs, [["closeOverlay", { id: "menu-2" }]]);
});
