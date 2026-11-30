import type { DiscoveredAgent } from "../../services/agent-discovery/catalog.js";
import { NEW_TAB_MENU__MODEL_SPECS } from "../../config/definitions/new-tab-models.js";
import {
  cachedModels,
  probeModels,
  type ModelRow,
} from "../../services/new-tab-menu/model-cache.js";

export type NewTabMenuModelSelectionState = {
  agent: DiscoveredAgent | null;
  backAt: number;
  models: ModelRow[] | null;
  failed: boolean;
  filter: string;
};

export function createNewTabMenuModelSelection() {
  const state: NewTabMenuModelSelectionState = {
    agent: null,
    backAt: 0,
    models: null,
    failed: false,
    filter: "",
  };
  let generation = 0;

  return {
    state,
    reset(): void {
      generation += 1;
      state.agent = null;
      state.backAt = 0;
      state.models = null;
      state.failed = false;
      state.filter = "";
    },
    select(agent: DiscoveredAgent, backAt: number): number | null {
      generation += 1;
      state.agent = agent;
      state.backAt = backAt;
      state.models = cachedModels(agent.key ?? "");
      state.failed = false;
      state.filter = "";
      return state.models || !NEW_TAB_MENU__MODEL_SPECS[agent.key ?? ""]?.probe ? null : generation;
    },
    back(): void {
      generation += 1;
      state.agent = null;
    },
    async load(agent: DiscoveredAgent, request: number): Promise<void> {
      try {
        const models = await probeModels(agent.key ?? "");
        if (request === generation && state.agent === agent && models) state.models = models;
      } catch {
        if (request === generation && state.agent === agent) state.failed = true;
      }
    },
  };
}
