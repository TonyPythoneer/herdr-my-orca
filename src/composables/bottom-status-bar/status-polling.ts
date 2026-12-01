import { nextCommand } from "herdr";
import {
  BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS,
  BOTTOM_STATUS_BAR__GATEWAY_REFRESH_INTERVAL_MS,
} from "../../config/system-settings/bottom-status-bar-policy.js";
import { readProviderUsage, watchUsageFolders } from "../../services/usage/usage-sources.js";
import { readGatewayUsage } from "../../services/usage/gateway-usage.js";
import type { UsageReading } from "../../services/usage/usage.js";
import { canStartUsageRefresh } from "../usage-refresh/refresh-gate.js";
import type { Cx } from "../../services/worktrees/follow-terminal.js";

export type StatusPollingHandlers = {
  refreshGateway(cx: Cx): void;
  refreshUsage(cx: Cx, force?: boolean): void;
  startFollow(cx: Cx): void;
};

export function startStatusPolling(cx: Cx, handlers: StatusPollingHandlers): () => void {
  let active = true;
  const timers = [
    cx.timer.every(BOTTOM_STATUS_BAR__GATEWAY_REFRESH_INTERVAL_MS, (tickCx) => {
      if (active) handlers.refreshGateway(tickCx);
    }),
  ];
  handlers.refreshGateway(cx);
  handlers.refreshUsage(cx);
  const cancelWatches = watchUsageFolders(cx, (jobCx) => {
    if (active) handlers.refreshUsage(jobCx);
  });
  handlers.startFollow(cx);
  cx.spawn(async (jobCx) => {
    while (active) {
      try {
        const command = await nextCommand();
        if (active && command === "refresh") handlers.refreshUsage(jobCx, true);
      } catch (error) {
        if (active) throw error;
        return;
      }
    }
  });
  timers.push(
    cx.timer.every(BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS, (tickCx) => {
      if (active) handlers.refreshUsage(tickCx);
    }),
  );
  return () => {
    active = false;
    for (const timer of timers)
      if (
        timer &&
        typeof timer === "object" &&
        "cancel" in timer &&
        typeof timer.cancel === "function"
      )
        timer.cancel();
    cancelWatches();
  };
}

export class StatusUsageCoordinator {
  readings: UsageReading[] | null = null;
  gatewayUsage: UsageReading[] = [];
  isRefreshing = false;
  lastRefresh = 0;
  gatewayRefreshing = false;
  private generation = 0;
  private active = true;
  private stopPolling: (() => void) | undefined;

  start(cx: Cx, startFollow: (cx: Cx) => void): void {
    this.stop();
    this.active = true;
    this.readings = null;
    this.gatewayUsage = [];
    this.lastRefresh = 0;
    this.stopPolling = startStatusPolling(cx, {
      refreshGateway: (jobCx) => this.refreshGatewayUsage(jobCx),
      refreshUsage: (jobCx, force) => this.refreshUsage(jobCx, force),
      startFollow,
    });
  }

  stop(): void {
    this.active = false;
    this.generation++;
    this.stopPolling?.();
    this.stopPolling = undefined;
    this.isRefreshing = false;
    this.gatewayRefreshing = false;
  }

  refreshGatewayUsage(cx: Cx): void {
    if (!this.active || this.gatewayRefreshing) return;
    this.gatewayRefreshing = true;
    const generation = this.generation;
    cx.spawn(async (jobCx) => {
      try {
        const readings = await readGatewayUsage();
        if (generation === this.generation && readings !== null) this.gatewayUsage = readings;
      } catch {
      } finally {
        if (generation === this.generation) {
          this.gatewayRefreshing = false;
          jobCx.notify();
        }
      }
    });
  }

  refreshUsage(cx: Cx, force = false): void {
    const now = Date.now();
    if (!this.active || !canStartUsageRefresh(this, now, force)) return;
    this.isRefreshing = true;
    this.lastRefresh = now;
    const generation = this.generation;
    cx.notify();
    cx.spawn(async (jobCx) => {
      try {
        const readings = await readProviderUsage();
        if (generation === this.generation) this.readings = readings;
      } catch {
      } finally {
        if (generation === this.generation) {
          this.isRefreshing = false;
          jobCx.notify();
        }
      }
    });
  }
}
