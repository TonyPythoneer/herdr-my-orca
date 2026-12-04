import { setShared, shared } from "herdr";
import { MOD__NEW_TAB_MENU_ID } from "../../config/definitions/mod-ids.js";
import type { DiscoveredAgent } from "../agent-discovery/catalog.js";

export type AgentBarCache = {
  at: number;
  agents: DiscoveredAgent[];
  disabled: string[];
  herdrEnv: boolean;
  freebuff: boolean | undefined;
};

export const AGENT_BAR_CACHE_KEY = `${MOD__NEW_TAB_MENU_ID}.agent-bar.v1`;

function slot(machine: string | null): string {
  return machine ?? "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function all(): Record<string, unknown> {
  const value = shared(AGENT_BAR_CACHE_KEY);
  return isRecord(value) ? value : {};
}

function isDiscoveredAgent(value: unknown): value is DiscoveredAgent {
  return (
    value !== null && typeof value === "object" && "key" in value && typeof value.key === "string"
  );
}

function isAgentBarCache(value: unknown): value is AgentBarCache {
  if (!isRecord(value)) return false;
  if (!hasValidCacheTime(value)) return false;
  if (!hasValidAgentList(value)) return false;
  if (!hasValidDisabledList(value)) return false;
  return (
    typeof value.herdrEnv === "boolean" &&
    (!("freebuff" in value) || value.freebuff === undefined || typeof value.freebuff === "boolean")
  );
}

function hasValidCacheTime(value: Record<string, unknown>): boolean {
  return "at" in value && typeof value.at === "number" && Number.isFinite(value.at);
}

function hasValidAgentList(value: Record<string, unknown>): boolean {
  return "agents" in value && Array.isArray(value.agents) && value.agents.every(isDiscoveredAgent);
}

function hasValidDisabledList(value: Record<string, unknown>): boolean {
  return (
    "disabled" in value &&
    Array.isArray(value.disabled) &&
    value.disabled.every((agent) => typeof agent === "string")
  );
}

export function cachedAgentBar(machine: string | null): AgentBarCache | null {
  const hit = all()[slot(machine)];
  return isAgentBarCache(hit) ? hit : null;
}

export function rememberAgentBar(machine: string | null, bar: Omit<AgentBarCache, "at">): void {
  const key = slot(machine);
  const current = all();
  const previous = current[key];
  const next = {
    ...bar,
    freebuff: bar.freebuff ?? (isAgentBarCache(previous) ? previous.freebuff : undefined),
  };

  if (
    isAgentBarCache(previous) &&
    JSON.stringify({ ...previous, at: 0 }) === JSON.stringify({ ...next, at: 0 })
  )
    return;
  setShared(AGENT_BAR_CACHE_KEY, { ...current, [key]: { ...next, at: Date.now() } });
}
