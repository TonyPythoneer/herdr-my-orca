import type { AsyncContext } from "gpui-kit";
import { afterEach, expect, test, vi } from "vite-plus/test";
import {
  addBridgeContext,
  bridgeEvery,
  removeBridgeContext,
  watchFolderLoop,
} from "@/devtools/services/devtools-bridge";

type HostFiles = typeof globalThis & {
  __herdrWatchFolder?: (path: string) => Promise<string[]>;
};

const host = globalThis as HostFiles;
const owners: object[] = [];

afterEach(() => {
  for (const owner of owners.splice(0)) removeBridgeContext(owner);
  delete host.__herdrWatchFolder;
});

function fakeContext() {
  const tasks: { run(): void; cancelled: boolean }[] = [];
  const cx = {
    timer: {
      after(_ms: number, handler: (cx: AsyncContext) => void) {
        const task = { run: () => handler(cx), cancelled: false };
        tasks.push(task);
        return {
          cancel() {
            task.cancelled = true;
          },
          is_done: () => false,
        };
      },
    },
  } as unknown as AsyncContext;
  const owner = {};
  owners.push(owner);
  addBridgeContext(owner, cx);
  return {
    tasks,
    fire() {
      for (const task of tasks.splice(0)) if (!task.cancelled) task.run();
    },
  };
}

test("bridgeEvery rearms after the callback throws", () => {
  const context = fakeContext();
  let calls = 0;
  const task = bridgeEvery(1000, () => {
    calls = calls + 1;
    if (calls === 1 || calls === 3) throw new Error("tick failed");
  });
  context.fire();
  context.fire();
  context.fire();
  context.fire();
  expect(calls).toBe(4);
  task.cancel();
  context.fire();
  expect(calls).toBe(4);
});

test("watchFolderLoop retries after watch and onChange failures", async () => {
  const context = fakeContext();
  let watches = 0;
  host.__herdrWatchFolder = () => {
    watches = watches + 1;
    if (watches === 1) throw new Error("watch failed");
    if (watches === 2) return Promise.resolve(["/bridge/tree.json"]);
    return new Promise<string[]>(() => {});
  };
  let changes = 0;
  const watch = watchFolderLoop("/bridge", async () => {
    changes = changes + 1;
    if (changes === 1) throw new Error("change failed");
  });
  await vi.waitFor(() => expect(context.tasks.length).toBeGreaterThan(0));
  context.fire();
  await vi.waitFor(() => expect(changes).toBe(1));
  await vi.waitFor(() => expect(context.tasks.length).toBeGreaterThan(0));
  context.fire();
  await vi.waitFor(() => expect(context.tasks.length).toBeGreaterThan(0));
  context.fire();
  await vi.waitFor(() => expect(changes).toBeGreaterThanOrEqual(2));
  watch.cancel();
});
