import { CODEX_USAGE_REQUEST } from "@/app/apis/agents/codex-usage";
import {
  USAGE__CLAUDE_OAUTH_CACHE_FRESH_MINUTES,
  USAGE__CLAUDE_OAUTH_BACKOFF_SECONDS,
  USAGE__CLAUDE_OAUTH_FETCH_MAX_SECONDS,
  USAGE__CLAUDE_OAUTH_MAX_BACKOFF_SECONDS,
  USAGE__CLAUDE_STATUSLINE_FRESH_MINUTES,
  USAGE__CHECK_SCRIPT_TIMEOUT_MS,
  USAGE__SESSION_WINDOW_MINUTES,
  USAGE__WEEKLY_WINDOW_MINUTES,
} from "@/settings/system-settings/usage-policy";
import {
  clampUsedPercent,
  isRecord,
  type ExecFn,
  type UsageBucket,
  type UsageReading,
  usagePlanLabel,
} from "@/app/models/usage";

const EPOCH_MS_FLOOR = 1e10;

const CLAUDE_SCRIPT = `
claude_home="\${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
credential_source=credentials-file
credentials=$(security find-generic-password -s "Claude Code-credentials" -w 2>/dev/null)
if [ -n "$credentials" ]; then credential_source=keychain
else credentials=$(cat "$claude_home/.credentials.json" 2>/dev/null); fi
[ -n "$credentials" ] || {
  if [ -n "\${ANTHROPIC_API_KEY:-}" ] || [ -n "$(jq -r '.apiKeyHelper // empty' "$claude_home/settings.json" 2>/dev/null)" ]; then
    printf '{"code":"api_key","source":"credential","credentialSource":"api-key","cliHome":"%s"}' "$claude_home"
  else
    printf '{"code":"sign_in","source":"credential","cliHome":"%s"}' "$claude_home"
  fi
  exit
}
d="$HOME/.cache/herdr-usage"; mkdir -p "$d"
s="$d/claude-statusline.json"; c="$d/claude-oauth.json"; backoff="$d/claude-oauth-backoff.json"
live=null
if [ -n "$(find "$s" -mmin -${USAGE__CLAUDE_STATUSLINE_FRESH_MINUTES} 2>/dev/null)" ]; then
  v=$(cat "$s" 2>/dev/null); [ -n "$v" ] && live=$v
fi
tok=$(printf '%s' "$credentials" | jq -r '.claudeAiOauth.accessToken | strings | select(test("^[A-Za-z0-9._~-]+$"))' 2>/dev/null)
[ -n "$tok" ] || { printf '{"code":"sign_in"}'; exit; }
key=$(printf '%s' "$tok" | shasum -a 256 | cut -d ' ' -f 1)
status=ok
retry_at=
api=null
if [ -n "$key" ]; then
  api=$(jq -c --arg key "$key" 'select(.tokenHash == $key) | .usage' "$c" 2>/dev/null)
fi
now=$(date +%s)
if [ -n "$key" ]; then
  retry_at=$(jq -r --arg key "$key" 'select(.tokenHash == $key) | .retryAt | numbers' "$backoff" 2>/dev/null)
  if [ -n "$retry_at" ] && [ "$now" -lt "$retry_at" ]; then status=limited; fi
fi
expires=$(printf '%s' "$credentials" | jq -r '.claudeAiOauth.expiresAt | numbers | floor / 1000 | floor' 2>/dev/null)
plan=$(printf '%s' "$credentials" | jq -r '.claudeAiOauth.subscriptionType | strings | select(test("^[A-Za-z0-9_-]+$"))' 2>/dev/null)
plan_tier=$(printf '%s' "$credentials" | jq -r '.claudeAiOauth.rateLimitTier // empty' 2>/dev/null)
case "$plan:$plan_tier" in max:*_max_20x*) plan=max_20x ;; max:*_max_5x*) plan=max_5x ;; esac
if [ -n "$expires" ] && [ "$expires" -le "$now" ]; then status=expired; fi
if [ "$status" = ok ] && { __HERDR_FORCE_REFRESH__; }; then
  tmp=$(mktemp "$d/claude-oauth.XXXXXX") || exit 1
  headers=$(mktemp "$d/claude-headers.XXXXXX") || { rm -f "$tmp"; exit 1; }
  trap 'rm -f "$tmp" "$headers"' EXIT HUP INT TERM
  http=$(printf 'Authorization: Bearer %s\\n' "$tok" | curl -q -sS -m ${USAGE__CLAUDE_OAUTH_FETCH_MAX_SECONDS} https://api.anthropic.com/api/oauth/usage -H @- -H "anthropic-beta: oauth-2025-04-20" -A "claude-code/2.1.0" -D "$headers" -o "$tmp" -w '%{http_code}' 2>/dev/null)
  case "$http" in
    200) next=$(jq -ce 'objects' "$tmp" 2>/dev/null) && api=$next && live=null
         [ -n "$key" ] && [ -n "$next" ] && jq -nc --arg key "$key" --argjson usage "$next" '{tokenHash:$key,usage:$usage}' > "$tmp" && mv "$tmp" "$c" ;;
    401) status=expired; grep -qi revoked "$tmp" && status=sign_in ;;
    403) status=scope ;;
    429) status=limited
         retry_after=$(awk 'tolower($1) == "retry-after:" {sub(/^[^:]+:[[:space:]]*/, ""); sub(/[[:space:]]+$/, ""); print}' "$headers" | tail -n 1)
         retry_at=$(jq -nr --arg value "$retry_after" --argjson now "$now" '
           (if $value | test("^[0-9]+$") then $now + ($value | tonumber)
            else try ($value | strptime("%a, %d %b %Y %H:%M:%S GMT") | mktime) catch empty end)
           | [., $now + ${USAGE__CLAUDE_OAUTH_MAX_BACKOFF_SECONDS}] | min')
         [ -n "$retry_at" ] || retry_at=$((now + ${USAGE__CLAUDE_OAUTH_BACKOFF_SECONDS}))
         if [ -n "$key" ]; then
           jq -nc --arg key "$key" --argjson retry "$retry_at" '{tokenHash:$key,retryAt:$retry}' > "$tmp" && mv "$tmp" "$backoff"
         fi ;;

    *) status=unavailable ;;
  esac
  rm -f "$tmp" "$headers"
fi
if [ "$status" = expired ]; then
  refresh=$(printf '%s' "$credentials" | jq -r --argjson now "$now" '.claudeAiOauth | ((.refreshToken // "") != "") and ((.refreshTokenExpiresAt // 9e15) > ($now * 1000))' 2>/dev/null)
  [ "$refresh" = true ] || status=sign_in
fi
source=credential
[ "$live" = null ] || source=cli
[ "$api" = null ] || { [ "$live" != null ] || source=http; }
jq -nc --argjson live "$live" --argjson api "\${api:-null}" --arg code "$status" --arg source "$source" \
  --arg credentialSource "$credential_source" --arg home "$claude_home" --arg plan "$plan" \
  --arg retry "$retry_at" --arg now "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{live:$live,api:$api,code:$code,source:$source,credentialSource:$credentialSource,cliHome:$home,
    planType:($plan|if . == "" then null else . end),retryAt:($retry|if . == "" then null else (tonumber|todateiso8601) end),updatedAt:$now}'`;
const claudeScript = (force: boolean): string =>
  CLAUDE_SCRIPT.replace(
    "__HERDR_FORCE_REFRESH__",
    force
      ? "true"
      : `[ "$live" = "null" ] && { [ -z "$api" ] || [ -z "$(find "$c" -mmin -${USAGE__CLAUDE_OAUTH_CACHE_FRESH_MINUTES} 2>/dev/null)" ]; }`,
  );
const CODEX = `codex_home="\${CODEX_HOME:-$HOME/.codex}"
updated=$(date -u +%Y-%m-%dT%H:%M:%SZ)
limited=$(${CODEX_USAGE_REQUEST} 2>/dev/null)
if [ -n "$limited" ] && [ "$(printf '%s' "$limited" | jq -r '.code // empty')" != rate_limited ]; then
  printf '%s' "$limited"
  exit 0
fi
[ -s "$codex_home/auth.json" ] || {
  if [ -n "\${OPENAI_API_KEY:-}" ]; then
    printf '{"code":"api_key","source":"credential","cliHome":"%s","updatedAt":"%s"}' "$codex_home" "$updated"
  else
    printf '{"code":"sign_in","source":"credential","cliHome":"%s","updatedAt":"%s"}' "$codex_home" "$updated"
  fi
  exit 0
}
ls -t "$codex_home"/sessions/*/*/*/*.jsonl 2>/dev/null | while IFS= read -r f; do
  v=$(grep '"rate_limits"[[:space:]]*:' "$f" | jq -c '.. | objects | select(has("rate_limits")) | .rate_limits | select(.primary or .secondary) | {primary, secondary}' 2>/dev/null | tail -n 1)
  if [ -n "$v" ]; then
    printf '%s' "$v" | jq -c --arg home "$codex_home" --arg updated "$updated" --argjson limited "\${limited:-null}" '
      . + {source:"cli",cliHome:$home,updatedAt:$updated} + (if $limited.code == "rate_limited" then {code:"rate_limited",retryAfterSeconds:$limited.retryAfterSeconds} else {} end)'
    break
  fi
done
[ -n "$limited" ] || exit 0
[ -s "$codex_home/auth.json" ] || exit 0
printf '%s' "$limited"`;
const OPENCODE_RESET_HOUR = 9;
const OPENCODE = `sqlite3 -readonly "$HOME/.local/share/opencode/opencode.db" "
with x(r) as (select time_created+json_extract(data,'$.error.retryAfterMs') from session_message
    where type='assistant' and json_extract(data,'$.error.type')='provider.free-limit'),
n(t) as (select strftime('%s','now')*1000),
b(r) as (select max(r) from x),
w(s) as (select coalesce(
    (select r+(case when r<=(select t from n) then ((select t from n)-r)/86400000
      else -(((r-(select t from n))+86399999)/86400000) end)*86400000 from b),
    strftime('%s', datetime('now','localtime','-${OPENCODE_RESET_HOUR} hours','start of day','+${OPENCODE_RESET_HOUR} hours','utc'))*1000) from n)
select coalesce(sum(json_extract(data,'$.tokens.input')+json_extract(data,'$.tokens.output')+json_extract(data,'$.tokens.reasoning')
    +coalesce(json_extract(data,'$.tokens.cache.read'),0)+coalesce(json_extract(data,'$.tokens.cache.write'),0)),0),
  (s+86400000)/1000,
  (select r is not null from b)
from session_message, w where type in ('assistant','compaction') and time_created >= s
  and json_extract(data,'$.model.providerID')='opencode' and json_extract(data,'$.model.id') like '%-free'" 2>/dev/null`;

type RawWindow = { used_percentage?: unknown; utilization?: unknown; resets_at?: unknown };
type RateLimits = { five_hour?: RawWindow | null; seven_day?: RawWindow | null };
type LimitRow = {
  kind: string;
  percent?: unknown;
  resets_at?: unknown;
  scope?: { model?: { display_name?: string } };
};
type ApiSnapshot = {
  api?: unknown;
  bedrock?: unknown;
  limits?: unknown;
  five_hour?: RawWindow | null;
  seven_day?: RawWindow | null;
  extra_usage?: unknown;
  spend?: unknown;
};
type ClaudeSnapshot = {
  code?: string;
  live?: RateLimits | null;
  api?: ApiSnapshot | null;
  source?: UsageReading["source"];
  credentialSource?: string;
  cliHome?: string;
  planType?: string | null;
  retryAt?: string | null;
  updatedAt?: string | null;
};
type CodexWindow = { window_minutes: number; used_percent?: unknown; resets_at?: unknown };
type CodexSnapshot = {
  code?: string;
  primary?: CodexWindow | null;
  secondary?: CodexWindow | null;
  source?: UsageReading["source"];
  cliHome?: string;
  retryAt?: string | null;
  retryAfterSeconds?: number;
  updatedAt?: string | null;
  planType?: string | null;
};

const present = <T>(value: T | null | undefined | false): value is T => Boolean(value);

const field = (value: unknown, key: string): unknown => (isRecord(value) ? value[key] : undefined);

export const formatTokens = (n: number): string => {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return `${n}`;
};

const sh = async (execFn: ExecFn, script: string): Promise<string> => {
  try {
    const r = await execFn("sh", ["-c", script], { timeout: USAGE__CHECK_SCRIPT_TIMEOUT_MS });
    return r.code === 0 ? r.stdout.trim() : "";
  } catch {
    return "";
  }
};

const json = <T>(text: string): T | null => {
  try {
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
};

const toSeconds = (epoch: number): number => (epoch > EPOCH_MS_FLOOR ? epoch / 1000 : epoch);

const resetSeconds = (value: unknown): number | null => {
  if (typeof value === "string") {
    const numeric = Number(value);
    if (value.trim() !== "" && Number.isFinite(numeric)) return toSeconds(numeric);
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed / 1000 : null;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return toSeconds(value);
};

const bucket = (
  id: string,
  windowMinutes: number,
  usedPercent: unknown,
  resetsAt: unknown,
  label: string,
): UsageBucket => {
  const at = resetSeconds(resetsAt);
  const over = at !== null && at <= Date.now() / 1000;
  return {
    id,
    name: "",
    label,
    windowMinutes,
    kind: usageWindowKind(windowMinutes),
    usedPercent: over ? 0 : clampUsedPercent(usedPercent),
    resetTime: at === null || over ? null : new Date(at * 1000).toISOString(),
    ...(over
      ? {
          idleText: usageIdleLabel(windowMinutes),
        }
      : {}),
  };
};

const usageWindowKind = (minutes: number): UsageBucket["kind"] => {
  if (minutes === USAGE__SESSION_WINDOW_MINUTES) return "session";
  if (minutes >= 43_200) return "monthly";
  return "weekly";
};

const usageIdleLabel = (minutes: number): string =>
  minutes >= USAGE__WEEKLY_WINDOW_MINUTES ? `${minutes / 1440}d` : `${minutes / 60}h`;

const reading = (provider: string, buckets: UsageBucket[]): UsageReading | null =>
  buckets.length ? { provider, status: "ok", label: "", buckets } : null;

const limitLabel = (limit: LimitRow): string => {
  if (limit.kind === "session") return "5h";
  if (limit.kind === "weekly_all") return "wk";
  return limit.scope?.model?.display_name ?? limit.kind;
};

const fromUsageApi = (limits: LimitRow[]): UsageBucket[] =>
  limits.map((l) =>
    bucket(
      l.kind,
      l.kind === "session" ? USAGE__SESSION_WINDOW_MINUTES : USAGE__WEEKLY_WINDOW_MINUTES,
      l.percent,
      l.resets_at,
      limitLabel(l),
    ),
  );

const isLimitList = (value: unknown): value is LimitRow[] =>
  Array.isArray(value) && Boolean(value[0]?.kind);

const extraLabel = (key: string): string =>
  key
    .replace(/^seven_day_?/, "")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase()) || "wk";

const extraClaude = (limits: unknown): UsageBucket[] =>
  (typeof limits === "object" && limits !== null ? Object.entries(limits) : [])
    .filter(
      ([k, v]) =>
        k !== "five_hour" && k !== "seven_day" && typeof field(v, "used_percentage") === "number",
    )
    .map(([k, v]) =>
      bucket(
        k,
        USAGE__WEEKLY_WINDOW_MINUTES,
        field(v, "used_percentage"),
        field(v, "resets_at"),
        extraLabel(k),
      ),
    );

const fromApiSnapshot = (api: ApiSnapshot | null | undefined): UsageReading | null => {
  if (!api || api.api || api.bedrock) return null;
  if (isLimitList(api.limits)) return reading("claude", fromUsageApi(api.limits));
  return reading(
    "claude",
    [
      api.five_hour &&
        bucket(
          "5h",
          USAGE__SESSION_WINDOW_MINUTES,
          api.five_hour.used_percentage ?? api.five_hour.utilization,
          api.five_hour.resets_at,
          "5h",
        ),
      api.seven_day &&
        bucket(
          "7d",
          USAGE__WEEKLY_WINDOW_MINUTES,
          api.seven_day.used_percentage ?? api.seven_day.utilization,
          api.seven_day.resets_at,
          "wk",
        ),
      ...extraClaude(api.limits),
    ].filter(present),
  );
};

const apiExtras = (api: ApiSnapshot | null | undefined): UsageBucket[] => {
  if (!api || api.api || api.bedrock) return [];
  if (isLimitList(api.limits)) {
    return fromUsageApi(api.limits).filter((b) => b.id !== "session" && b.id !== "weekly_all");
  }
  return extraClaude(api.limits);
};

function money(value: unknown, places = 2): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (!isRecord(value) || typeof value.amount_minor !== "number") return null;
  const exponent = typeof value.exponent === "number" ? value.exponent : places;
  return Number.isFinite(value.amount_minor) ? value.amount_minor / 10 ** exponent : null;
}

const usageAmount = (value: Record<string, unknown>, used: unknown): number | null => {
  const legacy = typeof value.used_credits === "number";
  if (!legacy) return money(used);
  const places = value.decimal_places;
  return money(value.used_credits, typeof places === "number" ? places : 2);
};

const usageLimit = (value: Record<string, unknown>, limit: unknown): number | null => {
  const legacy = typeof value.used_credits === "number";
  if (legacy) {
    const places = value.decimal_places;
    return money(value.monthly_limit, typeof places === "number" ? places : 2);
  }
  return money(isRecord(limit) && "money" in limit ? limit.money : limit);
};

const usagePercent = (
  value: unknown,
  spent: number | null,
  limit: number | null,
): number | null => {
  if (typeof value === "number") return clampUsedPercent(value);
  if (spent === null || limit === null || limit <= 0) return null;
  return clampUsedPercent((spent / limit) * 100);
};

const usageCurrencyCode = (
  used: unknown,
  limit: unknown,
  value: Record<string, unknown>,
): string => {
  if (isRecord(used) && typeof used.currency === "string") return used.currency;
  if (isRecord(limit) && typeof limit.currency === "string") return limit.currency;
  return typeof value.currency === "string" ? value.currency : "USD";
};

function extraUsage(api: ApiSnapshot | null | undefined): UsageReading["extraUsage"] {
  const value = field(api, "spend") ?? field(api, "extra_usage");
  if (!isRecord(value)) return null;
  const used = value.used;
  const limit = value.limit ?? value.cap;
  const spent = usageAmount(value, used);
  const spendLimit = usageLimit(value, limit);
  if (spent === null && spendLimit === null) return null;
  const spentPercent = usagePercent(value.percent ?? value.utilization, spent, spendLimit);
  const balance =
    money(value.balance) ?? (spent !== null && spendLimit !== null ? spendLimit - spent : null);
  return {
    unit: "currency",
    spent,
    spendLimit,
    spentPercent,
    balance,
    currencyCode: usageCurrencyCode(used, limit, value),
  };
}

export function parseClaudeStatusLine(rateLimits: unknown): UsageReading | null {
  if (!rateLimits || typeof rateLimits !== "object") return null;
  const limits = rateLimits as RateLimits;
  const window = (
    id: string,
    minutes: number,
    label: string,
    w: RawWindow | null | undefined,
  ): UsageBucket | null => {
    if (!w || typeof w !== "object") return null;
    const pct = [w.used_percentage, w.utilization].find((v) => typeof v === "number") ?? null;
    if (pct === null) return null;
    return bucket(id, minutes, pct, w.resets_at, label);
  };
  const buckets = [
    window("5h", USAGE__SESSION_WINDOW_MINUTES, "5h", limits.five_hour),
    window("7d", USAGE__WEEKLY_WINDOW_MINUTES, "wk", limits.seven_day),
  ].filter(present);
  return buckets.length ? reading("claude", buckets) : null;
}

const codexWindowLabel = (minutes: number): string => {
  if (minutes === USAGE__SESSION_WINDOW_MINUTES) return "5h";
  if (minutes === USAGE__WEEKLY_WINDOW_MINUTES) return "wk";
  if (minutes % 1440 === 0) return `${minutes / 1440}d`;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return `${minutes}m`;
};

const codexRowState = (rateLimited: boolean, bucketCount: number): UsageReading["rowState"] => {
  if (rateLimited) return "error";
  return bucketCount ? "usage" : "empty";
};

const codexMetadata = (codex: CodexSnapshot): Pick<UsageReading, "cliHome" | "updatedAt"> => ({
  cliHome: codex.cliHome,
  updatedAt: codex.updatedAt ?? new Date().toISOString(),
});

function codexFailureReading(codex: CodexSnapshot): UsageReading | null {
  const metadata = codexMetadata(codex);
  switch (codex.code) {
    case "token_expired":
      return {
        provider: "codex",
        status: "error",
        label: "Run Codex to refresh its expired access token.",
        buckets: [],
        rowState: "error",
        statusLabel: "Updates when Codex runs",
        recovery: "Run Codex to refresh its expired access token.",
        source: codex.source ?? "credential",
        ...metadata,
      };
    case "sign_in":
    case "no_credential":
      return {
        provider: "codex",
        status: "unavailable",
        label: "not signed in",
        buckets: [],
        rowState: "sign-in",
        statusLabel: "not signed in",
        source: codex.source ?? "credential",
        ...metadata,
      };
    case "api_key":
      return {
        provider: "codex",
        status: "unavailable",
        label: "Usage unavailable",
        buckets: [],
        rowState: "unavailable",
        statusLabel: "Usage unavailable",
        source: "credential",
        ...metadata,
      };
    case "rate_limited":
      if (codex.primary || codex.secondary) return null;
      return {
        provider: "codex",
        status: "error",
        label: "Refresh failed",
        buckets: [],
        rowState: "error",
        statusLabel: "Refresh failed",
        stale: false,
        retryAt:
          typeof codex.retryAfterSeconds === "number"
            ? new Date(Date.now() + codex.retryAfterSeconds * 1000).toISOString()
            : null,
        source: "http",
        ...metadata,
      };
    default:
      return null;
  }
}

function codexUsageReading(codex: CodexSnapshot): UsageReading | null {
  const result = reading(
    "codex",
    [codex.primary, codex.secondary]
      .filter(present)
      .filter(
        (window) => Number.isFinite(window.window_minutes) && Number.isFinite(window.used_percent),
      )
      .map((window) =>
        bucket(
          String(window.window_minutes),
          window.window_minutes,
          window.used_percent,
          window.resets_at,
          codexWindowLabel(window.window_minutes),
        ),
      ),
  );
  if (!result) return null;
  const rateLimited = codex.code === "rate_limited";
  const statusLabel = rateLimited ? "Refresh failed — showing cached data" : undefined;
  const retryAfter =
    typeof codex.retryAfterSeconds === "number"
      ? new Date(Date.now() + codex.retryAfterSeconds * 1000).toISOString()
      : null;
  return {
    ...result,
    status: rateLimited ? "error" : result.status,
    label: statusLabel ?? result.label,
    rowState: codexRowState(rateLimited, result.buckets.length),
    statusLabel,
    stale: rateLimited,
    retryAt: codex.retryAt ?? retryAfter,
    source: rateLimited ? "cache" : (codex.source ?? "credential"),
    ...codexMetadata(codex),
    planType: codex.planType,
    planLabel: usagePlanLabel(codex.planType),
  };
}

export function parseCodexUsage(text: string): UsageReading | null {
  const codex = json<CodexSnapshot>(text);
  if (!codex) return null;
  return codexFailureReading(codex) ?? codexUsageReading(codex);
}

export async function readCodexUsageForAccount(
  execFn: ExecFn,
  accountId: string,
): Promise<UsageReading | null> {
  try {
    const result = await execFn("sh", ["-c", CODEX_USAGE_REQUEST, "codex-usage", accountId], {
      timeout: USAGE__CHECK_SCRIPT_TIMEOUT_MS,
    });
    return result.code === 0 ? parseCodexUsage(result.stdout) : null;
  } catch {
    return null;
  }
}

function claudeUsageNotice(
  code: string | undefined,
  hasCachedWindows: boolean,
): string | undefined {
  switch (code) {
    case "expired":
      return "Run Claude Code to renew its expired access token.";
    case "sign_in":
      return "not signed in";
    case "scope":
      return "This Claude login does not allow reading usage.";
    case "limited":
      return hasCachedWindows
        ? "Refresh failed — showing cached data"
        : "Claude usage is rate limited right now.";
    case "api_key":
      return "Usage unavailable";
    case "unavailable":
      return hasCachedWindows
        ? "Refresh failed — showing cached data"
        : "Claude usage could not be checked.";
    default:
      return undefined;
  }
}

const claudeMetadata = (claude: ClaudeSnapshot) => ({
  retryAt: claude.retryAt,
  source: claude.source ?? "credential",
  credentialSource: claude.credentialSource,
  cliHome: claude.cliHome,
  updatedAt: claude.updatedAt ?? new Date().toISOString(),
  planType: claude.planType,
  planLabel: usagePlanLabel(claude.planType),
  extraUsage: extraUsage(claude.api),
});

function claudeNoticeReading(
  claude: ClaudeSnapshot,
  notice: string,
  readingFromClaude: UsageReading | null,
  temporaryFailure: boolean,
): UsageReading {
  const noUsage = claude.code === "expired" || claude.code === "sign_in";
  const unavailable = claude.code === "api_key" || claude.code === "sign_in";
  const rowState = claudeRowState(claude.code, unavailable);
  let statusLabel = notice;
  if (claude.code === "expired") statusLabel = "Updates when Claude runs";
  if (claude.code === "scope") statusLabel = "Missing required scope";
  return {
    provider: "claude",
    status: unavailable ? "unavailable" : "error",
    label: notice,
    buckets: noUsage ? [] : (readingFromClaude?.buckets ?? []),
    rowState,
    statusLabel,
    recovery: claudeRecovery(claude.code),
    stale: temporaryFailure && Boolean(readingFromClaude?.buckets.length),
    ...claudeMetadata(claude),
  };
}

const claudeRowState = (
  code: string | undefined,
  unavailable: boolean,
): UsageReading["rowState"] => {
  if (code === "sign_in") return "sign-in";
  if (unavailable) return "unavailable";
  return "error";
};

const claudeRecovery = (code: string | undefined): string | undefined => {
  if (code === "expired") return "Run Claude Code to renew its expired access token.";
  return undefined;
};

function claudeAvailableReading(
  claude: ClaudeSnapshot,
  readingFromClaude: UsageReading,
): UsageReading {
  return {
    ...readingFromClaude,
    rowState: readingFromClaude.buckets.length ? "usage" : "empty",
    ...claudeMetadata(claude),
  };
}

function parseClaudeUsage(text: string): UsageReading | null {
  const claude = json<ClaudeSnapshot>(text);
  if (!claude) return null;
  const live = parseClaudeStatusLine(claude.live);
  const readingFromClaude = live
    ? { ...live, buckets: [...live.buckets, ...apiExtras(claude.api)] }
    : fromApiSnapshot(claude.api);
  const hasCachedWindows = Boolean(readingFromClaude?.buckets.length);
  const temporaryFailure = claude.code === "limited" || claude.code === "unavailable";
  const liveDataIsUsable = Boolean(hasCachedWindows && live && temporaryFailure);
  const notice = liveDataIsUsable ? undefined : claudeUsageNotice(claude.code, hasCachedWindows);
  if (notice) return claudeNoticeReading(claude, notice, readingFromClaude, temporaryFailure);
  if (!readingFromClaude) return null;
  return claudeAvailableReading(claude, readingFromClaude);
}

export async function checkLocalUsage(
  execFn: ExecFn,
  installed: Set<string> | null = null,
  force = false,
): Promise<UsageReading[]> {
  const [c, x, o] = await Promise.all(
    [
      ["claude", claudeScript(force)],
      ["codex", CODEX],
      ["opencode", OPENCODE],
    ].map(([name, script]) => (!installed || installed.has(name) ? sh(execFn, script) : "")),
  );
  const [tokens, resetAt, fresh] = o.split("|").map(Number);
  const opencode: UsageReading | null =
    Number.isFinite(tokens) && Number.isFinite(resetAt)
      ? {
          provider: "opencode",
          status: "ok",
          label: "",
          buckets: [],
          text: fresh && !tokens ? "inactive" : `${formatTokens(tokens)} tokens`,
          resetTime: new Date(resetAt * 1000).toISOString(),
        }
      : null;
  const out = [parseClaudeUsage(c), parseCodexUsage(x), opencode];
  return out.filter(present).map((r) => ({ ...r, detail: r.status === "ok" }));
}
