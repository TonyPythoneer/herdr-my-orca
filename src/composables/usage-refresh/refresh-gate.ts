import { STATUS_BAR__MIN_REFRESH_INTERVAL_MS } from "../../config/system-settings/status-bar.js";

export type RefreshGate = { isRefreshing: boolean; lastRefresh: number };

export function canStartUsageRefresh(gate: RefreshGate, now: number, force: boolean): boolean {
  if (gate.isRefreshing) return false;
  return force || now - gate.lastRefresh >= STATUS_BAR__MIN_REFRESH_INTERVAL_MS;
}
