import { OFFICIAL_AGENT_KEYS } from "../../../config/definitions/agent-catalog.js";
import { FREEBUFF__APP_ID, FREEBUFF__RUN } from "../../../config/definitions/freebuff.js";
import type { DiscoveredAgent } from "../../../services/agent-discovery/catalog.js";

export type AgentRow = DiscoveredAgent;

export function agentWindow(
  total: number,
  start: number,
  full = 5,
): { start: number; count: number; left: boolean; right: boolean } {
  const last = Math.max(0, total - full);
  const at = Math.max(0, Math.min(start, last));
  return {
    start: at,
    count: Math.min(total - at, at < last ? full + 1 : full),
    left: at > 0,
    right: at < last,
  };
}

export function installedEnabledAgents(
  agents: AgentRow[] | null | undefined,
  disabled: Set<string>,
): (AgentRow & { key: string })[] {
  const seen = new Set<string>();
  return (agents ?? []).filter((agent): agent is AgentRow & { key: string } => {
    if (
      !agent ||
      typeof agent.key !== "string" ||
      !OFFICIAL_AGENT_KEYS.has(agent.key) ||
      disabled.has(agent.key) ||
      seen.has(agent.key)
    ) {
      return false;
    }
    if (!agent.installed) return false;
    seen.add(agent.key);
    return true;
  });
}

export const offeredAgents = installedEnabledAgents;

export function freebuffVisible(detected: unknown): boolean {
  return detected === true;
}

export function freebuffRun(agents: AgentRow[] | null | undefined): string[] {
  const configured = (agents ?? []).find((agent) => agent?.key === FREEBUFF__APP_ID);
  const run = configured?.run;
  if (Array.isArray(run) && run.length && run.every((part) => typeof part === "string"))
    return [...run];
  return [...FREEBUFF__RUN];
}

export function emptyAgentState(officialCount: number, freebuff: boolean): boolean {
  return officialCount === 0 && !freebuff;
}
