import { knownAgents } from "herdr";
import {
  NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS,
  NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS,
} from "../../config/system-settings/new-tab-menu-policy.js";
import { withLocalProgramRuns } from "../agent-launch/manager-config.js";

export type DiscoveredAgent = {
  key?: string;
  name?: string;
  installed?: boolean;
  run?: string[];
  tile?: string | null;
  color?: string | null;
  icon?: string | null;
  tint?: boolean;
  shell?: boolean;
  agent?: boolean;
};
export type AgentInventory = {
  at?: number;
  agents?: DiscoveredAgent[];
  [key: string]: unknown;
};
export type AgentCatalogSnapshot = { agents: DiscoveredAgent[] | null; failed: boolean };

const agentsByMachine = new Map<string, DiscoveredAgent[]>();
const agentsFailedByMachine = new Set<string>();
const catalogRequests = new Map<string, Promise<AgentCatalogSnapshot>>();

const machineKey = (machine: string | null): string => JSON.stringify(machine);

export async function fetchAgentCatalog(machine: string | null): Promise<DiscoveredAgent[]> {
  const agents = (await knownAgents({ on: machine })) as DiscoveredAgent[];
  return machine ? agents : withLocalProgramRuns(agents);
}

export function agentCatalogSnapshot(machine: string | null): AgentCatalogSnapshot {
  const key = machineKey(machine);
  return { agents: agentsByMachine.get(key) ?? null, failed: agentsFailedByMachine.has(key) };
}

export function refreshAgentCatalog(machine: string | null): Promise<AgentCatalogSnapshot> {
  const key = machineKey(machine);
  const running = catalogRequests.get(key);
  if (running) return running;
  const request = fetchAgentCatalog(machine)
    .then((agents) => {
      agentsByMachine.set(key, agents);
      agentsFailedByMachine.delete(key);
      return { agents, failed: false };
    })
    .catch(() => {
      agentsFailedByMachine.add(key);
      return { agents: agentsByMachine.get(key) ?? null, failed: true };
    })
    .finally(() => catalogRequests.delete(key));
  catalogRequests.set(key, request);
  return request;
}

export function currentInventory(inventory: unknown, now = Date.now()): AgentInventory | null {
  const value = inventory as AgentInventory | null | undefined;
  return value &&
    Array.isArray(value.agents) &&
    now - Number(value.at) < NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS
    ? value
    : null;
}

export function mergeInventory(
  known: DiscoveredAgent[] | null | undefined,
  inventory: DiscoveredAgent[] | null | undefined,
): DiscoveredAgent[] {
  if (!Array.isArray(inventory) || inventory.length === 0) return known ?? [];
  if (!Array.isArray(known) || known.length === 0) return inventory;
  const fresh = new Map(
    inventory.filter((agent) => agent?.key).map((agent) => [agent.key as string, agent]),
  );
  return known.map((agent) => {
    const current = fresh.get(agent.key as string);
    if (!current) return agent;
    const run = Array.isArray(current.run) && current.run.length ? [...current.run] : agent.run;
    return { ...agent, installed: Boolean(current.installed), run };
  });
}

type Exec = (
  command: string,
  args: string[],
  options?: { timeout?: number; on?: string },
) => Promise<{ code: number }>;

export function freebuffCheckArgs(): string[] {
  return ["-lic", "command -v -- freebuff >/dev/null 2>&1"];
}

export async function detectFreebuff(exec: Exec, machine: string | null = null): Promise<boolean> {
  try {
    const result = await exec("zsh", freebuffCheckArgs(), {
      timeout: NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS,
      ...(machine ? { on: machine } : {}),
    });
    return result.code === 0;
  } catch {
    return false;
  }
}
