import { CLI_UPDATES__CHECK_INTERVAL_MS } from "../../../config/system-settings/cli-update-policy.js";
import {
  checkCliUpdate,
  CLI_UPDATE_AGENTS,
  type CliUpdate,
} from "../../../services/system/cli-updates.js";
import { shared, setShared, window as appWindow } from "herdr";
import { nextCommand } from "../../../apis/native/herdr/core-routing.js";
import {
  BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY,
  BOTTOM_STATUS_BAR__CLI_UPDATES_KEY,
  BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
} from "../../../config/definitions/bottom-status-bar-state.js";
import { USAGE__AGENT_SWITCH_POLL_INTERVAL_MS } from "../../../config/system-settings/usage-policy.js";
import { PROVIDER_ORDER } from "../../../config/definitions/status-bar-provider-logo-icons.js";
import {
  BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS,
  BOTTOM_STATUS_BAR__LOCAL_POLL_INTERVAL_MS,
} from "../../../config/system-settings/bottom-status-bar-policy.js";
import {
  readExtendedUsage,
  readLocalUsage,
  watchUsageFolders,
} from "../../../services/usage/usage-sources.js";
import type { UsageReading } from "../../../stores/usage/usage.js";
import { canStartUsageRefresh } from "../../../stores/usage/refresh-gate.js";
import type { Cx } from "../../../apis/native/herdr/follow-terminal.js";
import { reconcilePendingCodexReset } from "./codex-reset-sync.js";
import {
  enabledAgents,
  isAgentEnabled,
  providerEnabled,
  readAgentSwitchState,
  setAgentSwitches,
  type AgentSwitchState,
} from "../../../stores/agent/switches.js";

export type StatusPollingHandlers = {
  refreshUsage(cx: Cx, force?: boolean): void;
  startFollow(cx: Cx): void;
  checkCliUpdates(cx: Cx, force?: boolean): void;
  syncCodexReset(cx: Cx): void;
  refreshAgentSwitches?(cx: Cx): void;
  consumeRefreshRequest?(cx: Cx): void;
};

function changedProviders(previous: ReadonlySet<string>, next: ReadonlySet<string>): string[] {
  return PROVIDER_ORDER.filter(
    (provider) => providerEnabled(provider, previous) !== providerEnabled(provider, next),
  );
}

function agentSwitchStateChanged(previous: AgentSwitchState, next: AgentSwitchState): boolean {
  if (previous.disabled.size !== next.disabled.size) return true;
  if ([...next.disabled].some((key) => !previous.disabled.has(key))) return true;
  if (previous.installed?.size !== next.installed?.size) return true;
  return [...(next.installed ?? [])].some((key) => !previous.installed?.has(key));
}

export function startStatusPolling(cx: Cx, handlers: StatusPollingHandlers): () => void {
  let active = true;
  const timers: Array<ReturnType<typeof cx.timer.every>> = [];
  cx.spawn(async (jobCx) => {
    while (active) {
      try {
        const command = await nextCommand();
        if (active && command === "refresh") handlers.refreshUsage(jobCx, true);
        if (active && command === "sync-codex-reset") handlers.syncCodexReset(jobCx);
        if (active && command === "check-cli-updates") handlers.checkCliUpdates(jobCx, true);
      } catch (error) {
        if (active) throw error;
        return;
      }
    }
  });
  handlers.startFollow(cx);
  const cancelWatches = watchUsageFolders(cx, (jobCx) => {
    if (active) handlers.refreshUsage(jobCx);
  });
  let focused = appWindow()?.active ?? true;
  timers.push(
    cx.timer.every(BOTTOM_STATUS_BAR__LOCAL_POLL_INTERVAL_MS, (tickCx) => {
      if (active) {
        handlers.refreshUsage(tickCx);
        handlers.checkCliUpdates(tickCx);
      }
    }),
  );
  timers.push(
    cx.timer.every(USAGE__AGENT_SWITCH_POLL_INTERVAL_MS, (tickCx) => {
      if (!active) return;
      handlers.refreshAgentSwitches?.(tickCx);
      handlers.consumeRefreshRequest?.(tickCx);
      const next = appWindow()?.active ?? focused;
      if (!focused && next) handlers.refreshUsage(tickCx, true);
      focused = next;
    }),
  );
  handlers.refreshUsage(cx);
  handlers.checkCliUpdates(cx);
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
  cliUpdates: CliUpdate[] = [];
  private nextCliCheckAt = 0;
  isRefreshing = false;
  lastRefresh = 0;
  private generation = 0;
  private codexResetRevision = 0;
  private active = true;
  private local: UsageReading[] = [];
  private extended: UsageReading[] = [];
  private extendedStarted = false;
  private extendedPending = false;
  private extendedRefreshAt = 0;
  private stopPolling: (() => void) | undefined;
  private switchState: AgentSwitchState = { disabled: new Set(), installed: null };
  private providerEpoch = new Map<string, number>();
  private lastRefreshRequest = 0;
  private codexResetReconciled = false;

  start(cx: Cx, startFollow: (cx: Cx) => void): void {
    this.stop();
    this.active = true;
    this.readings = null;
    this.lastRefresh = 0;
    this.extended = [];
    this.local = [];
    this.extendedStarted = false;
    this.codexResetReconciled = false;
    this.lastRefreshRequest = Number(shared(BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY) ?? 0);
    const generation = this.generation;
    cx.spawn(async (jobCx) => {
      this.switchState = await readAgentSwitchState(true);
      if (!this.active || generation !== this.generation) return;
      setAgentSwitches(this.switchState.disabled);
      this.readings = PROVIDER_ORDER.filter((provider) =>
        providerEnabled(provider, enabledAgents(this.switchState)),
      ).map((provider) => ({
        provider,
        status: "unavailable" as const,
        label: "Loading usage…",
        statusLabel: "Loading usage…",
        rowState: "loading" as const,
        buckets: [],
      }));
      this.publish();
      this.stopPolling = startStatusPolling(jobCx, {
        refreshUsage: (tickCx, force) => this.refreshUsage(tickCx, force),
        startFollow,
        syncCodexReset: (tickCx) => this.syncCodexReset(tickCx),
        checkCliUpdates: (tickCx, force) => this.checkCliUpdates(tickCx, force),
        refreshAgentSwitches: (tickCx) => void this.refreshAgentSwitches(tickCx),
        consumeRefreshRequest: (tickCx) => this.consumeRefreshRequest(tickCx),
      });
    });
  }

  stop(): void {
    this.active = false;
    this.generation++;
    this.stopPolling?.();
    this.stopPolling = undefined;
    this.isRefreshing = false;
    this.extendedPending = false;
    this.extendedRefreshAt = 0;
    this.nextCliCheckAt = 0;
    this.cliUpdates = [];
    this.codexResetReconciled = false;
  }

  private publish(): void {
    const enabled = enabledAgents(this.switchState);
    const readings = [...(this.local ?? []), ...(this.extended ?? [])];
    this.readings = readings.filter((reading) => providerEnabled(reading.provider, enabled));
    this.cliUpdates = this.cliUpdates.filter((offer) => isAgentEnabled(offer.agent));
    setShared(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY, this.readings);
    setShared(BOTTOM_STATUS_BAR__CLI_UPDATES_KEY, this.cliUpdates);
  }

  private async refreshAgentSwitches(cx: Cx): Promise<void> {
    if (!this.active) return;
    try {
      const next = await readAgentSwitchState();
      if (!this.active) return;
      const previousEnabled = enabledAgents(this.switchState);
      const nextEnabled = enabledAgents(next);
      const changed = changedProviders(previousEnabled, nextEnabled);
      if (changed.length === 0 && !agentSwitchStateChanged(this.switchState, next)) return;
      this.switchState = next;
      setAgentSwitches(next.disabled);
      for (const provider of changed)
        this.providerEpoch.set(provider, (this.providerEpoch.get(provider) ?? 0) + 1);
      this.publish();
      cx.notify();
      if (changed.some((provider) => providerEnabled(provider, nextEnabled))) {
        if (nextEnabled?.has("codex") || next.installed === null) {
          reconcilePendingCodexReset();
          this.codexResetReconciled = true;
        }
        this.refreshUsage(cx, true);
      }
      this.checkCliUpdates(cx, true);
    } catch {}
  }

  consumeRefreshRequest(cx: Cx): void {
    const request = Number(shared(BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY) ?? 0);
    if (Number.isFinite(request) && request > this.lastRefreshRequest) {
      this.lastRefreshRequest = request;
      this.refreshUsage(cx, true);
    }
  }

  private syncCodexReset(cx: Cx): void {
    const reading = shared(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY) as UsageReading | null;
    if (reading?.provider !== "codex" || reading.status !== "ok") return;
    setShared(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY, null);
    this.codexResetRevision++;
    this.local = [...this.local.filter((entry) => entry.provider !== "codex"), reading];
    this.publish();
    cx.notify();
  }

  private checkCliUpdates(cx: Cx, force = false): void {
    const now = Date.now();
    if (!force && now < this.nextCliCheckAt) return;
    const generation = this.generation;
    const next = now + CLI_UPDATES__CHECK_INTERVAL_MS;
    this.nextCliCheckAt = next;
    cx.spawn(async (jobCx) => {
      const offers = await Promise.all(
        CLI_UPDATE_AGENTS.map((agent) =>
          isAgentEnabled(agent) ? checkCliUpdate(agent) : Promise.resolve(null),
        ),
      );
      if (generation !== this.generation || next !== this.nextCliCheckAt) return;
      this.cliUpdates = offers.filter(
        (offer): offer is CliUpdate => offer !== null && isAgentEnabled(offer.agent),
      );
      this.publish();
      jobCx.notify();
    });
  }

  private refreshExtendedUsage(cx: Cx, now: number, force: boolean): void {
    const generation = this.generation;
    if (
      !this.extendedPending &&
      (!this.extendedStarted ||
        force ||
        now - this.extendedRefreshAt >= BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS)
    ) {
      this.extendedStarted = true;
      this.extendedPending = true;
      this.extendedRefreshAt = now;
      const enabled = enabledAgents(this.switchState);
      const epochs = new Map(this.providerEpoch);
      cx.spawn(async (jobCx) => {
        try {
          const readings = await readExtendedUsage(enabled);
          if (generation === this.generation) {
            const fresh = readings.filter(
              (reading) =>
                epochs.get(reading.provider) === this.providerEpoch.get(reading.provider),
            );
            const nextProviders = new Set(fresh.map((reading) => reading.provider));
            this.extended = [
              ...this.extended.filter(
                (reading) =>
                  !providerEnabled(reading.provider, enabledAgents(this.switchState)) ||
                  !nextProviders.has(reading.provider),
              ),
              ...fresh,
            ];
            this.publish();
            jobCx.notify();
          }
        } catch {
        } finally {
          if (generation === this.generation) {
            this.extendedPending = false;
            jobCx.notify();
          }
        }
      });
    }
  }

  get isUsageRefreshPending(): boolean {
    return this.isRefreshing || this.extendedPending;
  }

  refreshUsage(cx: Cx, force = false): void {
    const now = Date.now();
    if (!this.active) return;
    if (this.isRefreshing) return;
    if (!canStartUsageRefresh(this, now, force)) return;
    this.isRefreshing = true;
    this.lastRefresh = now;
    const generation = this.generation;
    cx.notify();
    this.refreshExtendedUsage(cx, now, force);
    const enabled = enabledAgents(this.switchState);
    if (!this.codexResetReconciled && enabled.has("codex")) {
      reconcilePendingCodexReset();
      this.codexResetReconciled = true;
    }
    const epochs = new Map(this.providerEpoch);
    const resetRevision = this.codexResetRevision;
    cx.spawn(async (jobCx) => {
      try {
        const readings = await readLocalUsage(force, enabled);
        if (generation === this.generation) {
          const fresh = readings.filter(
            (reading) => epochs.get(reading.provider) === this.providerEpoch.get(reading.provider),
          );
          if (resetRevision !== this.codexResetRevision)
            fresh.splice(0, fresh.length, ...fresh.filter((entry) => entry.provider !== "codex"));
          const nextProviders = new Set(fresh.map((reading) => reading.provider));
          this.local = [
            ...this.local.filter(
              (reading) =>
                !providerEnabled(reading.provider, enabledAgents(this.switchState)) ||
                !nextProviders.has(reading.provider),
            ),
            ...fresh,
          ];
          this.publish();
        }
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
