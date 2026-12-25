import { knownAgents } from "herdr";
import { AGENT_DEFINITIONS } from "@/settings/definitions/agent-catalog";
import {
  DEEPAI_CODE__APP_ID,
  DEEPAI_CODE__ICON_PATH,
  DEEPAI_CODE__USAGE_NAME,
} from "@/settings/definitions/deepai-code";
import { FREEBUFF__AGENT_NAME, FREEBUFF__ICON_PATH } from "@/settings/definitions/freebuff";
import {
  FREEBUFF__AGENT_KEY,
  USAGE_STATS__AGENTS,
} from "@/settings/definitions/usage-stats-storage";
import { USAGE_STATS__SCAN_FRESH_MS } from "@/settings/system-settings/usage-stats-policy";
import { enabledAgents, readAgentSwitchState } from "@/app/stores/agent/switches";
import { publishUsageStatsFreebuff } from "@/app/stores/usage/usage-stats-state";
import {
  importFreebuffUsage,
  readUsageCache,
  scanUsage,
  type StoredUsage,
} from "@/app/apis/system/usage-stats-scan";

export type UsageAgent = { key: string; name: string; icon: string | null; tint: boolean };

let knownPrograms: Promise<Awaited<ReturnType<typeof knownAgents>>> | undefined;

function knownProgramList(): Promise<Awaited<ReturnType<typeof knownAgents>>> {
  knownPrograms ??= knownAgents().catch(() => []);
  return knownPrograms;
}

const DEEPAI_CODE_USAGE_AGENT: UsageAgent = {
  key: DEEPAI_CODE__APP_ID,
  name: DEEPAI_CODE__USAGE_NAME,
  icon: DEEPAI_CODE__ICON_PATH,
  tint: false,
};

export function defaultUsageAgents(): UsageAgent[] {
  return [
    ...USAGE_STATS__AGENTS.map((key) => ({
      key,
      name: AGENT_DEFINITIONS[key].label,
      icon: null,
      tint: false,
    })),
    DEEPAI_CODE_USAGE_AGENT,
    {
      key: FREEBUFF__AGENT_KEY,
      name: FREEBUFF__AGENT_NAME,
      icon: FREEBUFF__ICON_PATH,
      tint: false,
    },
  ];
}

export async function enabledUsageAgents(): Promise<UsageAgent[]> {
  const [switches, known] = await Promise.all([readAgentSwitchState(), knownProgramList()]);
  const enabled = enabledAgents(switches);
  const programs = new Map(known.map((program) => [program.key, program]));
  const scanned = USAGE_STATS__AGENTS.filter((key) => enabled.has(key)).map((key) => ({
    key,
    name: AGENT_DEFINITIONS[key].label,
    icon: programs.get(key)?.icon ?? null,
    tint: programs.get(key)?.tint ?? false,
  }));
  return [
    ...scanned,
    ...(switches.disabled.has(DEEPAI_CODE__APP_ID) ? [] : [DEEPAI_CODE_USAGE_AGENT]),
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

let lastStoredUsage: StoredUsage | undefined;

export function peekUsageCache(): StoredUsage | undefined {
  return lastStoredUsage;
}

export function importFreebuff(previous?: StoredUsage): Promise<StoredUsage> {
  importing ??= (async () => {
    const stored = previous ?? (await readUsageCache());
    const next = await importFreebuffUsage(stored);
    lastStoredUsage = next;
    if (next !== stored) publishUsageStatsFreebuff(next.freebuff);
    return next;
  })().finally(() => {
    importing = null;
  });
  return importing;
}

let lastScanAt = 0;

export function refreshUsage(previous?: StoredUsage, force = false): Promise<StoredUsage> {
  if (
    !running &&
    !force &&
    previous &&
    lastScanAt > 0 &&
    Date.now() - lastScanAt < USAGE_STATS__SCAN_FRESH_MS
  ) {
    lastStoredUsage = previous;
    return Promise.resolve(previous);
  }
  running ??= (async () => {
    const [stored, agents] = await Promise.all([
      previous ?? readUsageCache(),
      enabledUsageAgents(),
    ]);
    lastStoredUsage = stored;
    const scanned = await scanUsage(
      agents.map((agent) => agent.key).filter((key) => key !== FREEBUFF__AGENT_KEY),
      stored,
    );
    lastScanAt = Date.now();
    lastStoredUsage = scanned;
    if (scanned !== stored) publishUsageStatsFreebuff(scanned.freebuff);
    return scanned;
  })().finally(() => {
    running = null;
  });
  return running;
}
