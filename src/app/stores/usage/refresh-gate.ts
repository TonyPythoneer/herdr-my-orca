import { BOTTOM_STATUS_BAR__MIN_REFRESH_INTERVAL_MS } from "@/settings/system-settings/bottom-status-bar-policy";
import { USAGE__LOCAL_PENDING_TIMEOUT_MS } from "@/settings/system-settings/usage-policy";

export type RefreshGate = { isRefreshing: boolean; lastRefresh: number; refreshingAt?: number };

export function isLocalRefreshPending(gate: RefreshGate, now: number): boolean {
  if (!gate.isRefreshing) return false;
  return (
    gate.refreshingAt === undefined || now - gate.refreshingAt < USAGE__LOCAL_PENDING_TIMEOUT_MS
  );
}

export function canStartUsageRefresh(gate: RefreshGate, now: number, force: boolean): boolean {
  if (isLocalRefreshPending(gate, now)) return false;
  return force || now - gate.lastRefresh >= BOTTOM_STATUS_BAR__MIN_REFRESH_INTERVAL_MS;
}
