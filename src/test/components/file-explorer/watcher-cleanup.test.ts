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

const { default: Files } =
  await import("../../../../src/components/file-explorer/native-file-explorer");

test("stopping the explorer watch cancels the live folder watch and invalidates its loop", () => {
  const view = Object.assign(new Files(), { watchGeneration: 0, folderWatch: null, watched: null });
  let job: ((cx: AsyncContext) => unknown) | undefined;
  const cx = {
    spawn: (fn: (cx: AsyncContext) => unknown) => {
      job = fn;
    },
  } as unknown as AsyncContext;
  view.watch("/repo", cx);
  const running = job?.(cx);
  expect(host.watches).toHaveLength(1);
  view.stopWatching();
  expect(host.watches[0].cancelled).toBe(true);
  expect(view.folderWatch).toBeNull();
  expect(view.watched).toBeNull();
  expect(running).toBeInstanceOf(Promise);
});
