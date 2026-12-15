import {
  AppUpdatePopover,
  ATTENTION_COPY,
} from "@/app/components/footer/attention/attention-popover";
import AgentsAndUpdatesButton from "@/app/components/footer/attention/AgentsAndUpdatesButton.herdr";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { recordedElement } from "@/test/stubs/gpui-recording";
import { agentConfigRuntime } from "@/test/support/agent-config-runtime";
import {
  ATTENTION__APP_UPDATE_ID,
  ATTENTION__LIST_ID,
  ATTENTION__PILL_ID,
  ATTENTION__PILL_TOOLTIP_ID,
} from "@/settings/definitions/ui-ids/attention-ids";
import { handler, resetHost, treeOf, world } from "@/test/app/components/footer/status-bar/host";

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit(),
);
vi.mock("@/test/stubs/gpui-base.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiBase(),
);
vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr(),
);

beforeEach(() => {
  vi.stubGlobal("window", { paint_path: () => recordedElement("tooltip-arrow") });
});
afterEach(() => vi.unstubAllGlobals());

const copyRows = [
  ["updates", "Updates"],
  ["app", "Orca"],
  ["appReady", "Update ready"],
  ["open", "Open"],
  ["updatesOne", "{{count}} update"],
  ["updatesMany", "{{count}} updates"],
  ["appReadyVersion", "Orca v{{value0}} ready to install"],
  ["popoverLabel", "Updates"],
] as const;

test.for(copyRows)("attention copy %s is exact", ([key, expected]) => {
  assert.equal(ATTENTION_COPY[key], expected);
});

test.each([
  { app: null, count: "" },
  { app: "0.9.1", count: "1 update" },
])("pill shows only Herdr app readiness", ({ app, count }) => {
  resetHost();
  world.updates = { core: {}, app: { ready: app, version: "0.9.0", updates: Boolean(app) } };
  const tree = treeOf(new AgentsAndUpdatesButton().render());
  if (!count) assert.doesNotMatch(tree, new RegExp(ATTENTION__PILL_ID));
  else assert.match(tree, new RegExp(count.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("stale CLI update state no longer shows CLI notices", async () => {
  resetHost();
  world.shared["orca-bottom-status-bar.cli-updates"] = [
    { agent: "claude", installed: "2.1.345", latest: "2.1.347" },
  ];
  world.updates = { core: {}, app: { ready: null, version: "0.9.0", updates: false } };
  assert.doesNotMatch(
    treeOf(new AgentsAndUpdatesButton().render()),
    new RegExp(ATTENTION__PILL_ID),
  );
  const tree = treeOf(new AppUpdatePopover("attention-list").render());
  await Promise.resolve();
  assert.ok(!tree.includes("CLIs"));
  assert.ok(!tree.includes("attention--cli-update-button-"));
  assert.ok(!tree.includes(ATTENTION__APP_UPDATE_ID));
});

test.each([
  { ready: null, updates: false },
  { ready: "0.9.1", updates: true },
])(
  "the attention list shows the app update section only when ready",
  async ({ ready, updates }) => {
    resetHost();
    world.updates = { core: {}, app: { ready, version: "0.9.0", updates: Boolean(ready) } };
    const tree = treeOf(new AppUpdatePopover("attention-list").render());
    await Promise.resolve();
    assert.equal(tree.includes('"Updates"'), updates);
    assert.equal(tree.includes(ATTENTION__APP_UPDATE_ID), updates);
    assert.ok(!tree.includes("CLIs"));
    assert.ok(!tree.includes("attention--cli-update-button-"));
  },
);

test("opening the pill opens the popover and the app notice opens Herdr updates", () => {
  resetHost();
  world.updates = { core: {}, app: { ready: "0.9.1", version: "0.9.0", updates: true } };
  const view = new AgentsAndUpdatesButton();
  const closedPill = treeOf(view.render());
  assert.ok(closedPill.includes(ATTENTION__PILL_TOOLTIP_ID));
  assert.ok(closedPill.includes("tooltip-arrow"));
  assert.ok(!closedPill.includes('["text_color",["#121212"]]'));
  const mouseDown = agentConfigRuntime()?.handlers.find(
    ([name, , id]) => name === "on_mouse_down" && id === ATTENTION__PILL_ID,
  );
  mouseDown?.[1]({
    position: { x: 400, y: 760 },
    bounds: { x: 400, y: 760, width: 20, height: 20 },
  });
  const pill = handler("on_click", ATTENTION__PILL_ID);
  assert.ok(pill);
  pill({ position: { x: 400, y: 760 }, bounds: { x: 400, y: 760, width: 20, height: 20 } });
  assert.ok(
    !world.runs.some(([command]) => command === "orca-bottom-status-bar.check-cli-updates"),
  );
  const overlay = world.runs.find(([command]) => command === "openOverlay")?.[1];

  assert.equal(overlay?.width, 320);
  assert.equal(overlay?.frame, "none");
  assert.deepEqual(overlay?.at, { x: 420 - 320, y: 8 });
  assert.equal(overlay?.height, 760);
  assert.equal(overlay?.key, "attention-list");
  assert.deepEqual(overlay?.props, { route: "attention-list", panelWidth: 320, panelHeight: 760 });
  const popover = new AgentsAndUpdatesButton();
  world.props = { route: "attention-list", overlay: "native-popup-3" };
  popover.init();
  assert.ok(treeOf(view.render()).includes('["text_color",["#121212"]]'));
  const tree = treeOf(popover.render());
  assert.match(tree, /Orca v0\.9\.1 ready to install/);
  assert.match(tree, /"Update ready"/);
  assert.match(tree, /"Open"/);
  const open = handler("on_click", ATTENTION__APP_UPDATE_ID);
  assert.ok(open);
  open();
  assert.deepEqual(world.runs.slice(-2), [
    ["closeOverlay", { id: "native-popup-3" }],
    ["app.settings", { section: "updates" }],
  ]);
  popover.close();
  assert.ok(!treeOf(view.render()).includes('["text_color",["#121212"]]'));
});

test.each([
  { ready: null, closes: true },
  { ready: "0.9.1", closes: false },
])(
  "an empty attention list dismisses only when no app update is ready",
  async ({ ready, closes }) => {
    resetHost();
    world.props = { route: "attention-list", overlay: "native-popup-3" };
    world.updates = { core: {}, app: { ready, version: "0.9.0", updates: Boolean(ready) } };
    const popover = new AgentsAndUpdatesButton();
    popover.init();
    const tree = treeOf(popover.render());
    popover.render();
    await Promise.resolve();
    assert.equal(tree.includes(ATTENTION__LIST_ID), !closes);
    assert.equal(tree.includes(ATTENTION__APP_UPDATE_ID), !closes);
    assert.deepEqual(
      world.runs.filter(([command]) => command === "closeOverlay"),
      closes ? [["closeOverlay", { id: "native-popup-3" }]] : [],
    );
  },
);
