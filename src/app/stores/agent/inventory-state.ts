import type { DiscoveredAgent } from "@/app/models/agent";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export const AGENT_INVENTORY_KEY = "agent-manager.inventory";

export type PublishedAgent = DiscoveredAgent & {
  key: string;
  enabled?: boolean;
  homepage?: string;
};

export type PublishedUnofficialAgent = {
  key: string;
  installed?: boolean;
  [field: string]: unknown;
};

export type AgentInventorySnapshot = {
  at?: number;
  agents?: PublishedAgent[];
  disabled?: string[];
  herdrEnv?: boolean;
  freebuff?: boolean;
  deepaiCode?: boolean;
  unofficial?: PublishedUnofficialAgent[];
  [field: string]: unknown;
};

export type AgentBarCache = {
  at: number;
  agents: DiscoveredAgent[];
  disabled: string[];
  herdrEnv: boolean;
  freebuff: boolean | undefined;
  deepaiCode?: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isDiscoveredAgent(value: unknown): value is PublishedAgent {
  return isRecord(value) && typeof value.key === "string";
}

export function parseDiscoveredAgents(value: unknown): PublishedAgent[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.every(isDiscoveredAgent)
    ? (value as PublishedAgent[])
    : value.filter(isDiscoveredAgent);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function parseStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.every(isString) ? (value as string[]) : value.filter(isString);
}

function isPublishedUnofficial(value: unknown): value is PublishedUnofficialAgent {
  return (
    isDiscoveredAgent(value) &&
    (value.installed === undefined || typeof value.installed === "boolean")
  );
}

function parseUnofficialAgents(value: unknown): PublishedUnofficialAgent[] | undefined {
  if (!Array.isArray(value)) return undefined;
  if (value.every(isPublishedUnofficial)) return value as PublishedUnofficialAgent[];
  return value.flatMap((row) =>
    isDiscoveredAgent(row)
      ? [{ ...row, installed: typeof row.installed === "boolean" ? row.installed : undefined }]
      : [],
  );
}

function parseCacheTime(value: unknown): number | undefined {
  let at = NaN;
  if (typeof value === "number") at = value;
  if (typeof value === "string") at = Number(value);
  return Number.isFinite(at) ? at : undefined;
}

export function parseAgentInventory(raw: unknown): AgentInventorySnapshot | null | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  const snapshot = { ...raw } as AgentInventorySnapshot;
  snapshot.at = parseCacheTime(raw.at);
  snapshot.agents = parseDiscoveredAgents(raw.agents);
  snapshot.disabled = parseStringArray(raw.disabled);
  snapshot.herdrEnv = typeof raw.herdrEnv === "boolean" ? raw.herdrEnv : undefined;
  snapshot.freebuff = typeof raw.freebuff === "boolean" ? raw.freebuff : undefined;
  if (typeof raw.deepaiCode !== "boolean") delete snapshot.deepaiCode;
  snapshot.unofficial = parseUnofficialAgents(raw.unofficial);
  return snapshot;
}

function hasAllRows(value: unknown, parsedList: readonly unknown[] | undefined): boolean {
  return Array.isArray(value) && parsedList !== undefined && parsedList.length === value.length;
}

function hasValidFreebuff(raw: Record<string, unknown>): boolean {
  return !("freebuff" in raw) || raw.freebuff === undefined || typeof raw.freebuff === "boolean";
}

function hasValidDeepaiCode(raw: Record<string, unknown>): boolean {
  return raw.deepaiCode === undefined || typeof raw.deepaiCode === "boolean";
}

function isStrictBarCache(raw: Record<string, unknown>, parsed: AgentInventorySnapshot): boolean {
  return (
    typeof raw.at === "number" &&
    Number.isFinite(raw.at) &&
    hasAllRows(raw.agents, parsed.agents) &&
    hasAllRows(raw.disabled, parsed.disabled) &&
    parsed.herdrEnv !== undefined &&
    hasValidFreebuff(raw) &&
    hasValidDeepaiCode(raw)
  );
}

export function parseAgentBarCache(raw: unknown): AgentBarCache | null {
  if (!isRecord(raw)) return null;
  const parsed = parseAgentInventory(raw);
  if (!parsed || !isStrictBarCache(raw, parsed)) return null;
  if (parsed.at === undefined || !parsed.agents || !parsed.disabled) return null;
  return {
    at: parsed.at,
    agents: parsed.agents,
    disabled: parsed.disabled,
    herdrEnv: parsed.herdrEnv ?? false,
    freebuff: parsed.freebuff,
    ...(parsed.deepaiCode === undefined ? {} : { deepaiCode: parsed.deepaiCode }),
  };
}

export const agentInventoryState: SharedState<AgentInventorySnapshot | null> = defineState(
  AGENT_INVENTORY_KEY,
  {
    init: () => null,
    parse: (raw) => parseAgentInventory(raw),
  },
);
