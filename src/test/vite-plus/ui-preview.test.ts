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
import { AGENT_SETTINGS__AGENT_LIST_REFRESH_BUTTON_ID } from "../../config/definitions/ui-ids/agent-settings-page-ids.js";
import type { GalleryEntry } from "../../vite-plus/tasks/preview/gallery.js";
import { layoutTree } from "../../vite-plus/tasks/preview/layout.js";
import type { RecordedNode } from "../../vite-plus/tasks/preview/record.js";
import { SvgRenderer } from "../../vite-plus/tasks/preview/svg.js";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const run = (...args: string[]) =>
  spawnSync("vpx", ["src/vite-plus/tasks/discovery/ui.ts", "preview", ...args], {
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
  assert.match(result.stderr, /preview takes no arguments/);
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
