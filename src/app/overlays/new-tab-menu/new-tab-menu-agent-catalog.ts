import {
  agentCatalogSnapshot,
  currentInventory,
  mergeInventory,
  refreshAgentCatalog,
  resetAgentCatalog,
} from "@/app/stores/agent/catalog";

export { resetAgentCatalog };
import type { AgentInventory, DiscoveredAgent } from "@/app/models/agent";

export type NewTabMenuInventory = AgentInventory & {
  disabled?: string[];
  freebuff?: boolean;
  deepaiCode?: boolean;
  herdrEnv?: boolean;
};

export function createNewTabMenuAgentCatalog() {
  const state: {
    agents: DiscoveredAgent[] | null;
    failed: boolean;
    loading: boolean;
  } = { agents: null, failed: false, loading: false };
  let generation = 0;

  return {
    state,
    restore(machine: string | null, value: unknown, fallback: NewTabMenuInventory | null = null) {
      const fresh = currentInventory(value) as NewTabMenuInventory | null;
      const inventory = fresh ?? fallback;
      const cached = agentCatalogSnapshot(machine);

      state.agents = cached.agents?.length
        ? mergeInventory(cached.agents, fresh?.agents)
        : (inventory?.agents ?? cached.agents);
      state.failed = cached.failed;
      return { inventory, cached: cached.agents ?? undefined };
    },
    current(value: unknown): DiscoveredAgent[] | null {
      const inventory = this.inventory(value);
      return inventory?.agents
        ? mergeInventory(state.agents ?? [], inventory.agents)
        : state.agents;
    },
    inventory(value: unknown): NewTabMenuInventory | null {
      return currentInventory(value) as NewTabMenuInventory | null;
    },
    async refresh(
      machine: string | null,
      defaultAgents: DiscoveredAgent[] | null,
      isCurrent: () => boolean,
    ): Promise<boolean> {
      const request = ++generation;
      state.loading = true;
      const result = await refreshAgentCatalog(machine);
      if (request !== generation) return false;
      if (!isCurrent()) {
        state.loading = false;
        return false;
      }
      state.agents = result.agents ?? state.agents ?? defaultAgents;
      state.failed = result.failed;
      state.loading = false;
      return true;
    },
  };
}
