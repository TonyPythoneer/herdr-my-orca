const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function formatResetDuration(
  resetAt: string | number | null | undefined,
  now = Date.now(),
  compact = false,
): string {
  const timestamp = typeof resetAt === "number" ? resetAt : Date.parse(resetAt ?? "");
  if (!Number.isFinite(timestamp)) return "";
  const remaining = timestamp - now;
  if (remaining <= 0) return "now";
  if (remaining < HOUR_MS) return `${Math.floor(remaining / 60_000)}m`;
  if (remaining < DAY_MS) {
    const hours = Math.floor(remaining / HOUR_MS);
    const minutes = Math.floor((remaining % HOUR_MS) / 60_000);
    return compact ? `${hours}h` : `${hours}h ${minutes}m`;
  }
  const days = Math.floor(remaining / DAY_MS);
  const hours = Math.floor((remaining % DAY_MS) / HOUR_MS);
  return compact ? `${days}d` : `${days}d ${hours}h`;
}
