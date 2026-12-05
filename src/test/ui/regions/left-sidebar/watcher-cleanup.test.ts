import { expect, test, vi } from "vite-plus/test";
import type { AsyncContext, Context } from "../../../stubs/gpui-kit.ts";

const host = vi.hoisted(() => ({ watches: [] as { cancelled: boolean }[] }));

vi.mock("../../../stubs/herdr.ts", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  watchFolder: () => {
    const watch = Object.assign(new Promise<string[]>(() => undefined), {
      cancelled: false,
      cancel() {
        watch.cancelled = true;
      },
    });
    host.watches.push(watch);
    return watch;
  },
}));

const { default: SidebarProjects } =
  await import("../../../../ui/regions/left-sidebar/native-sidebar-projects.ts");

test("closing the projects view cancels every active folder watch", () => {
  const view = Object.assign(new SidebarProjects(), {
    watching: new Map(),
    refreshTimers: [],
    retainedRows: new Map(),
    git: {},
    closed: false,
  });
  const cx = { spawn: () => undefined } as unknown as AsyncContext;
  view.watch("/repo-a", cx);
  view.watch("/repo-b", cx);
  view.watch("/repo-a", cx);
  expect(host.watches).toHaveLength(2);
  view.close();
  expect(host.watches.map((watch) => watch.cancelled)).toEqual([true, true]);
  expect(view.watching.size).toBe(0);
  view.watch("/repo-c", cx);
  expect(host.watches).toHaveLength(2);
});

test("discovered worktree previews toggle independently of persistent project visibility", async () => {
  const { discoveredVisibility } =
    await import("../../../../stores/workspace/discovered-visibility.ts");
  const { projectWorktreePlan, where } =
    await import("../../../../services/worktrees/worktree-plan.ts");
  const { setAgentConfigRuntime, clearAgentConfigRuntime } =
    await import("../../../support/agent-config-runtime.ts");
  const { SIDEBAR_PROJECTS__DISCOVERED_TOGGLE_ID_PREFIX } =
    await import("../../../../config/definitions/ui-ids/sidebar-projects-ids.ts");
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, text: string) => store.set(key, text),
  });
  try {
    const view = new SidebarProjects();
    const space = { id: "repo", folder: "/r" };
    const repo = JSON.stringify([null, "/r/.git"]);
    view.plan = projectWorktreePlan({
      spaces: [space],
      gitState: {
        [where(space)]: {
          repo,
          top: "/r",
          worktrees: [{ path: "/r" }, { path: "/r/.worktrees/example", branch: "example" }],
        },
      },
      options: { groupBy: "repo" },
    });
    vi.spyOn(view, "notify").mockImplementation(() => {});
    const runtime = setAgentConfigRuntime({ key: "workspace-card", argv: [] });
    const color = "#999";
    const theme = Object.fromEntries(
      [
        "accent",
        "ansi2",
        "ansi3",
        "blocked",
        "border",
        "chrome",
        "dim",
        "done",
        "foreground",
        "hover",
        "muted",
        "raised",
        "ring",
        "surface",
      ].map((key) => [key, color]),
    ) as Parameters<typeof view.discoveredNotice>[1];
    const cx = {} as Context;
    const discovered = view.discoveredFor(repo);
    expect(discovered.map((row) => row.w.name)).toEqual(["example"]);
    expect(view.workspaceRowVisible(discovered[0])).toBe(false);
    expect(view.discoveredNotice(repo, theme)).toHaveLength(1);
    const id = `${SIDEBAR_PROJECTS__DISCOVERED_TOGGLE_ID_PREFIX}${encodeURIComponent(repo)}`;
    const toggle = runtime.handlers.find(
      ([event, , owner]) => event === "on_click" && owner === id,
    );
    expect(toggle).toBeDefined();
    toggle?.[1]({}, cx);
    expect(view.expandedDiscovered.has(repo)).toBe(true);
    expect(discoveredVisibility(repo)).toBeUndefined();
    view.changeDiscoveredVisibility(repo, "dismissed", cx);
    expect(discoveredVisibility(repo)).toBe("dismissed");
    expect(view.discoveredNotice(repo, theme)).toHaveLength(0);
    view.changeDiscoveredVisibility(repo, "shown", cx);
    expect(discoveredVisibility(repo)).toBe("shown");
    expect(view.workspaceRowVisible(discovered[0])).toBe(true);
    expect(view.expandedDiscovered.has(repo)).toBe(false);
  } finally {
    clearAgentConfigRuntime();
    vi.unstubAllGlobals();
  }
});
