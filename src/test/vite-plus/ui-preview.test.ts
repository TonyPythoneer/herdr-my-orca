import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  AGENT_SETTINGS__AGENT_ENABLE_SWITCH_ID_PREFIX,
  AGENT_SETTINGS__SELECT_AGENT_ID_PREFIX,
  AGENT_SETTINGS__SIDEBAR_ID,
} from "../../config/definitions/ui-ids/agent-settings-ids.js";
import {
  AGENT_SETTINGS__AGENT_LIST_REFRESH_BUTTON_ID,
  AGENT_SETTINGS__HERDR_ENVIRONMENT_TOGGLE_ID,
} from "../../config/definitions/ui-ids/agent-settings-page-ids.js";
import { replayEvents, withoutFixtureIdentity } from "../../vite-plus/tasks/preview/capture.js";
import type { GalleryEntry } from "../../vite-plus/tasks/preview/gallery.js";
import {
  herdrExport,
  previewContext,
  resetFixture,
  runHostCalls,
} from "../../vite-plus/tasks/preview/host.js";
import { layoutTree } from "../../vite-plus/tasks/preview/layout.js";
import type { RecordedNode } from "../../vite-plus/tasks/preview/record.js";
import { SvgRenderer } from "../../vite-plus/tasks/preview/svg.js";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const run = (...args: string[]) =>
  spawnSync("vp", ["run", "ui-preview", ...args], {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 120_000,
  });

type Catalog = {
  entries: Omit<GalleryEntry, "svg">[];
};

test("preview renders panels and surfaces from source with component layout, sizes and events", () => {
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /artifacts\/ui-preview\/index\.html/);
  const catalog = JSON.parse(
    readFileSync(`${ROOT}artifacts/ui-preview/catalog.json`, "utf8"),
  ) as Catalog;
  const ids = catalog.entries.map((entry) => entry.id);
  for (const id of [
    "app/agent-settings-page",
    "panels/header-tab-bar",
    "panels/right-sidebar-explorer",
  ])
    assert.ok(ids.includes(id), id);
  assert.ok(ids.some((id) => id.startsWith("surfaces/orca-context-menu--")));
  assert.deepEqual(
    catalog.entries.filter((entry) => entry.status === "failed").map((entry) => entry.id),
    [],
  );
  for (const id of ["app/terminal-page", "panels/terminal-page"]) {
    const terminal = catalog.entries.find((entry) => entry.id === id);
    assert.equal(terminal?.status, "partial");
    assert.ok(
      terminal.limits.some((limit) => limit.includes("host terminal content is native-only")),
    );
  }
  const projects = catalog.entries.find((entry) => entry.id === "panels/left-sidebar-projects");
  assert.equal(projects?.status, "partial");
  assert.ok(projects.limits.some((limit) => /^event replay failed for \d+ handler/.test(limit)));
  const tabMenu = catalog.entries.find((entry) =>
    entry.id.startsWith("surfaces/orca-context-menu--tabSurface--"),
  );
  assert.ok(tabMenu);
  const closeDialogOpeners = catalog.entries
    .filter((entry) => entry.parent === tabMenu.id && entry.mod === "orca-header")
    .map((entry) => decodeURIComponent(entry.opener?.id ?? ""));
  for (const command of ["tab.close", "close-others", "close-right"])
    assert.equal(
      closeDialogOpeners.filter((id) => id.includes(`.${command}"`) || id.includes(`"${command}"`))
        .length,
      1,
      command,
    );
  assert.equal(
    catalog.entries.filter((entry) =>
      entry.id.startsWith("surfaces/orca-context-menu--workspaceCard--"),
    ).length,
    1,
    "workspace cards that differ only in fixture identity share one context menu",
  );
  const settings = catalog.entries.find((entry) => entry.id === "app/agent-settings-page");
  assert.ok(settings);
  const componentsById = new Map(settings.components.map((component) => [component.id, component]));
  const refresh = componentsById.get(AGENT_SETTINGS__AGENT_LIST_REFRESH_BUTTON_ID);
  assert.ok(refresh?.symbol && refresh.file, "refresh control has a source name and file");
  for (const value of ["h 30", "px 10", "gap 6", "r 6", "b 1"])
    assert.ok(refresh.declared.includes(value), value);
  assert.ok(
    refresh.events.some(
      (event) => event.name === "on_click" && event.target === "owner.refresh(cx)",
    ),
  );
  const panelSettings = catalog.entries.find((entry) => entry.id === "panels/agent-settings-page");
  const panelRefresh = panelSettings?.components.find(
    (component) => component.id === AGENT_SETTINGS__AGENT_LIST_REFRESH_BUTTON_ID,
  );
  assert.equal(panelRefresh?.events.find((event) => event.name === "on_click")?.replay, "executed");
  assert.deepEqual(panelRefresh.events.find((event) => event.name === "on_click")?.observed, [
    "setShared(agent-manager.inventory)",
  ]);
  const environmentToggle = panelSettings.components.find(
    (component) => component.id === AGENT_SETTINGS__HERDR_ENVIRONMENT_TOGGLE_ID,
  );
  assert.deepEqual(environmentToggle?.events.find((event) => event.name === "on_click")?.observed, [
    "writeTextFile",
    "setShared(agent-manager.inventory)",
  ]);
  assert.match(
    readFileSync(
      `${ROOT}artifacts/ui-preview/surfaces/orca-status-ports--Ports-renderButton--on-click.svg`,
      "utf8",
    ),
    /No workspace ports detected/,
  );
  assert.ok(
    panelSettings.components.some((component) =>
      component.events.some(
        (event) => event.name === "on_key_down" && event.replay === "registered",
      ),
    ),
  );
  assert.match(
    readFileSync(`${ROOT}artifacts/ui-preview/${settings.file}`, "utf8"),
    /Global Agent Settings/,
  );

  const componentsByKey = new Map(
    settings.components.map((component) => [component.key, component]),
  );
  const sidebar = componentsById.get(AGENT_SETTINGS__SIDEBAR_ID);
  assert.ok(sidebar?.layout.includes("v_flex()"));
  const avatar = componentsById.get(`${AGENT_SETTINGS__SELECT_AGENT_ID_PREFIX}claude`);
  assert.ok(avatar?.symbol && avatar.file, "agent avatar has a source name and file");
  assert.deepEqual(avatar.layout, ["absolute()", "flex()", "items_center()", "justify_center()"]);
  for (const value of ["left 15", "top 7", "size 46", "r 13"])
    assert.ok(avatar.declared.includes(value), value);
  const toggle = componentsById.get(`${AGENT_SETTINGS__AGENT_ENABLE_SWITCH_ID_PREFIX}claude`);
  assert.ok(toggle?.symbol && toggle.file, "agent switch has a source name and file");
  assert.equal(toggle.parent, avatar.parent);
  let ancestor = avatar.parent;
  while (ancestor && ancestor !== sidebar.key)
    ancestor = componentsByKey.get(ancestor)?.parent ?? null;
  assert.equal(ancestor, sidebar.key);
});

test("preview paints a positioned background behind later in-flow labels", () => {
  const box = { x: 0, y: 0, w: 160, h: 32 };
  const root: RecordedNode = {
    kind: "div",
    args: [],
    styles: [],
    states: {},
    children: [],
    events: [],
    owner: null,
  };
  root.children.push(
    {
      ...root,
      children: [],
      styles: [
        ["absolute", []],
        ["inset_0", []],
        ["bg", ["#999999"]],
      ],
    },
    { ...root, children: [], kind: "text", text: "Active tab" },
  );
  const frame = layoutTree(root, box, "#ffffff");
  const { svg } = new SvgRenderer(ROOT).render(frame, "#000000");
  assert.match(svg, /fill="#999999"[\s\S]*>Active tab<\/text>/);
});

test("preview rejects selectors", () => {
  const result = run("--all");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /vp run ui-preview takes no arguments/);
});

test("preview keeps annotation text in component data and the artboard free of labels", () => {
  const node: RecordedNode = {
    kind: "text",
    args: [],
    text: "Visible caption",
    styles: [["h", [30]]],
    states: {},
    children: [],
    events: [{ name: "on_click", target: "openSettings()", detail: [], handler: () => {} }],
    owner: { symbol: "SettingsButton", file: "settings.ts", chain: ["SettingsButton"] },
  };
  const frame = layoutTree(node, { x: 0, y: 0, w: 200, h: 30 }, "#ffffff");
  const { svg, components } = new SvgRenderer(ROOT).render(frame, "#000000");
  assert.equal(components[0].symbol, "SettingsButton");
  assert.deepEqual(components[0].declared, ["h 30"]);
  assert.equal(components[0].events[0].target, "openSettings()");
  assert.match(svg, />Visible caption<\/text>/);
  assert.doesNotMatch(svg, /SettingsButton|h 30|on_click|openSettings/);
});

test("preview replays only allowed events, each on a fresh mount, and reports failures", async () => {
  const calls: string[] = [];
  const tree = (): RecordedNode => ({
    kind: "div",
    args: [],
    styles: [],
    states: {},
    children: [],
    events: [
      { name: "on_click", detail: [], target: "select()", handler: () => void calls.push("click") },
      { name: "on_hover", detail: [], target: "hover()", handler: () => void calls.push("hover") },
      {
        name: "on_mouse_down",
        detail: ["right"],
        target: "menu()",
        handler: () => {
          throw new Error("menu failed");
        },
      },
    ],
    owner: null,
  });
  const root = tree();
  let mounts = 0;
  const { failures } = await replayEvents(root, async () => {
    mounts += 1;
    return { root: tree(), cx: {}, shared: new Map() };
  });
  assert.deepEqual(calls, ["click"]);
  assert.equal(mounts, 2);
  assert.deepEqual(
    root.events.map((event) => [event.name, event.replay ?? "registered"]),
    [
      ["on_click", "executed"],
      ["on_hover", "registered"],
      ["on_mouse_down", "failed"],
    ],
  );
  assert.equal(root.events[1].observed, undefined);
  assert.match(root.events[2].observed?.[0] ?? "", /^throws: menu failed/);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /^event replay failed for 1 handler\(s\): throws: menu failed/);
});

test("preview surface keys ignore fixture identity but keep confirm kind and scope", () => {
  const key = (props: unknown) => JSON.stringify(withoutFixtureIdentity(props));
  assert.equal(
    key({ confirmClose: { kind: "bulk", scope: "others", tabIds: ["tab-codex", "tab-shell"] } }),
    key({ confirmClose: { kind: "bulk", scope: "others", tabIds: ["tab-claude"] } }),
  );
  assert.notEqual(
    key({ confirmClose: { kind: "bulk", scope: "others", tabIds: ["tab-codex"] } }),
    key({ confirmClose: { kind: "bulk", scope: "right", tabIds: ["tab-codex"] } }),
  );
  assert.notEqual(key({ tabIds: [] }), key({ tabIds: ["tab-codex"] }));
});

type PreviewCx = {
  sleep(ms: number): Promise<void>;
  spawn(job: () => unknown): void;
  after(ms: number, job: () => unknown): void;
};

test("host calls finish finite work while a parked listener and an endless poller stay queued", async () => {
  resetFixture({}, {}, new Map());
  const cx = previewContext(() => ({})) as PreviewCx;
  const nextCommand = herdrExport("nextCommand") as () => Promise<unknown>;
  const exec = herdrExport("exec") as (command: string) => Promise<{ code: number }>;
  const steps: string[] = [];
  let polls = 0;
  await runHostCalls(() => {
    cx.spawn(async () => {
      await nextCommand();
      steps.push("command");
    });
    cx.spawn(async () => {
      for (;;) {
        polls += 1;
        await cx.sleep(1000);
      }
    });
    cx.after(0, () => steps.push("after"));
    return (async () => {
      await cx.sleep(1);
      steps.push(`exec ${(await exec("git")).code}`);
      await cx.sleep(5000);
      steps.push("ready");
    })();
  });
  assert.deepEqual(steps, ["after", "exec 0", "ready"]);
  assert.ok(polls > 3);
  const frozen = polls;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(polls, frozen);
});

const replayOnce = async (handler: (event: unknown, cx: unknown) => unknown) => {
  resetFixture({}, {}, new Map());
  const tree = (): RecordedNode => ({
    kind: "div",
    args: [],
    styles: [],
    states: {},
    children: [],
    events: [{ name: "on_click", detail: [], target: "open()", handler }],
    owner: null,
  });
  const root = tree();
  const replay = await replayEvents(root, async () => ({
    root: tree(),
    cx: previewContext(() => ({})),
    shared: new Map(),
  }));
  return { ...replay, event: root.events[0] };
};

test("event replay records an overlay opened by detached work after a sleep", async () => {
  const openOverlay = herdrExport("openOverlay") as (spec: { mod: string }) => string;
  const { opened, failures, event } = await replayOnce((_event, cx) => {
    (cx as PreviewCx).spawn(async () => {
      await (cx as PreviewCx).sleep(250);
      openOverlay({ mod: "menu" });
    });
  });
  assert.deepEqual(failures, []);
  assert.deepEqual(
    opened.map(({ request }) => request.mod),
    ["menu"],
  );
  assert.deepEqual(event.observed, ["openOverlay(menu)"]);
});

test("event replay fails a handler that rejects after a host call", async () => {
  const { failures, event } = await replayOnce(async (_event, cx) => {
    await (cx as PreviewCx).sleep(1);
    throw new Error("save failed");
  });
  assert.equal(event.replay, "failed");
  assert.match(failures[0] ?? "", /throws: save failed/);
});

test("event replay fails a handler still pending at the host step limit", async () => {
  const nextCommand = herdrExport("nextCommand") as () => Promise<unknown>;
  const { failures, event } = await replayOnce(async () => {
    await nextCommand();
  });
  assert.equal(event.replay, "failed");
  assert.match(failures[0] ?? "", /still pending at the host step limit/);
});
