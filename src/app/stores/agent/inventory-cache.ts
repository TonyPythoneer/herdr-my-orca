import type { KnownAgent } from "@/app/stores/agent/inventory";
import { parseDiscoveredAgents } from "@/app/stores/agent/inventory-state";

const CACHE_KEY = "agent-manager.inventory.v1";

export function readAgentInventoryCache(): unknown {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    return parseDiscoveredAgents(value) ?? null;
  } catch {
    return null;
  }
}

export function writeAgentInventoryCache(agents: readonly KnownAgent[] | undefined): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(agents ?? []));
  } catch {}
}
