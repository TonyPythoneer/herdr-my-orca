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

export type ExecResult = { code: number; stdout: string };
export type ExecFn = (
  command: string,
  args: string[],
  options?: { timeout?: number },
) => Promise<ExecResult>;
export type UsageStatus = "ok" | "error" | "unavailable";
export type UsageRowState = "usage" | "loading" | "sign-in" | "unavailable" | "error" | "empty";
export type UsageWindowKind = "session" | "weekly" | "monthly";
export type UsageBucket = {
  id?: string;
  name?: string;
  label?: string;
  group?: string;
  window?: string;
  windowMinutes: number;
  usedPercent: number;
  remainingFraction?: number;
  resetTime?: string | null;
  idleText?: string;
  kind?: UsageWindowKind;
};
export type ExtraUsage = {
  unit: "currency";
  spent: number | null;
  spendLimit: number | null;
  spentPercent: number | null;
  balance: number | null;
  currencyCode: string;
};
export type UsageReading = {
  provider: string;
  status: UsageStatus;
  label: string;
  buckets: UsageBucket[];
  detail?: boolean;
  text?: string;
  resetTime?: string | null;
  tooltip?: string;
  gatewayKey?: string;
  rowState?: UsageRowState;
  statusLabel?: string;
  recovery?: string;
  updatedAt?: string | null;
  source?: "cli" | "credential" | "http" | "cache";
  credentialSource?: string;
  cliHome?: string;
  stale?: boolean;
  retryAt?: string | null;
  planType?: string | null;
  planLabel?: string | null;
  extraUsage?: ExtraUsage | null;
  resetCreditCount?: number | null;
  resetCreditNextExpiry?: string | null;
};

export function usagePlanLabel(planType: string | null | undefined): string | null {
  const plan = planType?.trim().toLowerCase();
  if (!plan || plan === "unknown") return null;
  if (plan === "max_5x") return "Max";
  if (plan === "max_20x") return "Ultra";
  return plan
    .split(/[_\s-]+/)
    .map((part) =>
      part === "chatgpt" ? "ChatGPT" : `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`,
    )
    .join(" ");
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export function clampUsedPercent(pct: unknown): number {
  if (typeof pct !== "number" || Number.isNaN(pct)) return 0;
  return Math.min(100, Math.max(0, Math.round(pct)));
}
