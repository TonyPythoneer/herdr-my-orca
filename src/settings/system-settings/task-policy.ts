import { AGENT } from "@/settings/definitions/agent-catalog";
import {
  USAGE__SESSION_WINDOW_MINUTES,
  USAGE__WEEKLY_WINDOW_MINUTES,
} from "@/settings/system-settings/usage-policy";
import { MOD__BOTTOM_NAVIGATION_ID } from "@/settings/definitions/mod-ids";

export const TASK__RETRY_INTERVAL_MS = 2 * 60_000;
export const TASK__SLOW_RETRY_INTERVAL_MS = 30 * 60_000;
export const TASK__SLOW_RETRY_AFTER_COUNT = 4;
export const TASK__NOTE_MAX_LENGTH = 300;
export const TASK__TIMEOUT_MS = 180_000;
export const TASK__DEFAULT_DELAY_SECONDS = 5;
export const TASK__WRITE_ATTEMPT_COUNT = 2;
export const TASK__REFRESH_INTERVAL_MS = 30_000;
export const TASK__USAGE_RESET_CHECK_MAX_AGE_MS = 5 * 60_000;
export const TASK__SCAN_COMMAND = `${MOD__BOTTOM_NAVIGATION_ID}.tasks-scan`;
export const TASK__PING_PROMPT = "ping";
export const TASK__NEW_TASK_ID_PREFIX = "task-";
export const TASK__NEW_TASK_NAME = "New task";
export const TASK__NEW_TASK_TIME_OF_DAY = "09:00";
export const TASK__CLAUDE_PING_ARGV = [
  AGENT.claude,
  "-p",
  TASK__PING_PROMPT,
  "--model",
  "haiku",
  "--effort",
  "low",
];
export const TASK__CLAUDE_RESET_PING_ID = "claude-reset-ping";
export const TASK__CLAUDE_RESET_PING_NAME = "Claude reset ping";
export const TASK__CODEX_RESET_PING_ID = "codex-reset-ping";
export const TASK__CODEX_RESET_PING_NAME = "Codex reset ping";
export const TASK__DEFAULT_CODEX_MODEL = "gpt-5.6-luna";
export const TASK__WINDOW_MINUTES = {
  h5: USAGE__SESSION_WINDOW_MINUTES,
  wk: USAGE__WEEKLY_WINDOW_MINUTES,
};
