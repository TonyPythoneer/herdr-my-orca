import assert from "node:assert/strict";
import { expect, test, vi } from "vite-plus/test";
import type { AsyncContext } from "../../stubs/gpui-kit.ts";
import { seedWindowState } from "../../../stores/workspace/window-state.ts";

const host = vi.hoisted(() => ({ window: (): unknown => null }));

vi.mock("../../stubs/herdr.ts", () => ({ window: () => host.window() }));

function fakeTimers() {
  const pending: { ms: number; fn: (cx: AsyncContext) => void; cancelled: boolean }[] = [];
  const cx = {
    timer: {
      after(ms: number, fn: (cx: AsyncContext) => void) {
        const task = {
          ms,
          fn,
          cancelled: false,
          cancel() {
            task.cancelled = true;
          },
          is_done: () => task.cancelled,
        };
        pending.push(task);
        return task;
      },
    },
  } as unknown as AsyncContext;
  const runNext = () => {
    const task = pending.shift();
    if (task && !task.cancelled) task.fn(cx);
    return task;
  };
  return { cx, pending, runNext };
}

test("seeds as soon as the window exists", () => {
  const { cx, runNext } = fakeTimers();
  const seeded: unknown[] = [];
  host.window = () => null;
  seedWindowState(cx, null, (state) => seeded.push(state));
  runNext();
  host.window = () => ({ w: 1 });
  expect(runNext()).toBeDefined();
  assert.deepEqual(seeded, [{ w: 1 }]);
});

test("cancelling stops the retry chain before the window is ever read again", () => {
  const { cx, pending, runNext } = fakeTimers();
  const seeded: unknown[] = [];
  host.window = () => null;
  const task = seedWindowState(cx, null, (state) => seeded.push(state));
  runNext();
  assert.equal(pending.length, 1);
  task.cancel();
  host.window = () => ({ w: 2 });
  runNext();
  assert.deepEqual(seeded, []);
  assert.equal(task.is_done(), true);
});

test("an existing window state schedules nothing", () => {
  const { cx, pending } = fakeTimers();
  const task = seedWindowState(cx, { w: 3 } as never, () => undefined);
  assert.equal(pending.length, 0);
  assert.equal(task.is_done(), true);
});
