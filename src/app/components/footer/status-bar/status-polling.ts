import { CLI_UPDATES__CHECK_INTERVAL_MS } from "@/settings/system-settings/cli-update-policy";
import { syncFreebuffPalette } from "@/app/services/usage/freebuff-palette";
import {
  checkCliUpdate,
  CLI_UPDATE_AGENTS,
  type CliUpdate,
} from "@/app/services/system/cli-updates";
import { window as appWindow } from "herdr";
import { nextCommand } from "@/app/apis/native/herdr/core-routing";
import {
  cliUpdatesState,
  codexResetSyncState,
  refreshRequestState,
  usageSnapshotState,
} from "@/app/stores/usage/bottom-status-bar-state";
import {
  USAGE__AGENT_SWITCH_POLL_INTERVAL_MS,
  USAGE__EXTENDED_PENDING_TIMEOUT_MS,
} from "@/settings/system-settings/usage-policy";
import { PROVIDER_ORDER } from "@/settings/definitions/status-bar-provider-logo-icons";
import {
  BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS,
  BOTTOM_STATUS_BAR__LOCAL_POLL_INTERVAL_MS,
} from "@/settings/system-settings/bottom-status-bar-policy";
import {
  readExtendedUsage,
  readLocalUsage,
  watchUsageFolders,
} from "@/app/services/usage/usage-sources";
import type { UsageReading } from "@/app/stores/usage/usage";
import { canStartUsageRefresh, isLocalRefreshPending } from "@/app/stores/usage/refresh-gate";
import type { Cx } from "@/app/apis/native/herdr/follow-terminal";
import { reconcilePendingCodexReset } from "@/app/components/footer/status-bar/codex-reset-sync";
import {
  enabledAgents,
  isAgentEnabled,
  providerEnabled,
  readAgentSwitchState,
  setAgentSwitches,
  type AgentSwitchState,
} from "@/app/stores/agent/switches";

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
  refreshingAt = 0;
  lastRefresh = 0;
  private generation = 0;
  private codexResetRevision = 0;
  private active = true;
  private local: UsageReading[] = [];
  private seedRows: UsageReading[] = [];
  private extended: UsageReading[] = [];
  private extendedStarted = false;
  private extendedPending = false;
  private extendedPendingAt = 0;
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
    this.seedRows = [];
    this.lastRefreshRequest = refreshRequestState.get();
    const generation = this.generation;
    cx.spawn(async (jobCx) => {
      this.switchState = await readAgentSwitchState(true);
      void syncFreebuffPalette().catch(() => {});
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
      this.seedRows = this.readings ?? [];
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
    this.extendedPendingAt = 0;
    this.extendedRefreshAt = 0;
    this.nextCliCheckAt = 0;
    this.cliUpdates = [];
    this.codexResetReconciled = false;
  }

  private publish(): void {
    const enabled = enabledAgents(this.switchState);
    const real = [...(this.local ?? []), ...(this.extended ?? [])].filter((reading) =>
      providerEnabled(reading.provider, enabled),
    );
    const present = new Set(real.map((reading) => reading.provider));
    const seeds = this.seedRows.filter(
      (reading) => !present.has(reading.provider) && providerEnabled(reading.provider, enabled),
    );
    this.readings = [...real, ...seeds];
    this.cliUpdates = this.cliUpdates.filter((offer) => isAgentEnabled(offer.agent));
    usageSnapshotState.set(this.readings);
    cliUpdatesState.set(this.cliUpdates);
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
    const request = refreshRequestState.get();
    if (Number.isFinite(request) && request > this.lastRefreshRequest) {
      this.lastRefreshRequest = request;
      this.refreshUsage(cx, true);
    }
  }

  private syncCodexReset(cx: Cx): void {
    const reading = codexResetSyncState.get();
    if (reading?.provider !== "codex" || reading.status !== "ok") return;
    codexResetSyncState.set(null);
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
    const enabled = enabledAgents(this.switchState);
    if (!enabled.has("antigravity") && !enabled.has("omp")) {
      if (generation === this.generation) {
        this.extendedPending = false;
        this.extendedPendingAt = now;
      }
      return;
    }
    const extendedActive =
      this.extendedPending && now - this.extendedPendingAt < USAGE__EXTENDED_PENDING_TIMEOUT_MS;
    if (
      !extendedActive &&
      (!this.extendedStarted ||
        force ||
        now - this.extendedRefreshAt >= BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS)
    ) {
      this.extendedStarted = true;
      this.extendedPending = true;
      this.extendedPendingAt = now;
      this.extendedRefreshAt = now;
      const epochs = new Map(this.providerEpoch);
      const pendingAt = now;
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
            if (this.extendedPendingAt === pendingAt) this.extendedPending = false;
            jobCx.notify();
          }
        }
      });
    }
  }

  get pendingExtendedProviders(): string[] {
    const enabled = enabledAgents(this.switchState);
    return ["antigravity", "omp"].filter((provider) => providerEnabled(provider, enabled));
  }

  get isUsageRefreshPending(): boolean {
    const extendedPending =
      this.extendedPending &&
      Date.now() - this.extendedPendingAt < USAGE__EXTENDED_PENDING_TIMEOUT_MS;
    return isLocalRefreshPending(this, Date.now()) || extendedPending;
  }

  refreshUsage(cx: Cx, force = false): void {
    const now = Date.now();
    if (!this.active) return;
    if (!canStartUsageRefresh(this, now, force)) return;
    this.isRefreshing = true;
    this.refreshingAt = now;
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
    const refreshingAt = now;
    cx.spawn(async (jobCx) => {
      try {
        const readings = await readLocalUsage(force, enabled);
        if (generation !== this.generation || refreshingAt !== this.refreshingAt) return;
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
          this.seedRows = [];
          this.publish();
        }
      } catch {
      } finally {
        if (generation === this.generation && refreshingAt === this.refreshingAt) {
          this.isRefreshing = false;
          jobCx.notify();
        }
      }
    });
  }
}
