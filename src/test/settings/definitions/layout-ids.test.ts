import { APP_NAME } from "@/settings/definitions/app";
import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import * as layoutIds from "@/settings/definitions/layout-ids";
import { MAIN_LAYOUT } from "@/settings/layouts/main";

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

test(`layout definitions match the complete canonical ${APP_NAME} layout inventory`, () => {
  const layout = MAIN_LAYOUT;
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
    "usage-stats-page",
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
    "footer",
    "left-region",
    "right-region",
    "bottom-navigation",
    "bottom-status-bar",
    "bottom-ports",
    "bottom-keep-awake",
    "bottom-resource-manager",
    "bottom-floating-workspace",
    "bottom-workspace-cleanup",
    "bottom-attention",
    "floating-workspace",
  ];
  const nodeIds = collectIds(layout);
  assert.deepEqual(actual, expected);
  assert.equal(new Set(actual).size, actual.length);
  for (const id of expected) assert.ok(nodeIds.includes(id), id);
});

test("structural and Herdr workspace panel identities remain unchanged", () => {
  const layout = MAIN_LAYOUT;
  const ids = collectIds(layout);
  for (const id of ["root", "body", "left-sidebar", "nav", "footer", "left-region", "right-region"])
    assert.ok(ids.includes(id), id);
});
