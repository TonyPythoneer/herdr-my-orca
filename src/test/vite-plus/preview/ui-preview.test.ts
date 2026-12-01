import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const run = (...args: string[]) =>
  spawnSync("vpx", ["src/vite-plus/tasks/discovery/ui.ts", "preview", ...args], {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 120_000,
  });

type Catalog = {
  entries: {
    id: string;
    group: string;
    status: string;
    file: string;
    components: {
      symbol: string;
      declared: string[];
      events: { name: string; target: string }[];
    }[];
  }[];
};

test("preview renders panels and surfaces from source with names, sizes and events", () => {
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
  const settings = catalog.entries.find((entry) => entry.id === "app/agent-settings-page");
  const refresh = settings?.components.find((component) => component.symbol === "refreshButton");
  assert.ok(refresh, "refreshButton is named");
  for (const value of ["h 30", "px 10", "gap 6", "r 6", "b 1"])
    assert.ok(refresh.declared.includes(value), value);
  assert.ok(
    refresh.events.some(
      (event) => event.name === "on_click" && event.target === "owner.refresh(cx)",
    ),
  );
  assert.match(
    readFileSync(`${ROOT}artifacts/ui-preview/${settings?.file}`, "utf8"),
    /Global Agent Settings/,
  );
});

test("preview rejects selectors", () => {
  const result = run("--all");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /preview takes no arguments/);
});
