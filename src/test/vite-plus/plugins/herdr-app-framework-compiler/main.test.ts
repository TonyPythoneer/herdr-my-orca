import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import { parse } from "@babel/parser";
import * as modIds from "@/config/definitions/mod-ids";
import { loadSourceEntries } from "@/vite-plus/tasks/deploy/build-manifests";
import type { HerdrGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";
import { compileMain } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/main";
import { entries as routedEntries, roles as routedRoles } from "@/app/main.herdr";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import AgentLaunchOptions from "@/ui/overlays/agent-launch-options/native-agent-launch-options";
import RightSidebarPlaceholders from "@/ui/regions/right-sidebar/native-right-sidebar-placeholders";
import SidebarProjects from "@/ui/regions/left-sidebar/native-sidebar-projects";
import PortsButton from "@/ui/regions/bottom-ports/native-bottom-ports";
import Confirm from "@/ui/overlays/dialogs/native-confirm";
import WelcomePage from "@/ui/pages/welcome/native-welcome-page";
import FloatingWorkspace from "@/ui/overlays/floating-workspace/native-floating-workspace";
import SplitMenu from "@/ui/overlays/split-menu/native-split-menu";
import Tasks from "@/ui/pages/tasks/native-tasks";
import WorkspaceSettings from "@/ui/pages/workspace-settings/native-workspace-settings";
import RightSidebarAgents from "@/ui/regions/right-sidebar/native-right-sidebar-agents";
import RightSidebarHeader from "@/ui/regions/right-sidebar/native-right-sidebar-header";
import Diff from "@/ui/pages/diff/native-diff";
import Worktree from "@/ui/overlays/worktree-dialog/native-worktree-dialog";
import Menu from "@/ui/overlays/context-menu/native-context-menu";
import NewTabMenu from "@/ui/overlays/new-tab-menu/native-new-tab-menu";
import HandoffDialog from "@/ui/overlays/agent-handoff/native-agent-handoff";
import PaneHeader from "@/ui/regions/pane-header/native-pane-header";
import Navigation from "@/ui/regions/bottom-navigation/native-bottom-navigation";
import AgentsAndUpdatesButton from "@/ui/regions/bottom-attention/native-bottom-attention";
import KeepAwake from "@/app/components/footer/keep-awake/KeepAwake.herdr";
import ResourceManagerButton from "@/ui/regions/bottom-resource-manager/native-bottom-resource-manager";
import FloatingWorkspaceButton from "@/ui/regions/bottom-floating-workspace/native-bottom-floating-workspace";
import WorkspaceCleanupButton from "@/ui/regions/bottom-workspace-cleanup/native-bottom-workspace-cleanup";
import AgentSettings from "@/ui/pages/agent-settings/native-agent-settings";
import Files from "@/ui/regions/right-sidebar/file-explorer/native-file-explorer";
import StatusBarButton from "@/ui/regions/bottom-status-bar/native-bottom-status-bar";
import Changes from "@/ui/regions/source-control/native-source-control";
import Tabs from "@/ui/regions/header/native-tab-bar";

type BabelNode = { type: string; start: number; end: number; [key: string]: unknown };
type Entry = { mod: string; file: string; source: string };
type CompiledMain = { roles: Record<string, unknown>; entries: Entry[] };

const MODULES: Record<string, Record<string, unknown>> = {
  "@/config/definitions/mod-ids": modIds as unknown as Record<string, unknown>,
  "@/ui/overlays/agent-launch-options/native-agent-launch-options": { default: AgentLaunchOptions },
  "@/ui/regions/right-sidebar/native-right-sidebar-placeholders": {
    default: RightSidebarPlaceholders,
  },
  "@/ui/regions/left-sidebar/native-sidebar-projects": { default: SidebarProjects },
  "@/ui/regions/bottom-ports/native-bottom-ports": { default: PortsButton },
  "@/ui/overlays/dialogs/native-confirm": { default: Confirm },
  "@/ui/pages/welcome/native-welcome-page": { default: WelcomePage },
  "@/ui/overlays/floating-workspace/native-floating-workspace": { default: FloatingWorkspace },
  "@/ui/overlays/split-menu/native-split-menu": { default: SplitMenu },
  "@/ui/pages/tasks/native-tasks": { default: Tasks },
  "@/ui/pages/workspace-settings/native-workspace-settings": { default: WorkspaceSettings },
  "@/ui/regions/right-sidebar/native-right-sidebar-agents": { default: RightSidebarAgents },
  "@/ui/regions/right-sidebar/native-right-sidebar-header": { default: RightSidebarHeader },
  "@/ui/pages/diff/native-diff": { default: Diff },
  "@/ui/overlays/worktree-dialog/native-worktree-dialog": { default: Worktree },
  "@/ui/overlays/context-menu/native-context-menu": { default: Menu },
  "@/ui/overlays/new-tab-menu/native-new-tab-menu": { default: NewTabMenu },
  "@/ui/overlays/agent-handoff/native-agent-handoff": { default: HandoffDialog },
  "@/ui/regions/pane-header/native-pane-header": { default: PaneHeader },
  "@/ui/regions/bottom-navigation/native-bottom-navigation": { default: Navigation },
  "@/ui/regions/bottom-attention/native-bottom-attention": { default: AgentsAndUpdatesButton },
  "@/app/components/footer/keep-awake/KeepAwake.herdr": { default: KeepAwake },
  "@/ui/regions/bottom-resource-manager/native-bottom-resource-manager": {
    default: ResourceManagerButton,
  },
  "@/ui/regions/bottom-floating-workspace/native-bottom-floating-workspace": {
    default: FloatingWorkspaceButton,
  },
  "@/ui/regions/bottom-workspace-cleanup/native-bottom-workspace-cleanup": {
    default: WorkspaceCleanupButton,
  },
  "@/ui/pages/agent-settings/native-agent-settings": { default: AgentSettings },
  "@/ui/regions/right-sidebar/file-explorer/native-file-explorer": { default: Files },
  "@/ui/regions/bottom-status-bar/native-bottom-status-bar": { default: StatusBarButton },
  "@/ui/regions/source-control/native-source-control": { default: Changes },
  "@/ui/regions/header/native-tab-bar": { default: Tabs },
};

function evaluate(code: string): CompiledMain {
  const ast = parse(code, {
    sourceType: "module",
    plugins: ["typescript"],
  }) as unknown as { program: { body: BabelNode[] } };
  const locals: string[] = [];
  const values: unknown[] = [];
  const ranges: Array<{ start: number; end: number }> = [];
  for (const statement of ast.program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    ranges.push({ start: statement.start, end: statement.end });
    const specifier = statement.source as { value: string };
    const namespace = MODULES[specifier.value];
    if (!namespace) throw new Error(`unregistered module ${specifier.value}`);
    for (const item of (statement.specifiers as BabelNode[] | undefined) ?? []) {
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
      .replace(/export\s+const\s+entries/, "const entries") + "\nreturn { roles, entries };";
  const run = new Function(...locals, body) as (...args: unknown[]) => CompiledMain;
  return run(...values);
}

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
    const graph: HerdrGraph = {
      byName: new Map(),
      views: new Set(),
      edges: new Map(),
      unused: [],
    };
    const sfc = parseHerdr(mainSource, "src/app/main.herdr");
    const layout = parseHerdr(layoutSource, "src/app/layouts/main.herdr");
    const { code } = compileMain(sfc, layout, graph);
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
])("$name", async ({ role, view }) => {
  const { roles } = await loadMain();
  expect(roles[role]).toBe(view);
});

test("roles has exactly 29 keys", async () => {
  const { roles } = await loadMain();
  expect(Object.keys(roles)).toHaveLength(29);
});

test("plugin route compiles main.herdr", () => {
  expect(Object.keys(routedRoles)).toHaveLength(29);
  expect(routedEntries).toHaveLength(32);
});

const MIGRATED_SOURCES: ReadonlyMap<string, string> = new Map([
  ["MOD__BOTTOM_KEEP_AWAKE_ID:main.js", "src/app/components/footer/keep-awake/KeepAwake.herdr"],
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
