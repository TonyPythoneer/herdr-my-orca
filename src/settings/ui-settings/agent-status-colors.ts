import { AGENT_STATUS } from "@/settings/definitions/agent-status";

export const AGENT_STATUS__COLORS = {
  [AGENT_STATUS.blocked]: "#ea580c",
  [AGENT_STATUS.working]: "#eab308",
  [AGENT_STATUS.done]: "#10b981",
  [AGENT_STATUS.idle]: "#73737366",
} as const;
