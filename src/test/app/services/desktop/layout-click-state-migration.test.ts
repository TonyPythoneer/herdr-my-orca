import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { layoutClickStateMigrationCommands } from "@/app/services/workspace/layout-click-state-migration";

const currentLayout = {
  id: "root",
  children: [
    { id: "left-sidebar-navigation" },
    { id: "left-sidebar-projects" },
    {
      id: "main-content",
      active: "terminal-page",
      children: [
        { id: "terminal-page" },
        { id: "welcome-page" },
        { id: "agent-settings-page" },
        { id: "model-providers-page" },
        { id: "tasks-page" },
      ],
    },
    { id: "right-sidebar" },
    { id: "right-sidebar-header" },
    {
      id: "right-sidebar-content",
      active: "right-sidebar-explorer",
      children: [
        { id: "right-sidebar-explorer" },
        { id: "right-sidebar-agent-sessions" },
        { id: "right-sidebar-attached-worktrees" },
        { id: "right-sidebar-pr-checks" },
        { id: "right-sidebar-source-control" },
        { id: "right-sidebar-checks" },
        { id: "right-sidebar-ports" },
      ],
    },
    { id: "bottom-navigation" },
    { id: "bottom-status-bar" },
    { id: "bottom-ports" },
    { id: "floating-workspace" },
    { id: "header-tab-bar" },
  ],
};

test("the saved bottom bar height moves to the footer and slot state stays", () => {
  const layout = {
    id: "root",
    children: [
      {
        id: "footer",
        children: [
          {
            id: "left-region",
            children: [{ id: "bottom-navigation" }, { id: "bottom-status-bar" }],
          },
          { id: "right-region", children: [{ id: "bottom-floating-workspace" }] },
        ],
      },
    ],
  };
  const state = {
    nodes: {
      "bottom-bar": { size: { px: 25 } },
      "bottom-floating-workspace": { size: { px: 45 } },
      "bottom-navigation": { size: { px: 147 } },
    },
  };
  const commands = layoutClickStateMigrationCommands(state, layout);
  assert.deepEqual(
    commands.filter((command) => command.args.id === "footer"),
    [{ name: HERDR__COMMAND_ID.layoutResize, args: { id: "footer", px: 25 } }],
  );
  assert.ok(
    !commands.some(
      (command) =>
        command.args.id === "bottom-floating-workspace" || command.args.id === "bottom-navigation",
    ),
  );
});

test("upgrades saved layout click state through native commands and preserves existing values", () => {
  const state = {
    nodes: {
      header: { size: { px: 36 } },
      "center-stack": { size: { px: 720 }, active: "model-providers" },
      "right-sidebar-body": { active: "changes" },
      "status-indicators": { hidden: true },
      "ports-button": { size: { px: 28 } },
      "sidebar-top": { hidden: false },
      "sidebar-projects": { size: { px: 250 } },
      "main-content": { size: { weight: 1 } },
      "right-sidebar-content": { size: { px: 420 } },
      root: { size: { weight: 1 } },
    },
    file: { id: "root", theme: "user-theme" },
  };

  assert.deepEqual(layoutClickStateMigrationCommands(state, currentLayout), [
    { name: "layout.resize", args: { id: "header-tab-bar", px: 36 } },
    { name: "layout.show", args: { id: "left-sidebar-navigation" } },
    { name: "layout.resize", args: { id: "left-sidebar-projects", px: 250 } },
    {
      name: "layout.select",
      args: { stack: "main-content", child: "model-providers-page" },
    },
    {
      name: "layout.select",
      args: { stack: "right-sidebar-content", child: "right-sidebar-source-control" },
    },
    { name: "layout.hide", args: { id: "bottom-status-bar" } },
    { name: "layout.resize", args: { id: "bottom-ports", px: 28 } },
  ]);
  assert.equal(state.nodes.header.size.px, 36);
  assert.equal(state.nodes["main-content"].size.weight, 1);
  assert.equal(state.nodes["right-sidebar-content"].size.px, 420);
  assert.equal(state.nodes["right-sidebar-body"].active, "changes");
  assert.equal(state.file.theme, "user-theme");
});

test("ignores malformed values, unknown nodes and legacy active children absent from the new stack", () => {
  assert.deepEqual(
    layoutClickStateMigrationCommands(
      {
        nodes: {
          header: { size: { px: Number.NaN }, hidden: "yes" },
          "main-content": { active: "removed-page" },
          "not-a-layout-id": { size: { px: 400 } },
        },
      },
      currentLayout,
    ),
    [],
  );
});

test("does not migrate state without a valid node map", () => {
  for (const state of [null, [], {}, { nodes: [] }, { nodes: null }])
    assert.deepEqual(layoutClickStateMigrationCommands(state, currentLayout), []);
});
