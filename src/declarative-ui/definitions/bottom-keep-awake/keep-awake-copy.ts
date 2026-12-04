import type { KeepAwakeMode, KeepAwakeStatus } from "../../../services/keep-awake/keep-awake.js";

export const KEEP_AWAKE_COPY = {
  title: "Keep computer awake",
  active: "Active",
  inactive: "Inactive",
  idle: "Idle",
  off: "Off",
  on: "On",
  agent: "Agent",
  onDescription: "Keep this computer awake continuously",
  agentDescription: "Stay awake while an agent is working",
  offDescription: "Allow normal system sleep behavior",
  tooltipOff: "Keep computer awake: Off",
  tooltipOn: "Keep computer awake: On",
  tooltipAgentActive: "Keep computer awake: Active",
  tooltipAgentIdle: "Keep computer awake: Idle",
} as const;

export function modeLabel(mode: KeepAwakeMode): string {
  if (mode === "on") return KEEP_AWAKE_COPY.on;
  if (mode === "agent") return KEEP_AWAKE_COPY.agent;
  return KEEP_AWAKE_COPY.off;
}

export function tooltipLabel(status: KeepAwakeStatus): string {
  if (status.mode === "on") return KEEP_AWAKE_COPY.tooltipOn;
  if (status.mode === "agent")
    return status.active ? KEEP_AWAKE_COPY.tooltipAgentActive : KEEP_AWAKE_COPY.tooltipAgentIdle;
  return KEEP_AWAKE_COPY.tooltipOff;
}
