import { exec } from "herdr";
import {
  USAGE__CODEX_REQUEST_TIMEOUT_SECONDS,
  USAGE__CODEX_RESET_TIMEOUT_SECONDS,
} from "../../config/system-settings/usage-policy.js";
import { isRecord, type ExecFn } from "../../models/usage.js";

const request = (timeoutSeconds: number) => `
codex_home="\${CODEX_HOME:-$HOME/.codex}"
auth="$codex_home/auth.json"
token=$(jq -er '.tokens.access_token | strings | select(test("^[A-Za-z0-9._~-]+$"))' "$auth" 2>/dev/null) || exit 1
account=$(jq -er '.tokens.account_id | strings | select(test("^[A-Za-z0-9][A-Za-z0-9._~-]*$"))' "$auth" 2>/dev/null) || exit 1
token_expiry=$(printf '%s' "$token" | jq -Rr 'split(".")[1] | gsub("-";"+") | gsub("_";"/") | @base64d | fromjson | .exp | numbers' 2>/dev/null)
if [ -n "$token_expiry" ] && [ "$token_expiry" -le "$(date +%s)" ]; then
  printf '{"code":"token_expired"}'
  exit 0
fi
headers=$(mktemp) || exit 1
trap 'rm -f "$headers"' EXIT HUP INT TERM
request() {
  { printf 'Authorization: Bearer %s\\n' "$token"
    printf 'ChatGPT-Account-Id: %s\\n' "$account"
    printf 'OpenAI-Beta: codex-1\\nUser-Agent: codex-cli\\noriginator: Codex Desktop\\n'
  } | curl -q -sS --max-time ${timeoutSeconds} -D "$headers" -H @- -w '\\n%{http_code}' "$@"
}
get() {
  response=$(request "$@") || return 1
  status=$(printf '%s\\n' "$response" | tail -n 1)
  body=$(printf '%s\\n' "$response" | sed '$d')
  if [ "$status" = 401 ]; then
    printf '{"code":"token_expired"}'
  elif [ "$status" = 429 ]; then
    delay=$(awk 'tolower($1) == "retry-after:" {gsub(/\\r/, "", $2); print $2}' "$headers" | tail -n 1)
    [ "$delay" -gt 0 ] 2>/dev/null || delay=60
    printf '{"code":"rate_limited","retryAfterSeconds":%s}' "$delay"
  elif [ "$status" -ge 200 ] && [ "$status" -lt 300 ]; then
    printf '%s' "$body"
  else
    return 1
  fi
}
url=https://chatgpt.com/backend-api/wham
`;

export const CODEX_USAGE_REQUEST = `${request(USAGE__CODEX_REQUEST_TIMEOUT_SECONDS)}
[ -z "$1" ] || [ "$account" = "$1" ] || { printf '{"code":"account_changed"}'; exit; }
payload=$(get "$url/usage") || exit 1
printf '%s' "$payload" | jq -ce --arg home "$codex_home" --arg now "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '
  def window: select(. != null) |
    {window_minutes: (.limit_window_seconds / 60 | ceil), used_percent, resets_at: .reset_at};
  if .code then . + {source:"http",cliHome:$home,updatedAt:$now} else
  {primary: (.rate_limit.primary_window | window // null), secondary: (.rate_limit.secondary_window | window // null), planType: (.plan_type // null), source:"http",cliHome:$home,updatedAt:$now}
  | select(.primary or .secondary) end'
`;

async function codexRequest(
  script: string,
  args: string[],
  execFn: ExecFn,
  timeoutSeconds = USAGE__CODEX_REQUEST_TIMEOUT_SECONDS,
): Promise<unknown> {
  try {
    const result = await execFn(
      "sh",
      ["-c", request(timeoutSeconds) + script, "codex-usage", ...args],
      {
        timeout: (timeoutSeconds + 2) * 1000,
      },
    );
    return result.code === 0 ? JSON.parse(result.stdout) : null;
  } catch {
    return null;
  }
}

export type CodexResetOffer = {
  accountId: string;
  count: number;
  nextExpiresAt?: string | null;
  offerId?: string | null;
  cliHome?: string;
};

export async function readCodexResetOffer(execFn: ExecFn = exec): Promise<CodexResetOffer | null> {
  const result = await codexRequest(
    `payload=$(get "$url/rate-limit-reset-credits") || exit 1
    printf '%s' "$payload" | jq -ce --arg account "$account" --arg home "$codex_home" '
      {accountId: $account, cliHome: $home,
       count: (.available_count // ([.credits[]? | select(.status == "available")] | length)),
       offerId: ([.credits[]? | select(.status == "available") | (.id // .credit_id // .offer_id)] | map(select(type == "string")) | sort | .[0] // null),
       nextExpiresAt: ([.credits[]? | select(.status == "available") | (.expires_at // .expiresAt)] | map(select(type == "string")) | sort | .[0] // null)}'`,
    [],
    execFn,
  );
  if (
    !isRecord(result) ||
    typeof result.accountId !== "string" ||
    !result.accountId ||
    typeof result.count !== "number" ||
    !Number.isSafeInteger(result.count) ||
    result.count < 0
  )
    return null;
  return {
    accountId: result.accountId,
    count: result.count,
    nextExpiresAt: typeof result.nextExpiresAt === "string" ? result.nextExpiresAt : null,
    ...(typeof result.offerId === "string" ? { offerId: result.offerId } : {}),
    ...(typeof result.cliHome === "string" ? { cliHome: result.cliHome } : {}),
  };
}

export async function redeemCodexResetCredit(
  offer: CodexResetOffer,
  execFn: ExecFn = exec,
  attemptId?: string,
): Promise<{ message: string; redeemed: boolean; uncertain?: boolean }> {
  const result = await codexRequest(
    `[ "$account" = "$1" ] || { printf '{"code":"account_changed"}'; exit; }
    key="$2"
    if [ -z "$key" ]; then
      umask 077
      directory="$HOME/.cache/herdr-usage/codex-reset"
      mkdir -p "$directory" || exit 1
      pending="$directory/$account"
      if [ ! -s "$pending" ]; then
        temporary=$(mktemp "$directory/attempt.XXXXXX") || exit 1
        (uuidgen 2>/dev/null || cat /proc/sys/kernel/random/uuid) > "$temporary"
        [ ! -s "$temporary" ] || ln "$temporary" "$pending" 2>/dev/null
        rm -f "$temporary"
      fi
      key=$(cat "$pending" 2>/dev/null)
    fi
    [ -n "$key" ] || exit 1
    body=$(jq -nc --arg key "$key" '{redeem_request_id: $key}') || exit 1
    result=$(get "$url/rate-limit-reset-credits/consume" -X POST -H 'Content-Type: application/json' --data "$body") || exit 1
    code=$(printf '%s' "$result" | jq -er '.code | strings') || exit 1
    case "$code" in
      reset|nothing_to_reset|no_credit|already_redeemed)
        [ -z "$pending" ] || [ "$(cat "$pending" 2>/dev/null)" != "$key" ] || rm -f "$pending" ;;
    esac
    printf '%s' "$result"`,
    [offer.accountId, attemptId ?? ""],
    execFn,
    USAGE__CODEX_RESET_TIMEOUT_SECONDS,
  );
  const code = isRecord(result) ? result.code : null;
  switch (code) {
    case "reset":
      return { message: "Codex usage limits reset.", redeemed: true };
    case "nothing_to_reset":
      return { message: "Codex has no eligible usage windows to reset.", redeemed: false };
    case "no_credit":
    case "already_redeemed":
      return { message: "No reset credit is available.", redeemed: false };
    case "account_changed":
      return { message: "The active Codex account changed. Open Usage again.", redeemed: false };
    case "token_expired":
      return { message: "Codex access token expired. Run Codex to update usage.", redeemed: false };
    default:
      return {
        message: "Could not confirm the reset. Check your remaining credits before trying again.",
        redeemed: false,
        uncertain: true,
      };
  }
}
