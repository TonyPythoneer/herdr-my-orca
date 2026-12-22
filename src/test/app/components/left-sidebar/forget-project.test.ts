import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import type { Context } from "@/test/stubs/gpui-kit";

const host = vi.hoisted(() => ({
  shared: new Map<string, unknown>(),
  spaces: [] as Array<{ id: string; folder: string }>,
}));

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  shared: (key: string) => host.shared.get(key),
  setShared: (key: string, value: unknown) => host.shared.set(key, value),
  spaces: () => host.spaces,
}));

const { default: SidebarProjects } =
  await import("@/app/components/left-sidebar/SidebarProjects.herdr");
const { readUserProjects, registerUserProjects } =
  await import("@/app/stores/workspace/project-catalog");
const { projectForgetState } = await import("@/app/stores/workspace/sidebar-projects-state");

const keyOf = (folder: string) => JSON.stringify([null, folder]);
const repo = JSON.stringify([null, "/doggo/.git"]);
const other = JSON.stringify([null, "/other/.git"]);

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
});

afterEach(() => {
  host.shared.clear();
  host.spaces = [];
  vi.unstubAllGlobals();
});

test.each([
  {
    name: "a closed project leaves the saved catalog and the git cache",
    open: [],
    uncached: [],
    saved: ["/other"],
    cached: [keyOf("/other")],
  },
  {
    name: "a repo with an open worktree stays saved so the space is not hidden",
    open: [{ id: "wt", folder: "/doggo-wt" }],
    uncached: [],
    saved: ["/doggo", "/other"],
    cached: [keyOf("/doggo-wt"), keyOf("/other")],
  },
  {
    name: "an open worktree without its own git cache entry still keeps the repo saved",
    open: [],
    uncached: [{ id: "new", folder: "/doggo-new" }],
    saved: ["/doggo", "/other"],
    cached: [keyOf("/other")],
  },
])("$name", ({ open, uncached, saved, cached }) => {
  registerUserProjects(["/doggo", "/other"], null);
  host.spaces = [...open, ...uncached];
  const view = Object.assign(new SidebarProjects(), {
    git: {
      [keyOf("/doggo")]: { repo, worktrees: [{ path: "/doggo-new" }] },
      ...Object.fromEntries(open.map((space) => [keyOf(space.folder), { repo }])),
      [keyOf("/other")]: { repo: other },
    },
    checked: {},
    pending: new Set<string>(),
    unsure: new Set<string>(),
    watching: new Map(),
  });
  vi.spyOn(view, "notify").mockImplementation(() => {});
  projectForgetState.set({ repo, at: 0 });

  view.forgetProject({} as Context);

  expect(readUserProjects().map((project) => project.folder)).toEqual(saved);
  expect(Object.keys(view.git)).toEqual(cached);
});
