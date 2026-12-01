import type { Status } from "herdr";

export const AGENT_STATUS = {
  blocked: "blocked",
  working: "working",
  done: "done",
  idle: "idle",
} as const satisfies Record<Status, Status>;

export const AGENT_STATUS_ORDER = [
  AGENT_STATUS.blocked,
  AGENT_STATUS.working,
  AGENT_STATUS.done,
  AGENT_STATUS.idle,
] as const;

export const AGENT_STATUS_RANK: Record<string, number> = {
  blocked: 4,
  done: 3,
  working: 2,
  idle: 1,
};
