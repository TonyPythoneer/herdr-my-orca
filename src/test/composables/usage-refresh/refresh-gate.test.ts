import { expect, it } from "vite-plus/test";
import { canStartUsageRefresh } from "../../../../src/composables/usage-refresh/refresh-gate.js";

it("a refresh in flight blocks even a forced refresh", () => {
  expect(canStartUsageRefresh({ isRefreshing: true, lastRefresh: 0 }, 10_000, true)).toBe(false);
});

it("a recent refresh blocks an automatic one but not a forced one", () => {
  const gate = { isRefreshing: false, lastRefresh: 9_000 };
  expect(canStartUsageRefresh(gate, 10_000, false)).toBe(false);
  expect(canStartUsageRefresh(gate, 10_000, true)).toBe(true);
  expect(canStartUsageRefresh(gate, 11_000, false)).toBe(true);
});
