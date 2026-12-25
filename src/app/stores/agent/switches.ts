import { DEEPAI_CODE__APP_ID } from "@/settings/definitions/deepai-code";
import { knownAgents } from "herdr";
import { AGENT_DEFINITIONS, AGENT_KEYS } from "@/settings/definitions/agent-catalog";
import { USAGE__PROVIDER_AGENT_KEYS } from "@/settings/system-settings/usage-policy";
import { MANAGER_PATH, readSettingsText } from "@/app/storage/disk/agent-settings";
import {
  agentInventoryState,
  parseAgentInventory,
  type AgentInventorySnapshot,
} from "@/app/stores/agent/inventory-state";
import { parseManagerConfig } from "@/app/stores/agent/state";

let polledDisabledAgents = new Set<string>();

export type AgentSwitchState = { disabled: Set<string>; installed: Set<string> | null };

export function isAgentEnabled(agentKey: string): boolean {
  const disabled = agentInventoryState.get()?.disabled;
  return disabled ? !disabled.includes(agentKey) : !polledDisabledAgents.has(agentKey);
}

export function setAgentSwitches(disabled: ReadonlySet<string>): boolean {
  const changed =
    disabled.size !== polledDisabledAgents.size ||
    [...disabled].some((key) => !polledDisabledAgents.has(key));
  if (!changed) return false;
  polledDisabledAgents = new Set(disabled);
  return true;
}

function publishedInventory(): AgentInventorySnapshot | null {
  return parseAgentInventory(agentInventoryState.get()) ?? null;
}

function installedKeys(inventory: AgentInventorySnapshot): Set<string> {
  return new Set(
    (inventory.agents ?? []).filter((agent) => agent.installed === true).map((agent) => agent.key),
  );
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
  const inventory = publishedInventory();
  const text = readPersisted || !inventory ? await readSettingsText(MANAGER_PATH, null) : null;
  const parsed = parseManagerConfig(text);
  const disabled = new Set(inventory?.disabled ?? ("disabled" in parsed ? parsed.disabled : []));
  const installed = inventory?.agents ? installedKeys(inventory) : await detectInstalledAgents();
  return { disabled, installed };
}

export function sharedEnabledAgents(): Set<string> | null {
  const inventory = publishedInventory();
  if (!inventory?.agents) return null;
  const disabled = new Set(inventory.disabled ?? []);
  const enabled = enabledAgents({ disabled, installed: installedKeys(inventory) });
  if (!disabled.has(DEEPAI_CODE__APP_ID)) enabled.add(DEEPAI_CODE__APP_ID);
  return enabled;
}

export function enabledAgents(state: AgentSwitchState): Set<string> {
  return state.installed === null
    ? new Set(AGENT_KEYS.filter((key) => !state.disabled.has(key)))
    : new Set([...state.installed].filter((key) => !state.disabled.has(key)));
}

export function providerEnabled(provider: string, enabled: ReadonlySet<string> | null): boolean {
  return !enabled || (USAGE__PROVIDER_AGENT_KEYS[provider] ?? []).some((key) => enabled.has(key));
}
