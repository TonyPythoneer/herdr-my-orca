import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  nextResetCountdownTickDelay,
  ResetCountdownClock,
} from "../../../../src/composables/bottom-status-bar/reset-countdown-clock.js";

const minute = 60_000;
test("the shared clock aligns minute and hour refreshes just after boundaries", () => {
  assert.equal(nextResetCountdownTickDelay([1_000 + 40 * minute], 1_000), 59_001);
  assert.equal(nextResetCountdownTickDelay([1_000 + 24 * 60 * minute + 1_000], 1_000), 3_599_001);
  assert.equal(nextResetCountdownTickDelay([0, "bad"], 1_000), null);
});

test("the shared clock ticks immediately, schedules one timer, and stops stale work", async () => {
  const clock = new ResetCountdownClock();
  let work: ((cx: { sleep(ms: number): Promise<void> }) => unknown) | undefined;
  const delays: number[] = [];
  let ticks = 0;
  const cx = {
    spawn: (job: (cx: { sleep(ms: number): Promise<void> }) => unknown) => (work = job),
    sleep: async (ms: number) => {
      delays.push(ms);
    },
  };
  clock.start(
    cx,
    () => [Date.now() + minute],
    () => {
      ticks++;
      if (ticks === 2) clock.stop();
    },
  );
  assert.equal(ticks, 1);
  await work?.(cx);
  assert.equal(ticks, 2);
  assert.equal(delays.length, 1);
  clock.stop();
  await work?.(cx);
  assert.equal(ticks, 2);
});
