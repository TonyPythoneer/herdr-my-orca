import { BOTTOM_STATUS_BAR__MIN_REFRESH_INTERVAL_MS } from "./status-bar-settings.js";

                                                
function canStartUsageRefresh(gate, now, force) {
	if (gate.isRefreshing) return false;
	return force || now - gate.lastRefresh >= 2e3;
}

export { canStartUsageRefresh };
