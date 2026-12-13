import { knownAgents } from "herdr";
import { AGENT_DEFINITIONS } from "@/settings/definitions/agent-catalog";
import { USAGE_STATS__AGENTS } from "@/settings/definitions/usage-stats-storage";
import { enabledAgents, readAgentSwitchState } from "@/app/stores/agent/switches";
import { readUsageCache, scanUsage, type StoredUsage } from "@/app/apis/system/usage-stats-scan";

export type UsageAgent = { key: string; name: string; icon: string | null; tint: boolean };

export async function enabledUsageAgents(): Promise<UsageAgent[]> {
  const [enabled, known] = await Promise.all([
    readAgentSwitchState().then(enabledAgents),
    knownAgents().catch(() => []),
  ]);
  const programs = new Map(known.map((program) => [program.key, program]));
  return USAGE_STATS__AGENTS.filter((key) => enabled.has(key)).map((key) => ({
    key,
    name: AGENT_DEFINITIONS[key].label,
    icon: programs.get(key)?.icon ?? null,
    tint: programs.get(key)?.tint ?? false,
  }));
}

let running: Promise<StoredUsage> | null = null;

export function refreshUsage(previous?: StoredUsage): Promise<StoredUsage> {
  running ??= (async () => {
    const [stored, agents] = await Promise.all([
      previous ?? readUsageCache(),
      enabledUsageAgents(),
    ]);
    return scanUsage(
      agents.map((agent) => agent.key),
      stored,
    );
  })().finally(() => {
    running = null;
  });
  return running;
}
