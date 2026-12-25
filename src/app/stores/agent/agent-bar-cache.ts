import { setShared, shared } from "herdr";
import { MOD__NEW_TAB_MENU_ID } from "@/settings/definitions/mod-ids";
import { parseAgentBarCache, type AgentBarCache } from "@/app/stores/agent/inventory-state";

export type { AgentBarCache };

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

function sameBar(previous: AgentBarCache, next: Omit<AgentBarCache, "at">): boolean {
  return (
    previous.herdrEnv === next.herdrEnv &&
    previous.freebuff === next.freebuff &&
    previous.deepaiCode === next.deepaiCode &&
    JSON.stringify(previous.agents) === JSON.stringify(next.agents) &&
    JSON.stringify(previous.disabled) === JSON.stringify(next.disabled)
  );
}

export function cachedAgentBar(machine: string | null): AgentBarCache | null {
  return parseAgentBarCache(all()[slot(machine)]);
}

export function rememberAgentBar(machine: string | null, bar: Omit<AgentBarCache, "at">): void {
  const key = slot(machine);
  const current = all();
  const previous = parseAgentBarCache(current[key]);
  const next: Omit<AgentBarCache, "at"> = {
    ...bar,
    freebuff: bar.freebuff ?? previous?.freebuff,
    ...((bar.deepaiCode ?? previous?.deepaiCode) === undefined
      ? {}
      : { deepaiCode: bar.deepaiCode ?? previous?.deepaiCode }),
  };

  if (previous && sameBar(previous, next)) return;
  setShared(AGENT_BAR_CACHE_KEY, { ...current, [key]: { ...next, at: Date.now() } });
}
