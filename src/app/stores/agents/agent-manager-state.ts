import type { ModelEntry } from "@/settings/definitions/agent-launch-specs";
import { MOD__AGENT_LAUNCH_OPTIONS_ID, MOD__NEW_TAB_MENU_ID } from "@/settings/definitions/mod-ids";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export type AgentKeySelection = { key: string };
export type AgentLaunchOptionsOpen = { id?: string; key?: string };
export type MenuBounds = { left: number; top: number; right: number; bottom: number };
export type RailOrder = { unofficial?: unknown };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseAgentKey(raw: unknown): AgentKeySelection | null | undefined {
  if (raw === null) return null;
  if (isRecord(raw) && typeof raw.key === "string") return raw as AgentKeySelection;
  return undefined;
}

function parseRecordOrNull<T>(raw: unknown): T | null | undefined {
  if (raw === null) return null;
  if (isRecord(raw)) return raw as T;
  return undefined;
}

export const agentSelectedState: SharedState<AgentKeySelection | null> = defineState(
  "agent-manager.selected",
  { init: () => null, parse: parseAgentKey },
);

export const agentOpenState: SharedState<AgentKeySelection | null> = defineState(
  "agent-manager.open-agent",
  { init: () => null, parse: parseAgentKey },
);

export const agentToggleState: SharedState<AgentKeySelection | null> = defineState(
  "agent-manager.toggle-agent",
  { init: () => null, parse: parseAgentKey },
);

export const agentLitellmEnabledState: SharedState<boolean> = defineState(
  "agent-manager.litellm-enabled",
  {
    init: () => false,
    parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
  },
);

export const agentInventoryState: SharedState<Record<string, unknown> | null> = defineState(
  "agent-manager.inventory",
  { init: () => null, parse: (raw) => parseRecordOrNull<Record<string, unknown>>(raw) },
);

export const agentProvidersState: SharedState<unknown> = defineState("agent-manager.providers", {
  init: () => undefined,
  parse: (raw) => raw,
});

export const agentLaunchOptionsState: SharedState<AgentLaunchOptionsOpen | null> = defineState(
  MOD__AGENT_LAUNCH_OPTIONS_ID,
  { init: () => null, parse: (raw) => parseRecordOrNull<AgentLaunchOptionsOpen>(raw) },
);

export type AgentModelSeed = { models: ModelEntry[]; model: string | null; effort: string | null };

function parseAgentModelSeed(raw: unknown): ModelEntry | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || typeof raw.label !== "string") return null;
  if (!Array.isArray(raw.efforts) || raw.efforts.some((effort) => typeof effort !== "string"))
    return null;
  return raw as ModelEntry;
}

export const agentModelSeedsState: SharedState<Record<string, AgentModelSeed>> = defineState(
  "agent-manager.model-seeds",
  {
    init: () => ({}),
    parse: (raw) => {
      if (!isRecord(raw) || Array.isArray(raw)) return undefined;
      const seeds: Record<string, AgentModelSeed> = {};
      for (const [key, value] of Object.entries(raw)) {
        if (!isRecord(value) || !Array.isArray(value.models)) continue;
        const models = value.models.flatMap((model) => {
          const parsed = parseAgentModelSeed(model);
          return parsed ? [parsed] : [];
        });
        if (!models.length) continue;
        seeds[key] = {
          models,
          model: typeof value.model === "string" ? value.model : null,
          effort: typeof value.effort === "string" ? value.effort : null,
        };
      }
      return seeds;
    },
  },
);

export const newTabMenuBoundsState: SharedState<MenuBounds | null> = defineState(
  `${MOD__NEW_TAB_MENU_ID}.bounds`,
  {
    init: () => null,
    parse: (raw) => {
      if (raw === null) return null;
      if (
        isRecord(raw) &&
        typeof raw.left === "number" &&
        typeof raw.top === "number" &&
        typeof raw.right === "number" &&
        typeof raw.bottom === "number"
      ) {
        return raw as MenuBounds;
      }
      return undefined;
    },
  },
);

export const railOrderState: SharedState<RailOrder | null> = defineState("rail.order", {
  init: () => null,
  parse: (raw) => parseRecordOrNull<RailOrder>(raw),
});
