import { appHome, exec, home, knownAgents, readTextFile, watchFolder } from "herdr";
import { PROVIDER_ORDER } from "../../config/definitions/usage-provider-marks.js";
import { STATUS_BAR__WATCHED_USAGE_FOLDERS } from "../../config/system-settings/status-bar.js";
import type { Cx } from "../worktrees/follow-terminal.js";
import { gatewayReadings } from "./gateway-usage.js";
import { probeLocal } from "./local-usage.js";
import { probeAllProviders, type UsageReading } from "./usage.js";

export async function readProviderUsage(): Promise<UsageReading[]> {
  const { providers } = await probeAllProviders({ exec, home: home() });
  const installed = await knownAgents()
    .then(
      (agents) => new Set(agents.filter((agent) => agent.installed).map((agent) => agent.run[0])),
    )
    .catch(() => null);
  return [...(await probeLocal(exec, installed)), ...providers];
}

export async function readGatewayUsage(): Promise<UsageReading[] | null> {
  const root = `${appHome()}/litellm-gateway/events.jsonl`;
  const texts = await Promise.all(
    [root + ".1", root].map((path) => readTextFile(path).catch(() => null)),
  );
  return texts.every((text) => text === null) ? null : gatewayReadings(texts);
}

export function watchUsageFolders(cx: Cx, onChange: (cx: Cx) => void): () => void {
  let active = true;
  const pending = new Set<ReturnType<typeof watchFolder>>();
  for (const dir of STATUS_BAR__WATCHED_USAGE_FOLDERS(home())) {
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

function formatResetTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) return "";
  const seconds = Math.max(0, Math.round((timestamp - Date.now()) / 1000));
  if (seconds < HOUR_SECONDS) return `${Math.floor(seconds / 60)}m`;
  if (seconds < DAY_SECONDS)
    return `${Math.floor(seconds / HOUR_SECONDS)}h ${Math.floor((seconds % HOUR_SECONDS) / 60)}m`;
  return `${Math.floor(seconds / DAY_SECONDS)}d ${Math.floor((seconds % DAY_SECONDS) / HOUR_SECONDS)}h`;
}

export function formatUsageDetailParts(reading: UsageReading): UsageDetailPart[] {
  if (reading.text) return [[null, `${reading.text} ${formatResetTime(reading.resetTime)}`]];
  return reading.buckets.map((bucket) => [
    `${bucket.usedPercent}%`,
    bucket.idleText ??
      (bucket.label === "5h" || bucket.label === "wk"
        ? formatResetTime(bucket.resetTime)
        : (bucket.label as string)),
  ]);
}

function providerRank(provider: string): number {
  const index = PROVIDER_ORDER.indexOf(provider);
  return index === -1 ? PROVIDER_ORDER.length : index;
}

export function visibleUsageReadings(
  readings: UsageReading[] | null,
  gateway: UsageReading[],
): UsageReading[] {
  return [...(readings ?? []), ...gateway]
    .filter(
      (reading) =>
        reading.text ||
        (reading.status === "error" && reading.provider !== "antigravity") ||
        (reading.status === "ok" && reading.buckets.length > 0),
    )
    .sort((a, b) => providerRank(a.provider) - providerRank(b.provider));
}
