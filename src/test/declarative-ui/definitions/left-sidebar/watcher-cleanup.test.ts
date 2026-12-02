import { expect, test, vi } from "vite-plus/test";
import type { AsyncContext } from "gpui-kit";

const host = vi.hoisted(() => ({ watches: [] as { cancelled: boolean }[] }));

vi.mock("herdr", async (importOriginal) => ({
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
  await import("../../../../declarative-ui/definitions/left-sidebar/native-sidebar-projects");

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
