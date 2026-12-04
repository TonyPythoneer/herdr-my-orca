import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { formatResetDuration } from "../../../../src/services/usage/reset-duration.js";

const now = Date.UTC(2026, 0, 1);

test("reset durations floor into the contracted minute, hour and day labels", () => {
  assert.equal(formatResetDuration(now + 59_999, now), "0m");
  assert.equal(formatResetDuration(now + 47 * 60_000 + 59_999, now), "47m");
  assert.equal(formatResetDuration(now + (3 * 60 + 54) * 60_000 + 59_999, now), "3h 54m");
  assert.equal(formatResetDuration(now + (6 * 24 + 7) * 3_600_000 + 59_999, now), "6d 7h");
});

test("compact labels omit secondary units and expired values read now", () => {
  assert.equal(formatResetDuration(now + (3 * 60 + 54) * 60_000, now, true), "3h");
  assert.equal(formatResetDuration(now + (6 * 24 + 7) * 3_600_000, now, true), "6d");
  assert.equal(formatResetDuration(now, now), "now");
  assert.equal(formatResetDuration("bad timestamp", now), "");
});
