import {
  USAGE__SESSION_WINDOW_MINUTES,
  USAGE__WEEKLY_WINDOW_MINUTES,
} from "../../config/system-settings/usage-policy.js";
import { exec, home, knownAgents, watchFolder } from "herdr";
import { PROVIDER_ORDER } from "../../config/definitions/status-bar-provider-logo-icons.js";
import { BOTTOM_STATUS_BAR__WATCHED_USAGE_FOLDERS } from "../../config/system-settings/bottom-status-bar-policy.js";
import type { Cx } from "../../apis/native/herdr/follow-terminal.js";
import { checkLocalUsage } from "../../apis/agents/local-usage.js";
import { checkAllProviderUsage, type UsageReading } from "../../stores/usage/usage.js";
import { readCodexResetOffer } from "../../apis/agents/codex-usage.js";

export function readExtendedUsage(
  enabledAgents?: ReadonlySet<string> | null,
): Promise<UsageReading[]> {
  return checkAllProviderUsage({ exec, home: home(), enabledAgents }).then(
    ({ providers }) => providers,
  );
}

export async function readLocalUsage(
  force = false,
  enabledAgents?: ReadonlySet<string> | null,
): Promise<UsageReading[]> {
  const installed = await knownAgents()
    .then(
      (agents) => new Set(agents.filter((agent) => agent.installed).map((agent) => agent.run[0])),
    )
    .catch(() => null);
  const localKeys: Readonly<Record<string, string>> = {
    claude: "claude",
    codex: "codex",
    opencode: "opencode",
  };
  let active = installed;
  if (enabledAgents) {
    active = installed
      ? new Set([...installed].filter((key) => enabledAgents.has(key)))
      : new Set(
          [...enabledAgents]
            .map((key) => localKeys[key])
            .filter((key): key is string => Boolean(key)),
        );
  }
  const readings = await checkLocalUsage(exec, active, force);
  const codex = readings.find((reading) => reading.provider === "codex");
  if (codex?.status === "ok") {
    const offer = await readCodexResetOffer();
    if (offer) {
      codex.resetCreditCount = offer.count;
      codex.resetCreditNextExpiry = offer.nextExpiresAt ?? null;
    }
  }
  return readings;
}

export function watchUsageFolders(cx: Cx, onChange: (cx: Cx) => void): () => void {
  let active = true;
  const pending = new Set<ReturnType<typeof watchFolder>>();
  for (const dir of BOTTOM_STATUS_BAR__WATCHED_USAGE_FOLDERS(home())) {
    cx.spawn(async (jobCx) => {
      try {
        while (active) {
          const watch = watchFolder(dir);
          pending.add(watch);
          try {
            await watch;
          } finally {
            pending.delete(watch);
          }
          if (active) onChange(jobCx);
        }
      } catch {}
    });
  }
  return () => {
    active = false;
    for (const watch of pending) {
      try {
        watch.cancel();
      } catch {}
    }
    pending.clear();
  };
}

export type UsageDetailPart = [string | null, string];

const HOUR_SECONDS = 3600;
const DAY_SECONDS = 86400;

export function formatResetTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) return "";
  const seconds = Math.max(0, Math.round((timestamp - Date.now()) / 1000));
  if (seconds < HOUR_SECONDS) return `${Math.floor(seconds / 60)}m`;
  if (seconds < DAY_SECONDS)
    return `${Math.floor(seconds / HOUR_SECONDS)}h ${Math.floor((seconds % HOUR_SECONDS) / 60)}m`;
  return `${Math.floor(seconds / DAY_SECONDS)}d ${Math.floor((seconds % DAY_SECONDS) / HOUR_SECONDS)}h`;
}

export function formatUsageDetailParts(
  reading: UsageReading,
  remaining = false,
): UsageDetailPart[] {
  if (reading.text && !(reading.stale && reading.buckets.length))
    return [[null, `${reading.text} ${formatResetTime(reading.resetTime)}`]];
  return reading.buckets.map((bucket) => [
    `${remaining ? 100 - bucket.usedPercent : bucket.usedPercent}%`,
    bucket.idleText ??
      (bucket.label === "5h" || bucket.label === "wk"
        ? formatResetTime(bucket.resetTime)
        : (bucket.label ?? bucket.name ?? bucket.window ?? "")),
  ]);
}

function providerRank(provider: string): number {
  const index = PROVIDER_ORDER.indexOf(provider);
  return index === -1 ? PROVIDER_ORDER.length : index;
}

export function visibleUsageReadings(readings: UsageReading[] | null): UsageReading[] {
  return [...(readings ?? [])]
    .filter(
      (reading) =>
        reading.rowState === "loading" ||
        reading.rowState === "sign-in" ||
        reading.rowState === "unavailable" ||
        reading.text ||
        (reading.status === "error" && reading.provider !== "antigravity") ||
        (reading.status === "ok" && reading.buckets.length > 0),
    )
    .sort((a, b) => providerRank(a.provider) - providerRank(b.provider));
}

export function usageProviderLabel(provider: string): string {
  switch (provider) {
    case "claude":
      return "Claude Code";
    case "codex":
      return "Codex";
    case "opencode":
      return "OpenCode";
    case "omp":
      return "oh-my-pi";
    case "antigravity":
      return "Antigravity";
    default:
      return provider;
  }
}

export function usageBucketDetail(bucket: UsageReading["buckets"][number]): string {
  let name = bucket.label || bucket.name || bucket.window || "Usage";
  if (bucket.windowMinutes === USAGE__SESSION_WINDOW_MINUTES) name = "Session";
  if (bucket.windowMinutes === USAGE__WEEKLY_WINDOW_MINUTES && ["wk", "7d"].includes(name))
    name = "Weekly";
  const reset = bucket.resetTime ? new Date(bucket.resetTime) : null;
  const resetLabel =
    reset && Number.isFinite(reset.getTime())
      ? ` · Resets ${reset.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}`
      : "";
  return `${name} · ${bucket.usedPercent}% used${resetLabel}`;
}

export function usageTooltip(reading: UsageReading): string {
  return [
    usageProviderLabel(reading.provider),
    reading.tooltip || reading.text || reading.label,
    ...reading.buckets.map(usageBucketDetail),
  ]
    .filter(Boolean)
    .join("\n");
}
