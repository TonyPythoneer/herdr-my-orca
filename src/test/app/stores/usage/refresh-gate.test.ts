import { expect, it } from "vite-plus/test";
import { canStartUsageRefresh, isLocalRefreshPending } from "@/app/stores/usage/refresh-gate";
import { USAGE__LOCAL_PENDING_TIMEOUT_MS } from "@/settings/system-settings/usage-policy";

it("a refresh in flight blocks even a forced refresh", () => {
  expect(canStartUsageRefresh({ isRefreshing: true, lastRefresh: 0 }, 10_000, true)).toBe(false);
});

it("a stuck refresh stops pending and can restart after the local pending timeout", () => {
  const gate = { isRefreshing: true, lastRefresh: 0, refreshingAt: 0 };
  expect(isLocalRefreshPending(gate, USAGE__LOCAL_PENDING_TIMEOUT_MS - 1)).toBe(true);
  expect(isLocalRefreshPending(gate, USAGE__LOCAL_PENDING_TIMEOUT_MS)).toBe(false);
  expect(canStartUsageRefresh(gate, USAGE__LOCAL_PENDING_TIMEOUT_MS, true)).toBe(true);
  expect(canStartUsageRefresh(gate, USAGE__LOCAL_PENDING_TIMEOUT_MS - 1, true)).toBe(false);
});

it("a recent refresh blocks an automatic one but not a forced one", () => {
  const gate = { isRefreshing: false, lastRefresh: 9_000 };
  expect(canStartUsageRefresh(gate, 10_000, false)).toBe(false);
  expect(canStartUsageRefresh(gate, 10_000, true)).toBe(true);
  expect(canStartUsageRefresh(gate, 11_000, false)).toBe(true);
});
