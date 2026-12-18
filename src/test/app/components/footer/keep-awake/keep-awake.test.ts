import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import type { Context } from "@/test/stubs/gpui-kit";
import assert from "node:assert/strict";
import { recordedElement } from "@/test/stubs/gpui-recording";
import KeepComputerAwakeButton from "@/app/components/footer/keep-awake/KeepAwake.herdr";
import {
  KEEP_AWAKE__MODE_REQUEST_KEY,
  KEEP_AWAKE__STATUS_KEY,
} from "@/app/services/workspace/keep-awake";
import {
  BOTTOM_KEEP_AWAKE__SEGMENT_ID,
  BOTTOM_KEEP_AWAKE__TOOLTIP_ID,
} from "@/settings/definitions/ui-ids/bottom-keep-awake-ids";
import { agentConfigRuntime } from "@/test/support/agent-config-runtime";
import { handler, resetHost, treeOf, world } from "@/test/app/components/footer/status-bar/host";

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit(),
);
vi.mock("@/test/stubs/gpui-base.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiBase(),
);
vi.mock("@/test/stubs/herdr.ts", async () => {
  const { herdr, world } = await import("@/test/app/components/footer/status-bar/host");
  return herdr({
    writeTextFile: (path: string, text: string) => {
      if ((world as { writeFails?: boolean }).writeFails)
        return Promise.reject(new Error("write exploded"));
      world.runs.push(["writeTextFile", { path, text }]);
      return Promise.resolve(null);
    },
  });
});

beforeEach(() => {
  vi.stubGlobal("window", { paint_path: () => recordedElement("tooltip-arrow") });
});
afterEach(() => vi.unstubAllGlobals());

test.each([
  ["off", false, "Keep computer awake, Off · Inactive", "Keep computer awake: Off"],
  ["on", true, "Keep computer awake, On · Active", "Keep computer awake: On"],
  ["agent", false, "Keep computer awake, Agent · Inactive", "Keep computer awake: Idle"],
  ["agent", true, "Keep computer awake, Agent · Active", "Keep computer awake: Active"],
] as const)("trigger and tooltip match %s/%s", (mode, active, aria, tooltip) => {
  resetHost();
  world.shared[KEEP_AWAKE__STATUS_KEY] = { mode, active };
  const tree = treeOf(new KeepComputerAwakeButton().render());
  assert.match(tree, new RegExp(aria));
  assert.match(tree, new RegExp(tooltip));
  assert.ok(tree.includes(BOTTOM_KEEP_AWAKE__TOOLTIP_ID));
  assert.ok(tree.includes("tooltip-arrow"));
  assert.match(tree, new RegExp(BOTTOM_KEEP_AWAKE__SEGMENT_ID));
});

test("trigger opens a top aligned 256 px menu using the reserved segment bounds", () => {
  resetHost();
  world.shared[KEEP_AWAKE__STATUS_KEY] = { mode: "off", active: false };
  new KeepComputerAwakeButton().render();
  const down = agentConfigRuntime()?.handlers.find(
    ([name, , id]) => name === "on_mouse_down" && id === BOTTOM_KEEP_AWAKE__SEGMENT_ID,
  );
  down?.[1]({ position: { x: 500, y: 760 }, bounds: { x: 500, y: 760, width: 20, height: 20 } });
  handler("on_click", BOTTOM_KEEP_AWAKE__SEGMENT_ID)?.({}, {
    notify() {},
    stop_propagation() {},
  } as never);
  const overlay = world.runs.find(([command]) => command === "openOverlay")?.[1];

  assert.equal(overlay?.key, "keep-awake-menu");
  assert.equal(overlay?.frame, "none");
  assert.deepEqual(overlay?.at, { x: 520 - 256, y: 8 });
  assert.equal(overlay?.width, 256);
  assert.equal(overlay?.height, 800 - 24 - 8 - 8);
  assert.deepEqual(overlay?.props, { route: "keep-awake-menu", panelWidth: 256, panelHeight: 760 });
});

test("closing a replaced menu keeps the current menu highlighted", async () => {
  resetHost();
  const trigger = new KeepComputerAwakeButton();
  const assertHighlight = (expected: boolean) => {
    const tree = treeOf(trigger.render());
    assert.equal(tree.includes('["text_color",["#121212"]]'), expected);
  };
  assertHighlight(false);

  const previous = new KeepComputerAwakeButton();
  world.props = { route: "keep-awake-menu", overlay: "native-popup-1" };
  previous.init(undefined, {} as Context);
  assertHighlight(true);

  const current = new KeepComputerAwakeButton();
  world.props = { route: "keep-awake-menu", overlay: "native-popup-2" };
  current.init(undefined, {} as Context);
  await previous.close();
  assertHighlight(true);
  await current.close();
  assertHighlight(false);
});

test("radio menu exposes title, state and all three descriptions", () => {
  resetHost();
  world.shared[KEEP_AWAKE__STATUS_KEY] = { mode: "agent", active: true };
  const view = new KeepComputerAwakeButton();
  world.props = { route: "keep-awake-menu", overlay: "native-popup-7" };
  view.init(undefined, {} as never);
  const tree = treeOf(view.render());
  for (const text of [
    "Keep computer awake",
    "Agent · Active",
    "On",
    "Keep this computer awake continuously",
    "Agent",
    "Stay awake while an agent is working",
    "Off",
    "Allow normal system sleep behavior",
  ])
    assert.ok(tree.includes(text), text);

  const chooseOn = handler("on_click", "bottom-keep-awake--mode-option-on");
  assert.ok(chooseOn);
  chooseOn({});
  assert.equal(world.shared[KEEP_AWAKE__MODE_REQUEST_KEY], "on");
  assert.deepEqual(world.runs.at(-1), ["closeOverlay", { id: "native-popup-7" }]);
});

test.for([
  ["enter", "off", "off"],
  ["space", "agent", "agent"],
  ["tab", "on", undefined],
] as const)("menu row key %s on %s requests %s", ([key, mode, expected]) => {
  resetHost();
  world.shared[KEEP_AWAKE__STATUS_KEY] = { mode: "on", active: true };
  world.props = { route: "keep-awake-menu", overlay: "native-popup-8" };
  const view = new KeepComputerAwakeButton();
  view.init(undefined, {} as never);
  view.render();
  handler("on_key_down", `bottom-keep-awake--mode-option-${mode}`)?.(
    { key } as never,
    {
      stop_propagation() {},
    } as never,
  );
  assert.equal(world.shared[KEEP_AWAKE__MODE_REQUEST_KEY], expected);
});

test("only the selected mode row shows the radio dot", () => {
  resetHost();
  world.shared[KEEP_AWAKE__STATUS_KEY] = { mode: "agent", active: false };
  world.props = { route: "keep-awake-menu", overlay: "native-popup-6" };
  const view = new KeepComputerAwakeButton();
  view.init(undefined, {} as never);
  const tree = treeOf(view.render());
  assert.equal(tree.split('["rounded_full",[]]').length - 1, 1);
  assert.match(tree, /"checked",\[true\]/);
});

test("the footer applies a mode selected in the menu after the menu closes", async () => {
  resetHost();
  const subprocesses: string[] = [];
  world.exec = async (command, args) => {
    if (command === "sh" && args[1]?.includes("caffeinate")) {
      subprocesses.push(args[1]);
      return { code: 0, stdout: "900", stderr: "" };
    }
    if (command === "ps") return { code: 0, stdout: "/usr/bin/caffeinate", stderr: "" };
    if (command === "kill") subprocesses.push(`kill ${args[0]}`);
    return { code: 1, stdout: "", stderr: "" };
  };

  const jobs: Array<() => Promise<void>> = [];
  const ticks: Array<() => Promise<void>> = [];
  const cx = {
    spawn: (job: () => Promise<void>) => jobs.push(job),
    timer: {
      every: (_ms: number, tick: () => Promise<void>) => {
        ticks.push(tick);
        return { cancel() {} };
      },
    },
  } as unknown as Context;
  const footer = new KeepComputerAwakeButton();
  footer.init(null, cx);

  assert.equal(jobs.length, 2);
  assert.equal(ticks.length, 1);
  await jobs[0]();

  world.props = { route: "keep-awake-menu", overlay: "native-popup-9" };
  const menu = new KeepComputerAwakeButton();
  menu.init(null, cx);
  menu.render();
  const chooseOn = handler("on_click", "bottom-keep-awake--mode-option-on");
  assert.ok(chooseOn);
  chooseOn({});
  await menu.close();
  assert.deepEqual(world.runs.at(-1), ["closeOverlay", { id: "native-popup-9" }]);

  await ticks[0]();
  assert.deepEqual(world.shared[KEEP_AWAKE__STATUS_KEY], { mode: "on", active: true });
  assert.equal(world.shared[KEEP_AWAKE__MODE_REQUEST_KEY], null);
  assert.deepEqual(world.runs.at(-1), [
    "writeTextFile",
    { path: "/app/keep-awake.json", text: '{"mode":"on"}' },
  ]);
  assert.match(subprocesses[0], /caffeinate -i -s -t /);

  await footer.close();
  assert.deepEqual(world.shared[KEEP_AWAKE__STATUS_KEY], { mode: "on", active: false });
  assert.equal(subprocesses.at(-1), "kill 900");
});

test("a failed mode request notifies, clears updating and can retry", async () => {
  resetHost();
  (world as { writeFails?: boolean }).writeFails = true;
  world.exec = async (command, args) => {
    if (command === "sh" && args[1]?.includes("caffeinate")) {
      return { code: 0, stdout: "901", stderr: "" };
    }
    if (command === "ps") return { code: 0, stdout: "/usr/bin/caffeinate", stderr: "" };
    return { code: 1, stdout: "", stderr: "" };
  };
  const jobs: Array<() => Promise<void>> = [];
  const ticks: Array<() => Promise<void>> = [];
  const cx = {
    spawn: (job: () => Promise<void>) => jobs.push(job),
    timer: {
      every: (_ms: number, tick: () => Promise<void>) => {
        ticks.push(tick);
        return { cancel() {} };
      },
    },
  } as unknown as Context;
  const footer = new KeepComputerAwakeButton();
  footer.init(null, cx);
  await jobs[0]();
  world.shared[KEEP_AWAKE__MODE_REQUEST_KEY] = "on";
  await ticks[0]();
  assert.equal(world.shared[KEEP_AWAKE__MODE_REQUEST_KEY], null);
  assert.deepEqual(world.notices.at(-1), {
    title: "Keep computer awake failed",
    body: "write exploded",
    level: "warning",
  });
  (world as { writeFails?: boolean }).writeFails = false;
  world.shared[KEEP_AWAKE__MODE_REQUEST_KEY] = "on";
  await ticks[0]();
  assert.deepEqual(world.shared[KEEP_AWAKE__STATUS_KEY], { mode: "on", active: true });
  await footer.close();
});
