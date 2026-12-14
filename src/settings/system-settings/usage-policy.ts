export const USAGE__CLAUDE_STATUSLINE_FRESH_MINUTES = 5;
export const USAGE__CLAUDE_OAUTH_CACHE_FRESH_MINUTES = 1;
export const USAGE__CLAUDE_OAUTH_FETCH_MAX_SECONDS = 10;
export const USAGE__CHECK_SCRIPT_TIMEOUT_MS = 20_000;
export const USAGE__ANTIGRAVITY_CHECK_TIMEOUT_MS = 25_000;
export const USAGE__OMP_CHECK_TIMEOUT_MS = 60_000;
export const USAGE__SESSION_WINDOW_MINUTES = 300;
export const USAGE__WEEKLY_WINDOW_MINUTES = 10_080;
export const USAGE__CODEX_REQUEST_TIMEOUT_SECONDS = 10;
export const USAGE__CODEX_RESET_TIMEOUT_SECONDS = 30;
export const USAGE__CODEX_RESET_REFRESH_DELAY_MS = 250;
export const USAGE__CODEX_RESET_REFRESH_RETRIES = 3;
export const USAGE__CLAUDE_OAUTH_BACKOFF_SECONDS = 60;
export const USAGE__CLAUDE_OAUTH_MAX_BACKOFF_SECONDS = 86_400;
export const USAGE__AGENT_SWITCH_POLL_INTERVAL_MS = 500;
export const USAGE__EXTENDED_PENDING_TIMEOUT_MS = 90_000;
export const USAGE__LOCAL_PENDING_TIMEOUT_MS = 45_000;
export const USAGE__PROVIDER_AGENT_KEYS: Readonly<Record<string, readonly string[]>> = {
  claude: ["claude"],
  codex: ["codex"],
  opencode: ["opencode"],
  antigravity: ["antigravity"],
  anthropic: ["omp"],
  openai: ["omp"],
  commandcode: ["omp"],
  "github-copilot": ["copilot", "omp"],
  cursor: ["cursor", "omp"],
};
