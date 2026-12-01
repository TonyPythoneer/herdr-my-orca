import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vite-plus/test";
import * as layoutIds from "../../../../src/config/definitions/layout-ids.js";

function collectIds(node: unknown, ids: string[] = []): string[] {
  if (!node || typeof node !== "object") return ids;
  if (Array.isArray(node)) {
    for (const child of node) collectIds(child, ids);
    return ids;
  }
  const value = node as Record<string, unknown>;
  if (typeof value.id === "string") ids.push(value.id);
  for (const child of Object.values(value)) collectIds(child, ids);
  return ids;
}

test("layout definitions match the complete canonical Orca layout inventory", () => {
  const layout = JSON.parse(readFileSync("layouts/orca.json", "utf8")) as unknown;
  const actual = Object.values(layoutIds);
  const expected = [
    "header-tab-bar",
    "left-sidebar-navigation",
    "left-sidebar-projects",
    "main-content",
    "terminal-page",
    "welcome-page",
    "agent-settings-page",
    "model-providers-page",
    "tasks-page",
    "right-sidebar",
    "right-sidebar-header",
    "right-sidebar-content",
    "right-sidebar-explorer",
    "right-sidebar-agent-sessions",
    "right-sidebar-attached-worktrees",
    "right-sidebar-pr-checks",
    "right-sidebar-source-control",
    "right-sidebar-checks",
    "right-sidebar-ports",
    "bottom-navigation",
    "bottom-status-bar",
    "bottom-ports",
    "floating-workspace",
  ];
  const nodeIds = collectIds(layout);
  assert.deepEqual(actual, expected);
  assert.equal(new Set(actual).size, actual.length);
  for (const id of expected) assert.ok(nodeIds.includes(id), id);
});

test("structural and Herdr workspace panel identities remain unchanged", () => {
  const layout = JSON.parse(readFileSync("layouts/orca.json", "utf8")) as unknown;
  const ids = collectIds(layout);
  for (const id of ["root", "body", "under", "work-body", "nav", "left-sidebar", "bottom-bar"])
    assert.ok(ids.includes(id), id);
});
