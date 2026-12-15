import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  MOD__CORE_ID,
  MOD__NEW_TAB_MENU_ID,
  MOD__PANE_HEADER_ID,
  MOD__SPLIT_MENU_ID,
} from "@/settings/definitions/mod-ids";

const host = vi.hoisted(() => ({
  runs: [] as unknown[][],
  overlays: [] as unknown[],
  next: [] as string[],
  props: undefined as unknown,
}));

vi.mock("herdr", () => ({
  nextCommand: async () => host.next.shift() ?? "unexpected",
  openOverlay: (spec: unknown) => {
    host.overlays.push(spec);
    return "overlay-id";
  },
  props: () => host.props,
  run: (...args: unknown[]) => {
    host.runs.push(args);
    return "run-result";
  },
}));

const load = async () => {
  vi.resetModules();
  return import("@/app/apis/native/herdr/core-routing");
};

beforeEach(() => {
  host.runs = [];
  host.overlays = [];
  host.next = [];
  host.props = undefined;
});

test("without core routing, calls are forwarded unchanged", async () => {
  const routing = await load();
  assert.equal(routing.run("plain", { a: 1 }), "run-result");
  assert.equal(routing.run("plain"), "run-result");
  routing.openOverlay({ mod: MOD__NEW_TAB_MENU_ID });
  assert.deepEqual(host.runs, [["plain", { a: 1 }], ["plain"]]);
  assert.deepEqual(host.overlays, [{ mod: MOD__NEW_TAB_MENU_ID }]);
  host.next = ["payload"];
  assert.equal(await routing.nextCommand(), "payload");
});

test("with core routing, mod.open opens the matching core overlay", async () => {
  const routing = await load();
  routing.enableCoreRouting();
  assert.equal(routing.run("mod.open", { name: MOD__NEW_TAB_MENU_ID }), null);
  assert.deepEqual(host.overlays, [
    {
      kind: "window",
      width: 288,
      mod: MOD__CORE_ID,
      props: { role: MOD__NEW_TAB_MENU_ID },
    },
  ]);
});

test("with core routing, the new tab menu opens at the pointer", async () => {
  vi.stubGlobal("window", { mouse_position: () => ({ x: 24, y: 40 }) });
  try {
    const routing = await load();
    routing.enableCoreRouting();
    routing.openOverlay({ mod: MOD__NEW_TAB_MENU_ID });
    assert.deepEqual(host.overlays, [
      {
        kind: "window",
        width: 288,
        at: { x: 24, y: 40 },
        mod: MOD__CORE_ID,
        props: { role: MOD__NEW_TAB_MENU_ID },
      },
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("with core routing, a target mod is rewritten to the core mod", async () => {
  const routing = await load();
  routing.enableCoreRouting();
  routing.run("mod.close", { mod: MOD__PANE_HEADER_ID, props: { x: 1 } });
  routing.run("mod.close", { mod: "other", props: { x: 1 } });
  assert.deepEqual(host.runs, [
    ["mod.close", { mod: MOD__CORE_ID, props: { x: 1, role: MOD__PANE_HEADER_ID } }],
    ["mod.close", { mod: "other", props: { x: 1 } }],
  ]);
});

test("with core routing, plain commands gain the core prefix", async () => {
  const routing = await load();
  routing.enableCoreRouting();
  routing.run(`${MOD__PANE_HEADER_ID}.focus`, { id: "x" });
  routing.run(`${MOD__PANE_HEADER_ID}.blur`);
  routing.run("plain.command");
  assert.deepEqual(host.runs, [
    [`${MOD__CORE_ID}.pane-header--focus`, { id: "x" }],
    [`${MOD__CORE_ID}.pane-header--blur`],
    ["plain.command"],
  ]);
});

test("with core routing, overlays merge role defaults and rewrite their layout", async () => {
  const routing = await load();
  routing.enableCoreRouting();
  routing.openOverlay({
    mod: MOD__SPLIT_MENU_ID,
    props: { title: "Menu" },
    layout: [
      { mod: MOD__PANE_HEADER_ID, props: { x: 1 } },
      { child: { mod: MOD__NEW_TAB_MENU_ID } },
      null,
      3,
    ],
  });
  const spec = host.overlays[0] as Record<string, unknown>;
  assert.deepEqual(spec, {
    kind: "popup",
    width: 380,
    height: 420,
    mod: MOD__CORE_ID,
    props: { title: "Menu", role: MOD__SPLIT_MENU_ID },
    layout: [
      { mod: MOD__CORE_ID, props: { x: 1, role: MOD__PANE_HEADER_ID } },
      { child: { mod: MOD__CORE_ID, props: { role: MOD__NEW_TAB_MENU_ID } } },
      null,
      3,
    ],
  });
});

test("with core routing, non-core overlays are forwarded without role rewriting", async () => {
  const routing = await load();
  routing.enableCoreRouting();
  routing.openOverlay({ mod: "custom", layout: [{ mod: "custom" }] });
  assert.deepEqual(host.overlays, [{ mod: "custom", layout: [{ mod: "custom" }] }]);
});

test("with core routing, nextCommand prefers focus and unwraps role commands", async () => {
  const routing = await load();
  routing.enableCoreRouting();
  host.props = { role: MOD__PANE_HEADER_ID };
  host.next = ["focus"];
  assert.equal(await routing.nextCommand(), "focus");
  host.next = [`pane-header--open`, "focus"];
  assert.equal(await routing.nextCommand(), "open");
  host.next = ["gap", "focus"];
  assert.equal(await routing.nextCommand(), "focus");
});

test("with core routing, nextCommand falls back when the host has no role", async () => {
  const routing = await load();
  routing.enableCoreRouting();
  host.props = { role: "unknown" };
  host.next = ["payload"];
  assert.equal(await routing.nextCommand(), "payload");
});
