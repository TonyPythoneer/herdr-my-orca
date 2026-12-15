import {
  CliUpdatesPopover,
  ATTENTION_COPY,
  FAILED_KEY,
} from "@/app/components/footer/attention/attention-popover";
import AgentsAndUpdatesButton from "@/app/components/footer/attention/AgentsAndUpdatesButton.herdr";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { recordedElement } from "@/test/stubs/gpui-recording";
import { agentConfigRuntime } from "@/test/support/agent-config-runtime";
import { setAgentSwitches } from "@/app/stores/agent/switches";
import { BOTTOM_STATUS_BAR__CLI_UPDATES_KEY } from "@/settings/definitions/bottom-status-bar-state";
import { CLI_UPDATE_AGENTS } from "@/app/services/system/cli-updates";
import {
  ATTENTION__APP_UPDATE_ID,
  ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX,
  ATTENTION__LIST_ID,
  ATTENTION__PILL_ID,
  ATTENTION__PILL_TOOLTIP_ID,
  ATTENTION__UPDATE_ALL_BUTTON_ID,
  ATTENTION__UPDATE_ROW_ID_PREFIX,
} from "@/settings/definitions/ui-ids/attention-ids";
import type { Cx } from "@/app/apis/native/herdr/follow-terminal";
import {
  fakeCx,
  handler,
  resetHost,
  treeOf,
  world,
} from "@/test/app/components/footer/status-bar/host";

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

const offer = { agent: "claude" as const, installed: "2.1.326", latest: "2.1.334" };
const copyRows = [
  ["clis", "CLIs"],
  ["update", "Update"],
  ["updateAll", "Update all"],
  ["updating", "Updating…"],
  ["queued", "Queued"],
  ["failed", "Failed"],
  ["tryAgain", "Try again"],
  ["manual", "Run in a terminal:"],
  ["copy", "Copy"],
  ["copied", "Command copied"],
  ["copyFailed", "Could not copy the command"],
  ["failedTooltip", "Update failed. Click to see details."],
  ["app", "Orca"],
  ["appReady", "Update ready"],
  ["open", "Open"],
  ["updates", "Updates"],
  ["versions", "{{installed}} → {{latest}}"],
  ["dialogTitle", "Update failed"],
  ["failedTitle", "Update failed: {{value0}}"],
  ["appReadyVersion", "Orca v{{value0}} ready to install"],
  ["updatesOne", "{{count}} update"],
  ["updatesMany", "{{count}} updates"],
  ["updatesNeedAttentionOne", "{{count}} update needs attention"],
  ["updatesNeedAttentionMany", "{{count}} updates need attention"],
  ["updatesWithAttention", "{{updates}}, {{attention}}"],
  ["needsAttentionOne", "{{count}} needs attention"],
  ["needsAttentionMany", "{{count}} need attention"],
  ["popoverLabel", "Agents and updates"],
] as const;

test.for(copyRows)("attention copy %s is exact", ([key, expected]) => {
  assert.equal(ATTENTION_COPY[key], expected);
});

test.each([
  { offers: [], app: null, failed: [], count: "" },
  { offers: [offer], app: null, failed: [], count: "1 update" },
  {
    offers: [offer, { ...offer, agent: "codex" as const }],
    app: null,
    failed: ["claude"],
    count: "2 updates, 1 needs attention",
  },
  {
    offers: [offer, { ...offer, agent: "codex" as const }],
    app: "0.9.1",
    failed: [],
    count: "3 updates",
  },
])("pill summarizes offers and app readiness", ({ offers, app, failed, count }) => {
  resetHost();
  setAgentSwitches(new Set());
  world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = offers;
  world.shared["orca-bottom-attention.failed-cli-updates"] = failed;
  world.updates = { core: {}, app: { ready: app, version: "0.9.0", updates: Boolean(app) } };
  const tree = treeOf(new AgentsAndUpdatesButton().render());
  if (!count) assert.doesNotMatch(tree, new RegExp(ATTENTION__PILL_ID));
  else assert.match(tree, new RegExp(count.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test.each([
  { ready: null, offers: [offer], updates: false, clis: true },
  { ready: "0.9.1", offers: [], updates: true, clis: false },
  { ready: "0.9.1", offers: [offer], updates: true, clis: true },
])(
  "the attention list shows only sections with notices or rows",
  ({ ready, offers, updates, clis }) => {
    resetHost();
    world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = offers;
    world.updates = { core: {}, app: { ready, version: "0.9.0", updates: Boolean(ready) } };
    const tree = treeOf(new CliUpdatesPopover("attention-list").render());
    assert.equal(tree.includes('"Updates"'), updates);
    assert.equal(tree.includes('"CLIs"'), clis);
    assert.equal(tree.includes(ATTENTION__APP_UPDATE_ID), updates);
    assert.equal(tree.includes(`${ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX}claude`), clis);
    if (updates && clis) assert.ok(tree.indexOf('"Updates"') < tree.indexOf('"CLIs"'));
  },
);

test("opening the pill rechecks versions and app notice opens Herdr updates", () => {
  resetHost();
  setAgentSwitches(new Set());
  world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = [offer];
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
  assert.ok(world.runs.some(([command]) => command === "orca-bottom-status-bar.check-cli-updates"));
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
  "rechecking the final CLI offer dismisses the list only when empty",
  async ({ ready, closes }) => {
    resetHost();
    world.props = { route: "attention-list", overlay: "native-popup-3" };
    world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = [offer];
    const popover = new AgentsAndUpdatesButton();
    popover.init();
    assert.ok(treeOf(popover.render()).includes(ATTENTION__LIST_ID));

    world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = [];
    world.updates = { core: {}, app: { ready, version: "0.9.0", updates: Boolean(ready) } };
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

test.each(CLI_UPDATE_AGENTS)("the attention row supports T0005 CLI key %s", (agent) => {
  resetHost();
  setAgentSwitches(new Set());
  world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = [
    { agent, installed: "1.0.0", latest: "1.1.0" },
  ];
  const tree = treeOf(new CliUpdatesPopover("attention-list").render());
  assert.match(tree, new RegExp(`${ATTENTION__UPDATE_ROW_ID_PREFIX}${agent}`));
});

test("update all appears only when two rows can start and ignores duplicate starts", async () => {
  resetHost();
  setAgentSwitches(new Set());
  const codex = { agent: "codex" as const, installed: "0.125.0", latest: "0.126.0" };
  world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = [offer, codex];
  const popover = new CliUpdatesPopover("attention-list");
  assert.match(treeOf(popover.render()), /Update all/);
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  const updateAll = handler("on_click", ATTENTION__UPDATE_ALL_BUTTON_ID);
  assert.ok(updateAll);
  updateAll({}, cx);
  updateAll({}, cx);
  assert.equal(jobs.length, 1);
  assert.match(treeOf(popover.render()), /Updating…/);
  assert.match(treeOf(popover.render()), /Queued/);
  world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = [];
  assert.match(treeOf(popover.render()), /Updating…/);
  await Promise.resolve();
  assert.ok(!world.runs.some(([command]) => command === "closeOverlay"));
});

test("manual update shows its command and both clipboard outcomes", async () => {
  resetHost();
  setAgentSwitches(new Set());
  const codex = { agent: "codex" as const, installed: "0.125.0", latest: "0.126.0" };
  world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = [codex];
  world.exec = async (command, args) => {
    if (args.at(-1) === "--version") return { code: 0, stdout: "codex-cli 0.125.0", stderr: "" };
    if (command === "/bin/sh" && !args[1]?.includes("command -v"))
      return { code: 0, stdout: "/bin/sh", stderr: "" };
    if (command === "/bin/sh" || command === "realpath")
      return {
        code: 0,
        stdout: "/home/user/.npm-global/lib/node_modules/@openai/codex/bin/codex",
        stderr: "",
      };
    if (command === "curl")
      return { code: 0, stdout: JSON.stringify({ tag_name: "rust-v0.126.0" }), stderr: "" };
    throw new Error("manual updates should not execute");
  };
  const popover = new CliUpdatesPopover("attention-list");
  popover.render();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  handler("on_click", `${ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX}codex`)?.({}, cx);
  await jobs.shift()?.(cx);
  assert.match(treeOf(popover.render()), /Run in a terminal: npm install -g @openai\/codex@latest/);
  const copies: string[] = [];
  const copy = handler("on_click", `${ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX}codex`);
  assert.ok(copy);
  copy({}, { write_to_clipboard: (text: string) => copies.push(text), notify() {} } as never);
  assert.deepEqual(copies, ["npm install -g @openai/codex@latest"]);
  assert.match(treeOf(popover.render()), /Command copied/);
  handler("on_click", `${ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX}codex`)?.({}, {
    write_to_clipboard: () => {
      throw new Error("clipboard unavailable");
    },
    notify() {},
  } as never);
  assert.match(treeOf(popover.render()), /Could not copy the command/);
});

test("failed CLI opens the modal route over the still-open list", async () => {
  resetHost();
  setAgentSwitches(new Set());
  const codex = { agent: "codex" as const, installed: "0.125.0", latest: "0.126.0" };
  world.shared[BOTTOM_STATUS_BAR__CLI_UPDATES_KEY] = [codex];
  world.exec = async (command, args) => {
    if (args.at(-1) === "--version") throw new Error("offline");
    return { code: 0, stdout: "/usr/bin/codex", stderr: "" };
  };
  const popover = new CliUpdatesPopover("attention-list");
  popover.render();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  handler("on_click", `${ATTENTION__CLI_UPDATE_BUTTON_ID_PREFIX}codex`)?.({}, cx);
  await jobs.shift()?.(cx);
  treeOf(popover.render());
  handler("on_click", `${ATTENTION__UPDATE_ROW_ID_PREFIX}codex`)?.();
  assert.deepEqual(world.runs.at(-1), [
    "openOverlay",
    {
      mod: "orca-bottom-attention",
      kind: "dialog",
      key: "cli-update-failure",
      modal: true,
      width: 420,
      height: 180,
      props: {
        route: "cli-update-failure",
        agent: "codex",
        error: "Could not complete the update. Check the CLI installation.",
      },
    },
  ]);
});

test("the footer copy clears update failures left by an earlier run", () => {
  resetHost();
  world.shared[FAILED_KEY] = ["claude"];
  world.props = null;
  new AgentsAndUpdatesButton().init();
  assert.deepEqual(world.shared[FAILED_KEY], []);
});
