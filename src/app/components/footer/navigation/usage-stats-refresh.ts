import { knownAgents } from "herdr";
import { AGENT_DEFINITIONS } from "@/settings/definitions/agent-catalog";
import { FREEBUFF__AGENT_NAME, FREEBUFF__ICON_PATH } from "@/settings/definitions/freebuff";
import {
  FREEBUFF__AGENT_KEY,
  USAGE_STATS__AGENTS,
} from "@/settings/definitions/usage-stats-storage";
import { enabledAgents, readAgentSwitchState } from "@/app/stores/agent/switches";
import {
  importFreebuffUsage,
  readUsageCache,
  scanUsage,
  type StoredUsage,
} from "@/app/apis/system/usage-stats-scan";

export type UsageAgent = { key: string; name: string; icon: string | null; tint: boolean };

export async function enabledUsageAgents(): Promise<UsageAgent[]> {
  const [enabled, known] = await Promise.all([
    readAgentSwitchState().then(enabledAgents),
    knownAgents().catch(() => []),
  ]);
  const programs = new Map(known.map((program) => [program.key, program]));
  const scanned = USAGE_STATS__AGENTS.filter((key) => enabled.has(key)).map((key) => ({
    key,
    name: AGENT_DEFINITIONS[key].label,
    icon: programs.get(key)?.icon ?? null,
    tint: programs.get(key)?.tint ?? false,
  }));
  return [
    ...scanned,
    {
      key: FREEBUFF__AGENT_KEY,
      name: FREEBUFF__AGENT_NAME,
      icon: FREEBUFF__ICON_PATH,
      tint: false,
    },
  ];
}

let running: Promise<StoredUsage> | null = null;
let importing: Promise<StoredUsage> | null = null;

export function importFreebuff(previous?: StoredUsage): Promise<StoredUsage> {
  importing ??= (async () => {
    const stored = previous ?? (await readUsageCache());
    return importFreebuffUsage(stored);
  })().finally(() => {
    importing = null;
  });
  return importing;
}

export function refreshUsage(previous?: StoredUsage): Promise<StoredUsage> {
  running ??= (async () => {
    const [stored, agents] = await Promise.all([
      previous ?? readUsageCache(),
      enabledUsageAgents(),
    ]);
    return scanUsage(
      agents.map((agent) => agent.key).filter((key) => key !== FREEBUFF__AGENT_KEY),
      stored,
    );
  })().finally(() => {
    running = null;
  });
  return running;
}
