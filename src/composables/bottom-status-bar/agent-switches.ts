import { knownAgents, shared } from "herdr";
import { AGENT_DEFINITIONS, AGENT_KEYS } from "../../config/definitions/agent-catalog.js";
import { USAGE__PROVIDER_AGENT_KEYS } from "../../config/system-settings/usage-policy.js";
import { MANAGER_PATH, readSettingsText } from "../../services/agent-settings/persistence.js";
import { parseManagerConfig } from "../../services/agent-settings/state.js";

const AGENT_INVENTORY_KEY = "agent-manager.inventory";
type AgentSwitchListener = (enabled: ReadonlySet<string>) => void;
let disabledAgents = new Set<string>();
const agentSwitchListeners = new Set<AgentSwitchListener>();

export type AgentSwitchState = { disabled: Set<string>; installed: Set<string> | null };

export function isAgentEnabled(agentKey: string): boolean {
  return !disabledAgents.has(agentKey);
}

export function subscribeAgentSwitches(listener: AgentSwitchListener): () => void {
  agentSwitchListeners.add(listener);
  listener(new Set(AGENT_KEYS.filter(isAgentEnabled)));
  return () => agentSwitchListeners.delete(listener);
}

export function setAgentSwitches(disabled: ReadonlySet<string>): boolean {
  const changed =
    disabled.size !== disabledAgents.size || [...disabled].some((key) => !disabledAgents.has(key));
  if (!changed) return false;
  disabledAgents = new Set(disabled);
  const enabled = new Set(AGENT_KEYS.filter(isAgentEnabled));
  for (const listener of agentSwitchListeners) listener(enabled);
  return true;
}

function inventoryState(value: unknown): { disabled?: string[]; installed?: string[] } | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as { disabled?: unknown; agents?: unknown };
  const disabled = Array.isArray(record.disabled)
    ? record.disabled.filter((item): item is string => typeof item === "string")
    : undefined;
  if (!Array.isArray(record.agents)) return { disabled };
  const installed = record.agents.flatMap((agent) => {
    if (typeof agent !== "object" || agent === null) return [];
    const row = agent as { key?: unknown; installed?: unknown };
    return typeof row.key === "string" && row.installed === true ? [row.key] : [];
  });
  return { disabled, installed };
}

async function detectInstalledAgents(): Promise<Set<string> | null> {
  try {
    const detected = await knownAgents();
    if (!Array.isArray(detected)) return null;
    const installed = new Set<string>();
    for (const agent of detected) {
      if (!agent.installed) continue;
      const key = AGENT_KEYS.find(
        (candidate) => AGENT_DEFINITIONS[candidate].defaultRun[0] === agent.run[0],
      );
      if (key) installed.add(key);
    }
    return installed;
  } catch {
    return null;
  }
}

export async function readAgentSwitchState(readPersisted = false): Promise<AgentSwitchState> {
  const inventory = inventoryState(shared(AGENT_INVENTORY_KEY));
  const text = readPersisted || !inventory ? await readSettingsText(MANAGER_PATH, null) : null;
  const parsed = parseManagerConfig(text);
  const disabled = new Set(inventory?.disabled ?? ("disabled" in parsed ? parsed.disabled : []));
  const installed = inventory?.installed
    ? new Set(inventory.installed)
    : await detectInstalledAgents();
  return { disabled, installed };
}

export function sharedEnabledAgents(): Set<string> | null {
  const inventory = inventoryState(shared(AGENT_INVENTORY_KEY));
  if (!inventory?.installed) return null;
  return enabledAgents({
    disabled: new Set(inventory.disabled ?? []),
    installed: new Set(inventory.installed),
  });
}

export function enabledAgents(state: AgentSwitchState): Set<string> {
  return state.installed === null
    ? new Set(AGENT_KEYS.filter((key) => !state.disabled.has(key)))
    : new Set([...state.installed].filter((key) => !state.disabled.has(key)));
}

export function providerEnabled(provider: string, enabled: ReadonlySet<string> | null): boolean {
  return !enabled || (USAGE__PROVIDER_AGENT_KEYS[provider] ?? []).some((key) => enabled.has(key));
}
