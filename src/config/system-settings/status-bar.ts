export const STATUS_BAR__MIN_REFRESH_INTERVAL_MS = 2000;
export const STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS = 300000;
export const STATUS_BAR__WORKTREE_FOLLOW_INTERVAL_MS = 3000;
export const STATUS_BAR__WORKTREE_CHECKOUT_CACHE_TTL_MS = 60000;
export const STATUS_BAR__WORKTREE_FOLLOW_POLL_INTERVAL_MS = 50;
export const STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS = 4000;

export const STATUS_BAR__WATCHED_USAGE_FOLDERS = (home: string): string[] => [
  `${home}/.cache/herdr-usage`,
  `${home}/.codex/sessions`,
  `${home}/.local/share/opencode`,
];
export const STATUS_BAR__GATEWAY_REFRESH_INTERVAL_MS = 15000;

export const GATEWAY_USAGE__COUNT_WINDOW_MS = 60 * 60 * 1000;
export const GATEWAY_USAGE__KILO_FREE_ESTIMATE_LIMIT_COUNT = 200;
