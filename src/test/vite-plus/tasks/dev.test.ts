import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { createRebuildQueue, isWatchedPath } from "@/vite-plus/tasks/dev/dev";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createRebuildQueue", () => {
  test("coalesces saves within the debounce window", async () => {
    const rebuild = vi.fn(async () => true);
    const apply = vi.fn(async () => {});
    const queue = createRebuildQueue(rebuild, apply, 150);
    queue.notify("a.ts");
    queue.notify("b.ts");
    queue.notify("c.ts");
    await vi.advanceTimersByTimeAsync(150);
    await queue.idle();
    expect(rebuild).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  test("coalesces saves during a running build", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const rebuild = vi.fn(async () => {
      calls += 1;
      if (calls === 1) await gate;
      return true;
    });
    const apply = vi.fn(async () => {});
    const queue = createRebuildQueue(rebuild, apply, 150);
    queue.notify("a.ts");
    await vi.advanceTimersByTimeAsync(150);
    expect(rebuild).toHaveBeenCalledTimes(1);
    for (let index = 0; index < 5; index++) queue.notify(`b${index}.ts`);
    release();
    await vi.advanceTimersByTimeAsync(150);
    await queue.idle();
    expect(rebuild).toHaveBeenCalledTimes(2);
    expect(apply).toHaveBeenCalledTimes(2);
  });

  test("skips apply when build fails", async () => {
    const rebuild = vi.fn(async () => false);
    const apply = vi.fn(async () => {});
    const queue = createRebuildQueue(rebuild, apply, 150);
    queue.notify("a.ts");
    await vi.advanceTimersByTimeAsync(150);
    await queue.idle();
    expect(rebuild).toHaveBeenCalledTimes(1);
    expect(apply).not.toHaveBeenCalled();
  });
});

describe("isWatchedPath", () => {
  test.each([
    ["a TypeScript source", "src/app/regions/a.ts", true],
    ["a TSX source", "src/app/regions/a.tsx", true],
    ["a JSON config", "src/settings/a.json", true],
    ["an SVG asset", "src/assets/a.svg", true],
    ["a test file", "src/app/regions/a.test.ts", false],
    ["a test TSX file", "src/app/regions/a.test.tsx", false],
    ["a dependency file", "node_modules/pkg/a.ts", false],
    ["a distribution file", "dist/mods/orca/a.js", false],
    ["a vite cache file", ".vite/debug/a.json", false],
    ["an unsupported extension", "src/app/regions/a.css", false],
  ])("returns %s decision for %s", (_name, path, expected) => {
    expect(isWatchedPath(path as string)).toBe(expected);
  });
});
