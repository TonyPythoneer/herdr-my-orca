import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import { parseOxc, type OxcNode } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import * as modIds from "@/settings/definitions/mod-ids";
import * as bottomBarRegions from "@/settings/layouts/bottom-bar-regions";
import * as bottomStatusBarLayout from "@/settings/ui-settings/bottom-status-bar-layout";
import * as agentSidebar from "@/settings/ui-settings/agent-settings/sidebar";
import * as sidebarProjectsLayout from "@/settings/ui-settings/sidebar-projects-layout";
import { loadSourceEntries } from "@/vite-plus/tasks/deploy/build-manifests";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { compileMain } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/main";
import { buildGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/graph";
import { discoverHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/discover";
import {
  entries as routedEntries,
  lazyRoles as routedLazyRoles,
  roles as routedRoles,
} from "@/app/main.herdr";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import AgentLaunchOptions from "@/app/overlays/agent-launch-options/AgentLaunchOptions.herdr";
import RightSidebarPlaceholders from "@/app/components/right-sidebar/RightSidebarPlaceholders.herdr";
import SidebarProjects from "@/app/components/left-sidebar/SidebarProjects.herdr";
import PortsButton from "@/app/components/footer/ports/PortsButton.herdr";
import Confirm from "@/app/overlays/dialogs/Confirm.herdr";
import WelcomePage from "@/app/pages/welcome/WelcomePage.herdr";
import FloatingWorkspace from "@/app/components/floating/FloatingWorkspace.herdr";
import SplitMenu from "@/app/overlays/split-menu/SplitMenu.herdr";
import Tasks from "@/app/pages/tasks/Tasks.herdr";
import WorkspaceSettings from "@/app/components/left-sidebar/WorkspaceSettings.herdr";
import RightSidebarAgents from "@/app/components/right-sidebar/RightSidebarAgents.herdr";
import RightSidebarHeader from "@/app/components/right-sidebar/RightSidebarHeader.herdr";
import Diff from "@/app/components/terminal-panel/Diff.herdr";
import Worktree from "@/app/overlays/worktree-dialog/Worktree.herdr";
import Menu from "@/app/overlays/context-menu/Menu.herdr";
import NewTabMenu from "@/app/overlays/new-tab-menu/NewTabMenu.herdr";
import HandoffDialog from "@/app/overlays/agent-handoff/HandoffDialog.herdr";
import PaneHeader from "@/app/components/terminal-panel/PaneHeader.herdr";
import Navigation from "@/app/components/footer/navigation/Navigation.herdr";
import StatsDialog from "@/app/components/footer/navigation/StatsDialog.herdr";
import AgentsAndUpdatesButton from "@/app/components/footer/attention/AgentsAndUpdatesButton.herdr";
import KeepAwake from "@/app/components/footer/keep-awake/KeepAwake.herdr";
import ResourceManagerButton from "@/app/components/footer/resource-manager/ResourceManagerButton.herdr";
import FloatingWorkspaceButton from "@/app/components/footer/floating-workspace/FloatingWorkspaceButton.herdr";
import WorkspaceCleanupButton from "@/app/components/footer/workspace-cleanup/WorkspaceCleanupButton.herdr";
import AgentSettings from "@/app/pages/agent-settings/AgentSettings.herdr";
import Files from "@/app/components/right-sidebar/file-explorer/Files.herdr";
import StatusBarButton from "@/app/components/footer/status-bar/StatusBarButton.herdr";
import Changes from "@/app/components/right-sidebar/Changes.herdr";
import Tabs from "@/app/components/header/Tabs.herdr";

type Entry = { mod: string; file: string; source: string };
type RoleLoader = () => Promise<{ default: unknown }>;
type CompiledMain = {
  roles: Record<string, unknown>;
  lazyRoles: Record<string, RoleLoader>;
  entries: Entry[];
};

const MODULES: Record<string, Record<string, unknown>> = {
  "@/settings/definitions/mod-ids": modIds as unknown as Record<string, unknown>,
  "@/settings/layouts/bottom-bar-regions": bottomBarRegions as unknown as Record<string, unknown>,
  "@/settings/ui-settings/bottom-status-bar-layout": bottomStatusBarLayout as unknown as Record<
    string,
    unknown
  >,
  "@/settings/ui-settings/agent-settings/sidebar": agentSidebar as unknown as Record<
    string,
    unknown
  >,
  "@/settings/ui-settings/sidebar-projects-layout": sidebarProjectsLayout as unknown as Record<
    string,
    unknown
  >,
  "@/app/overlays/agent-launch-options/AgentLaunchOptions.herdr": { default: AgentLaunchOptions },
  "@/app/components/right-sidebar/RightSidebarPlaceholders.herdr": {
    default: RightSidebarPlaceholders,
  },
  "@/app/components/left-sidebar/SidebarProjects.herdr": { default: SidebarProjects },
  "@/app/components/footer/ports/PortsButton.herdr": { default: PortsButton },
  "@/app/overlays/dialogs/Confirm.herdr": { default: Confirm },
  "@/app/pages/welcome/WelcomePage.herdr": { default: WelcomePage },
  "@/app/components/floating/FloatingWorkspace.herdr": { default: FloatingWorkspace },
  "@/app/overlays/split-menu/SplitMenu.herdr": { default: SplitMenu },
  "@/app/pages/tasks/Tasks.herdr": { default: Tasks },
  "@/app/components/left-sidebar/WorkspaceSettings.herdr": { default: WorkspaceSettings },
  "@/app/components/right-sidebar/RightSidebarAgents.herdr": { default: RightSidebarAgents },
  "@/app/components/right-sidebar/RightSidebarHeader.herdr": { default: RightSidebarHeader },
  "@/app/components/terminal-panel/Diff.herdr": { default: Diff },
  "@/app/overlays/worktree-dialog/Worktree.herdr": { default: Worktree },
  "@/app/overlays/context-menu/Menu.herdr": { default: Menu },
  "@/app/overlays/new-tab-menu/NewTabMenu.herdr": { default: NewTabMenu },
  "@/app/overlays/agent-handoff/HandoffDialog.herdr": { default: HandoffDialog },
  "@/app/components/terminal-panel/PaneHeader.herdr": { default: PaneHeader },
  "@/app/components/footer/navigation/Navigation.herdr": { default: Navigation },
  "@/app/components/footer/navigation/StatsDialog.herdr": { default: StatsDialog },
  "@/app/components/footer/attention/AgentsAndUpdatesButton.herdr": {
    default: AgentsAndUpdatesButton,
  },
  "@/app/components/footer/keep-awake/KeepAwake.herdr": { default: KeepAwake },
  "@/app/components/footer/resource-manager/ResourceManagerButton.herdr": {
    default: ResourceManagerButton,
  },
  "@/app/components/footer/floating-workspace/FloatingWorkspaceButton.herdr": {
    default: FloatingWorkspaceButton,
  },
  "@/app/components/footer/workspace-cleanup/WorkspaceCleanupButton.herdr": {
    default: WorkspaceCleanupButton,
  },
  "@/app/pages/agent-settings/AgentSettings.herdr": { default: AgentSettings },
  "@/app/components/right-sidebar/file-explorer/Files.herdr": { default: Files },
  "@/app/components/footer/status-bar/StatusBarButton.herdr": { default: StatusBarButton },
  "@/app/components/right-sidebar/Changes.herdr": { default: Changes },
  "@/app/components/header/Tabs.herdr": { default: Tabs },
};

function evaluate(code: string): CompiledMain {
  const parsed = parseOxc(code, "ts");
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const ast = parsed.program as unknown as { body: OxcNode[] };
  const locals: string[] = [];
  const values: unknown[] = [];
  const ranges: Array<{ start: number; end: number }> = [];
  for (const statement of ast.body) {
    if (statement.type !== "ImportDeclaration") continue;
    ranges.push({ start: statement.start, end: statement.end });
    const specifier = statement.source as { value: string };
    const namespace = MODULES[specifier.value];
    if (!namespace) throw new Error(`unregistered module ${specifier.value}`);
    for (const item of (statement.specifiers as OxcNode[] | undefined) ?? []) {
      const local = item.local as { name: string };
      locals.push(local.name);
      if (item.type === "ImportNamespaceSpecifier") {
        values.push(namespace);
      } else if (item.type === "ImportDefaultSpecifier") {
        values.push(namespace.default);
      } else {
        const imported = item.imported as { name: string };
        values.push(namespace[imported.name]);
      }
    }
  }
  let stripped = code;
  for (const range of [...ranges].sort((a, b) => b.start - a.start)) {
    stripped = stripped.slice(0, range.start) + stripped.slice(range.end);
  }
  const body =
    stripped
      .replace(/export\s+const\s+roles/, "const roles")
      .replace(/export\s+const\s+lazyRoles/, "const lazyRoles")
      .replace(/export\s+const\s+entries/, "const entries")
      .replace(/import\(/g, "__load(") + "\nreturn { roles, lazyRoles, entries };";
  const load = (specifier: string) => Promise.resolve(MODULES[specifier]);
  const run = new Function("__load", ...locals, body) as (...args: unknown[]) => CompiledMain;
  return run(load, ...values);
}

function inlineGraph() {
  return {
    byName: new Map([
      ["Tasks", { name: "Tasks", path: "src/app/pages/tasks/Tasks.herdr" }],
      [
        "AgentSettings",
        { name: "AgentSettings", path: "src/app/pages/agent-settings/AgentSettings.herdr" },
      ],
    ]),
    views: new Set<string>(),
    edges: new Map<string, readonly string[]>(),
    unused: [] as string[],
  };
}

function compileInline(source: string): { code: string; compiled: CompiledMain } {
  const root = fileURLToPath(new URL("../../../../../", import.meta.url));
  const layoutSrc = '<template><row id="root" /></template>';
  const { code } = compileMain(
    parseHerdr(source, "src/app/main.herdr"),
    parseHerdr(layoutSrc, "src/app/layouts/main.herdr"),
    inlineGraph(),
    root,
  );
  return { code, compiled: evaluate(code) };
}

function errorMessageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof HerdrCompileError) {
      return error.message;
    }
    throw error;
  }
  throw new Error("expected a HerdrCompileError");
}

const MOD_SCRIPT =
  '<script setup lang="ts">import * as MOD_IDS from "@/settings/definitions/mod-ids";</script>\n';

test.each([
  {
    name: "lazy tag goes to lazyRoles",
    source: MOD_SCRIPT + '<template><Tasks :role="MOD_IDS.MOD__TASKS_ID" lazy /></template>',
    lazy: true,
    error: "",
  },
  {
    name: "eager tag stays in roles",
    source: MOD_SCRIPT + '<template><Tasks :role="MOD_IDS.MOD__TASKS_ID" /></template>',
    lazy: false,
    error: "",
  },
  {
    name: "mixed declarations fail",
    source:
      MOD_SCRIPT +
      '<template><AgentSettings :role="MOD_IDS.MOD__AGENT_SETTINGS_ID" lazy /><AgentSettings :role="MOD_IDS.MOD__AGENT_SETTINGS_ID" /></template>',
    lazy: false,
    error: "is lazy in one place and eager in another",
  },
  {
    name: "statically imported lazy tag fails",
    source:
      '<script setup lang="ts">import * as MOD_IDS from "@/settings/definitions/mod-ids";\nimport Tasks from "@/app/pages/tasks/Tasks.herdr";</script>\n<template><Tasks :role="MOD_IDS.MOD__TASKS_ID" lazy /></template>',
    lazy: true,
    error: "must not be imported in main.herdr",
  },
])("$name", async ({ source, lazy, error }) => {
  if (error) {
    expect(errorMessageOf(() => compileInline(source))).toContain(error);
    return;
  }
  const { code, compiled } = compileInline(source);
  if (lazy) {
    expect(Object.keys(compiled.roles)).toEqual([]);
    expect(await compiled.lazyRoles[modIds.MOD__TASKS_ID]?.()).toEqual({ default: Tasks });
    expect(code).not.toContain("import Tasks from");
    return;
  }
  expect(compiled.roles[modIds.MOD__TASKS_ID]).toBe(Tasks);
  expect(compiled.lazyRoles).toEqual({});
});

let cached: Promise<CompiledMain> | undefined;

function loadMain(): Promise<CompiledMain> {
  cached ??= (async () => {
    const mainSource = readFileSync(
      fileURLToPath(new URL("../../../../app/main.herdr", import.meta.url)),
      "utf8",
    );
    const layoutSource = readFileSync(
      fileURLToPath(new URL("../../../../app/layouts/main.herdr", import.meta.url)),
      "utf8",
    );
    const root = fileURLToPath(new URL("../../../../../", import.meta.url));
    const graph = buildGraph(discoverHerdr(root), (path) => readFileSync(join(root, path), "utf8"));
    const sfc = parseHerdr(mainSource, "src/app/main.herdr");
    const layout = parseHerdr(layoutSource, "src/app/layouts/main.herdr");
    const { code } = compileMain(sfc, layout, graph, root);
    return evaluate(code);
  })();
  return cached;
}

test.each([
  {
    name: "MOD__AGENT_LAUNCH_OPTIONS_ID",
    role: modIds.MOD__AGENT_LAUNCH_OPTIONS_ID,
    view: AgentLaunchOptions,
  },
  {
    name: "MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID",
    role: modIds.MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID,
    view: RightSidebarPlaceholders,
  },
  {
    name: "MOD__SIDEBAR_PROJECTS_ID",
    role: modIds.MOD__SIDEBAR_PROJECTS_ID,
    view: SidebarProjects,
  },
  { name: "MOD__STATUS_PORTS_ID", role: modIds.MOD__STATUS_PORTS_ID, view: PortsButton },
  { name: "MOD__CONFIRM_ID", role: modIds.MOD__CONFIRM_ID, view: Confirm },
  { name: "MOD__WELCOME_PAGE_ID", role: modIds.MOD__WELCOME_PAGE_ID, view: WelcomePage },
  {
    name: "MOD__FLOATING_WORKSPACE_ID",
    role: modIds.MOD__FLOATING_WORKSPACE_ID,
    view: FloatingWorkspace,
  },
  { name: "MOD__SPLIT_MENU_ID", role: modIds.MOD__SPLIT_MENU_ID, view: SplitMenu },
  { name: "MOD__TASKS_ID", role: modIds.MOD__TASKS_ID, view: Tasks },
  {
    name: "MOD__WORKSPACE_SETTINGS_ID",
    role: modIds.MOD__WORKSPACE_SETTINGS_ID,
    view: WorkspaceSettings,
  },
  {
    name: "MOD__RIGHT_SIDEBAR_AGENTS_ID",
    role: modIds.MOD__RIGHT_SIDEBAR_AGENTS_ID,
    view: RightSidebarAgents,
  },
  {
    name: "MOD__RIGHT_SIDEBAR_HEADER_ID",
    role: modIds.MOD__RIGHT_SIDEBAR_HEADER_ID,
    view: RightSidebarHeader,
  },
  { name: "MOD__DIFF_ID", role: modIds.MOD__DIFF_ID, view: Diff },
  { name: "MOD__WORKTREE_ID", role: modIds.MOD__WORKTREE_ID, view: Worktree },
  { name: "MOD__CONTEXT_MENU_ID", role: modIds.MOD__CONTEXT_MENU_ID, view: Menu },
  { name: "MOD__NEW_TAB_MENU_ID", role: modIds.MOD__NEW_TAB_MENU_ID, view: NewTabMenu },
  { name: "MOD__HANDOFF_ID", role: modIds.MOD__HANDOFF_ID, view: HandoffDialog },
  { name: "MOD__PANE_HEADER_ID", role: modIds.MOD__PANE_HEADER_ID, view: PaneHeader },
  { name: "MOD__BOTTOM_NAVIGATION_ID", role: modIds.MOD__BOTTOM_NAVIGATION_ID, view: Navigation },
  { name: "MOD__USAGE_STATS_ID", role: modIds.MOD__USAGE_STATS_ID, view: StatsDialog },
  {
    name: "MOD__BOTTOM_ATTENTION_ID",
    role: modIds.MOD__BOTTOM_ATTENTION_ID,
    view: AgentsAndUpdatesButton,
  },
  {
    name: "MOD__BOTTOM_KEEP_AWAKE_ID",
    role: modIds.MOD__BOTTOM_KEEP_AWAKE_ID,
    view: KeepAwake,
  },
  {
    name: "MOD__BOTTOM_RESOURCE_MANAGER_ID",
    role: modIds.MOD__BOTTOM_RESOURCE_MANAGER_ID,
    view: ResourceManagerButton,
  },
  {
    name: "MOD__BOTTOM_FLOATING_WORKSPACE_ID",
    role: modIds.MOD__BOTTOM_FLOATING_WORKSPACE_ID,
    view: FloatingWorkspaceButton,
  },
  {
    name: "MOD__BOTTOM_WORKSPACE_CLEANUP_ID",
    role: modIds.MOD__BOTTOM_WORKSPACE_CLEANUP_ID,
    view: WorkspaceCleanupButton,
  },
  { name: "MOD__AGENT_SETTINGS_ID", role: modIds.MOD__AGENT_SETTINGS_ID, view: AgentSettings },
  { name: "MOD__FILES_ID", role: modIds.MOD__FILES_ID, view: Files },
  {
    name: "MOD__BOTTOM_STATUS_BAR_ID",
    role: modIds.MOD__BOTTOM_STATUS_BAR_ID,
    view: StatusBarButton,
  },
  { name: "MOD__CHANGES_ID", role: modIds.MOD__CHANGES_ID, view: Changes },
  { name: "MOD__HEADER_ID", role: modIds.MOD__HEADER_ID, view: Tabs },
])("$name", async ({ name, role, view }) => {
  const { roles, lazyRoles } = await loadMain();
  if (LAZY_ROLE_NAMES.has(name)) {
    expect(roles[role]).toBeUndefined();
    expect((await lazyRoles[role]?.())?.default).toBe(view);
    return;
  }
  expect(roles[role]).toBe(view);
});

const LAZY_ROLE_NAMES: ReadonlySet<string> = new Set([
  "MOD__AGENT_SETTINGS_ID",
  "MOD__AGENT_LAUNCH_OPTIONS_ID",
  "MOD__FILES_ID",
  "MOD__CHANGES_ID",
  "MOD__RIGHT_SIDEBAR_AGENTS_ID",
  "MOD__USAGE_STATS_ID",
  "MOD__WORKTREE_ID",
  "MOD__DIFF_ID",
  "MOD__TASKS_ID",
  "MOD__FLOATING_WORKSPACE_ID",
  "MOD__HANDOFF_ID",
  "MOD__SPLIT_MENU_ID",
  "MOD__WELCOME_PAGE_ID",
  "MOD__CONTEXT_MENU_ID",
  "MOD__NEW_TAB_MENU_ID",
]);

test("roles and lazyRoles together have exactly 30 keys", async () => {
  const { roles, lazyRoles } = await loadMain();
  expect(Object.keys(roles)).toHaveLength(15);
  expect(Object.keys(lazyRoles)).toHaveLength(15);
  expect(new Set([...Object.keys(roles), ...Object.keys(lazyRoles)])).toHaveLength(30);
});

test("plugin route compiles main.herdr", () => {
  expect(Object.keys(routedRoles)).toHaveLength(15);
  expect(Object.keys(routedLazyRoles)).toHaveLength(15);
  expect(routedEntries).toHaveLength(33);
});

const MIGRATED_SOURCES: ReadonlyMap<string, string> = new Map([
  ["MOD__BOTTOM_KEEP_AWAKE_ID:main.js", "src/app/components/footer/keep-awake/KeepAwake.herdr"],
  [
    "MOD__BOTTOM_ATTENTION_ID:main.js",
    "src/app/components/footer/attention/AgentsAndUpdatesButton.herdr",
  ],
  ["MOD__STATUS_PORTS_ID:main.js", "src/app/components/footer/ports/PortsButton.herdr"],
  [
    "MOD__BOTTOM_RESOURCE_MANAGER_ID:main.js",
    "src/app/components/footer/resource-manager/ResourceManagerButton.herdr",
  ],
  [
    "MOD__BOTTOM_FLOATING_WORKSPACE_ID:main.js",
    "src/app/components/footer/floating-workspace/FloatingWorkspaceButton.herdr",
  ],
  [
    "MOD__BOTTOM_WORKSPACE_CLEANUP_ID:main.js",
    "src/app/components/footer/workspace-cleanup/WorkspaceCleanupButton.herdr",
  ],
  ["MOD__BOTTOM_NAVIGATION_ID:main.js", "src/app/components/footer/navigation/Navigation.herdr"],
  ["MOD__USAGE_STATS_ID:main.js", "src/app/components/footer/navigation/StatsDialog.herdr"],
  [
    "MOD__BOTTOM_STATUS_BAR_ID:main.js",
    "src/app/components/footer/status-bar/StatusBarButton.herdr",
  ],
  ["MOD__HEADER_ID:main.js", "src/app/components/header/Tabs.herdr"],
  ["MOD__SIDEBAR_PROJECTS_ID:main.js", "src/app/components/left-sidebar/SidebarProjects.herdr"],
  ["MOD__WORKSPACE_SETTINGS_ID:main.js", "src/app/components/left-sidebar/WorkspaceSettings.herdr"],
  ["MOD__PANE_HEADER_ID:main.js", "src/app/components/terminal-panel/PaneHeader.herdr"],
  ["MOD__DIFF_ID:main.js", "src/app/components/terminal-panel/Diff.herdr"],
  [
    "MOD__RIGHT_SIDEBAR_AGENTS_ID:main.js",
    "src/app/components/right-sidebar/RightSidebarAgents.herdr",
  ],
  [
    "MOD__RIGHT_SIDEBAR_HEADER_ID:main.js",
    "src/app/components/right-sidebar/RightSidebarHeader.herdr",
  ],
  [
    "MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID:main.js",
    "src/app/components/right-sidebar/RightSidebarPlaceholders.herdr",
  ],
  ["MOD__FILES_ID:main.js", "src/app/components/right-sidebar/file-explorer/Files.herdr"],
  ["MOD__CHANGES_ID:main.js", "src/app/components/right-sidebar/Changes.herdr"],
  ["MOD__FLOATING_WORKSPACE_ID:main.js", "src/app/components/floating/FloatingWorkspace.herdr"],
  ["MOD__CONFIRM_ID:main.js", "src/app/overlays/dialogs/Confirm.herdr"],
  [
    "MOD__AGENT_LAUNCH_OPTIONS_ID:main.js",
    "src/app/overlays/agent-launch-options/AgentLaunchOptions.herdr",
  ],
  ["MOD__NEW_TAB_MENU_ID:main.js", "src/app/overlays/new-tab-menu/NewTabMenu.herdr"],
  ["MOD__WORKTREE_ID:main.js", "src/app/overlays/worktree-dialog/Worktree.herdr"],
  ["MOD__CONTEXT_MENU_ID:main.js", "src/app/overlays/context-menu/Menu.herdr"],
  ["MOD__HANDOFF_ID:main.js", "src/app/overlays/agent-handoff/HandoffDialog.herdr"],
  ["MOD__SPLIT_MENU_ID:main.js", "src/app/overlays/split-menu/SplitMenu.herdr"],
  ["MOD__WELCOME_PAGE_ID:main.js", "src/app/pages/welcome/WelcomePage.herdr"],
  ["MOD__AGENT_SETTINGS_ID:main.js", "src/app/pages/agent-settings/AgentSettings.herdr"],
  ["MOD__TASKS_ID:main.js", "src/app/pages/tasks/Tasks.herdr"],
]);

test("entries match build-entries.json", async () => {
  const { entries } = await loadMain();
  const expected = loadSourceEntries();
  const generatedPairs = entries.map((entry) => `${entry.mod} ${entry.file}`).sort();
  const expectedPairs = expected.map((entry) => `${entry.mod} ${entry.file}`).sort();
  expect(generatedPairs).toEqual(expectedPairs);
  const expectedSources = new Map(
    expected.map((entry) => [`${entry.mod}:${entry.file}`, entry.source]),
  );
  for (const entry of entries) {
    if (entry.mod === "MOD__CORE_ID" && entry.file === "main.js") continue;
    const key = `${entry.mod}:${entry.file}`;
    expect(entry.source).toBe(MIGRATED_SOURCES.get(key) ?? expectedSources.get(key));
  }
});
