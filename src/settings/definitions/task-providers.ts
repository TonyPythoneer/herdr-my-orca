import { AGENT } from "@/settings/definitions/agent-catalog";

export const TASK_PROVIDERS = [AGENT.claude, AGENT.codex] as const;
export const TASK_FIVE_HOUR_WINDOW = "h5";
export const TASK_WINDOW_LABELS = { h5: "5h", wk: "weekly" };
export const TASK_PROVIDER_LABELS = { claude: "Claude", codex: "Codex" };
