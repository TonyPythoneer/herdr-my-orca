import { discoverAgents } from "@/app/apis/agents/catalog";
import { withLocalProgramRuns } from "@/app/services/agent/manager-config";
import type { DiscoveredAgent } from "@/app/models/agent";
import {
  parseAgentInventory,
  type AgentInventorySnapshot,
} from "@/app/stores/agent/inventory-state";
import { NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS } from "@/settings/system-settings/new-tab-menu-policy";

export type AgentCatalogSnapshot = { agents: DiscoveredAgent[] | null; failed: boolean };

const agentsByMachine = new Map<string, DiscoveredAgent[]>();
const agentsFailedByMachine = new Set<string>();
const catalogRequests = new Map<string, Promise<AgentCatalogSnapshot>>();

const machineKey = (machine: string | null): string => JSON.stringify(machine);

export function resetAgentCatalog(): void {
  agentsByMachine.clear();
  agentsFailedByMachine.clear();
  catalogRequests.clear();
}

export async function fetchAgentCatalog(machine: string | null): Promise<DiscoveredAgent[]> {
  const agents = await discoverAgents(machine);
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

export function currentInventory(
  inventory: unknown,
  now = Date.now(),
): AgentInventorySnapshot | null {
  const parsed = parseAgentInventory(inventory);
  if (!parsed || !parsed.agents || parsed.at === undefined) return null;
  return now - parsed.at < NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS
    ? (inventory as AgentInventorySnapshot)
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
