import { OFFICIAL_AGENT_KEYS } from "@/settings/definitions/agent-catalog";
import { DEEPAI_CODE__APP_ID, DEEPAI_CODE__RUN } from "@/settings/definitions/deepai-code";
import { FREEBUFF__APP_ID, FREEBUFF__RUN } from "@/settings/definitions/freebuff";
import type { DiscoveredAgent } from "@/app/models/agent";

export type AgentRow = DiscoveredAgent;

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

export function freebuffVisible(detected: unknown): boolean {
  return detected === true;
}

function configuredRun(
  agents: AgentRow[] | null | undefined,
  key: string,
  fallback: readonly string[],
): string[] {
  const run = (agents ?? []).find((agent) => agent?.key === key)?.run;
  if (Array.isArray(run) && run.length && run.every((part) => typeof part === "string"))
    return [...run];
  return [...fallback];
}

export function freebuffRun(agents: AgentRow[] | null | undefined): string[] {
  return configuredRun(agents, FREEBUFF__APP_ID, FREEBUFF__RUN);
}

export function deepaiCodeRun(agents: AgentRow[] | null | undefined): string[] {
  return configuredRun(agents, DEEPAI_CODE__APP_ID, DEEPAI_CODE__RUN);
}
