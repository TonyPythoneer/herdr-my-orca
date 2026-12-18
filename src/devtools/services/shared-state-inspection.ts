import { shared } from "herdr";
import { SHARED_STATES, sharedStateByKey } from "@/app/stores/shared-state";
import { previewDeep, type ValuePreview } from "@/devtools/models/value-preview";

export type StateInspection = {
  key: string;
  value: ValuePreview;
  parsed: boolean;
  full?: string;
  group?: string;
  source?: string;
  registered?: boolean;
  summary?: string;
}[];

export type KnownSharedKey = { key: string; group: string; source: string };

export const KNOWN_SHARED_KEYS: readonly KnownSharedKey[] = [
  { key: "projects.catalog.v1", group: "Workspace", source: "stores/workspace/project-catalog" },
  { key: "workspace.options.v1", group: "Workspace", source: "stores/workspace/persistence" },
  { key: "wt-follow.moved", group: "Workspace", source: "apis/system/git/wt-follow" },
  {
    key: "orca-header.action",
    group: "Workspace",
    source: "services/tabs/tab-context-menu-actions",
  },
  {
    key: "orca-sidebar-projects.forget",
    group: "Workspace",
    source: "settings/ui-settings/context-menu",
  },
  {
    key: "orca.confirmClosePinnedTab",
    group: "Workspace",
    source: "settings/ui-settings/context-menu",
  },
  {
    key: "orca.skipCloseTerminalWithRunningProcessConfirm",
    group: "Workspace",
    source: "settings/ui-settings/context-menu",
  },
  { key: "herdr.right-click", group: "Workspace", source: "settings/ui-settings/context-menu" },
  {
    key: "orca-context-menu.submenu",
    group: "Workspace",
    source: "settings/ui-settings/context-menu",
  },
  {
    key: "orca-floating-workspace.hidden",
    group: "Workspace",
    source: "stores/workspace/floating-workspace-state",
  },
  {
    key: "orca-floating-workspace.open",
    group: "Workspace",
    source: "stores/workspace/floating-workspace-state",
  },
  {
    key: "orca-floating-workspace.attention",
    group: "Workspace",
    source: "stores/workspace/floating-workspace-state",
  },
  {
    key: "orca-new-tab-menu.agent-bar.v1",
    group: "Agents",
    source: "stores/agent/agent-bar-cache",
  },
  { key: "orca-status-ports.scan", group: "Ports", source: "services/workspace/ports" },
  { key: "orca-status-ports.overlay", group: "Ports", source: "services/workspace/ports" },
  { key: "tasks.text", group: "Tasks", source: "services/tasks/tasks" },
  { key: "tasks.config", group: "Tasks", source: "services/tasks/tasks" },
  { key: "tasks.error", group: "Tasks", source: "services/tasks/tasks" },
  { key: "tasks.resets", group: "Tasks", source: "services/tasks/tasks" },
  { key: "tasks.state", group: "Tasks", source: "services/tasks/tasks" },
  { key: "tasks.request", group: "Tasks", source: "services/tasks/tasks" },
];

const GROUP_PREFIXES: readonly (readonly [string, string])[] = [
  ["orca-bottom-status-bar", "Usage"],
  ["orca-usage-stats", "Usage"],
  ["orca-bottom-navigation", "Usage"],
  ["orca-bottom-keep-awake", "Usage"],
  ["agent-manager", "Agents"],
  ["rail", "Agents"],
  ["orca-new-tab-menu", "Agents"],
  ["tasks", "Tasks"],
  ["orca-files", "Files"],
  ["orca-status-ports", "Ports"],
  ["pr", "Review"],
];

export function stateGroupForKey(key: string): string {
  const known = KNOWN_SHARED_KEYS.find((entry) => entry.key === key);
  if (known) return known.group;
  const prefix = GROUP_PREFIXES.find(([candidate]) => key.startsWith(candidate));
  return prefix ? prefix[1] : "Workspace";
}

function stateSourceForKey(key: string, registered: boolean): string {
  const known = KNOWN_SHARED_KEYS.find((entry) => entry.key === key);
  if (known) return known.source;
  return registered ? "defineState registry" : "shared key catalog";
}

export const STATE_VALUE_LIMIT = 4000;
export const STATE_VALUE_LINES = 20;

function embeddedJson(value: unknown): unknown {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    return undefined;
  }
}

function prettyText(value: unknown): string {
  const display = embeddedJson(value) ?? value;
  let text: string | undefined;
  try {
    text = JSON.stringify(display, null, 2);
  } catch {
    text = undefined;
  }
  return text ?? previewDeep(display);
}

function truncateStateValue(text: string): string {
  const lines = text.split("\n");
  const capped =
    lines.length > STATE_VALUE_LINES
      ? `${lines.slice(0, STATE_VALUE_LINES).join("\n")}\n… ${lines.length - STATE_VALUE_LINES} more lines`
      : text;
  return capped.length > STATE_VALUE_LIMIT ? `${capped.slice(0, STATE_VALUE_LIMIT)}\n…` : capped;
}

export function prettyStateValue(value: unknown): string {
  return truncateStateValue(prettyText(value));
}

function stateSummaryText(raw: unknown, parsed: boolean): string {
  if (!parsed) return "invalid";
  const display = embeddedJson(raw) ?? raw;
  if (display === undefined) return "not set";
  if (Array.isArray(display)) return `Array (${display.length} items)`;
  if (typeof display === "object" && display !== null)
    return `Object (${Object.keys(display).length} keys)`;
  if (typeof display === "string") return JSON.stringify(display);
  return String(display);
}

const entryCache = new Map<
  string,
  { raw: unknown; parsed: boolean; entry: StateInspection[number] }
>();

function inspectionEntry(
  key: string,
  raw: unknown,
  parsed: boolean,
  registered: boolean,
): StateInspection[number] {
  const cached = entryCache.get(key);
  if (cached && cached.raw === raw && cached.parsed === parsed) return cached.entry;
  const text = prettyText(raw);
  const preview = truncateStateValue(text);
  const entry: StateInspection[number] = {
    key,
    value: Object.freeze({ value: preview }),
    parsed,
    ...(preview === text ? {} : { full: text }),
    group: stateGroupForKey(key),
    source: stateSourceForKey(key, registered),
    registered,
    summary: stateSummaryText(raw, parsed),
  };
  entryCache.set(key, { raw, parsed, entry });
  return entry;
}

function failedInspectionEntry(
  key: string,
  registered: boolean,
  error: unknown,
): StateInspection[number] {
  return {
    key,
    value: Object.freeze({ value: error instanceof Error ? error.message : String(error) }),
    parsed: false,
    group: stateGroupForKey(key),
    source: stateSourceForKey(key, registered),
    registered,
    summary: "error",
  };
}

export function inspectSharedStates(): StateInspection {
  const registered = SHARED_STATES.map((state) => {
    try {
      const raw = shared(state.key);
      const parsed = state.accepts(raw);
      return inspectionEntry(state.key, parsed ? state.get() : raw, parsed, true);
    } catch (error) {
      return failedInspectionEntry(state.key, true, error);
    }
  });
  const seen = new Set(registered.map((entry) => entry.key));
  const catalog = KNOWN_SHARED_KEYS.filter((entry) => !seen.has(entry.key)).map((entry) => {
    try {
      return inspectionEntry(entry.key, shared(entry.key), true, false);
    } catch (error) {
      return failedInspectionEntry(entry.key, false, error);
    }
  });
  return [...registered, ...catalog];
}

export function setSharedStateFromJson(
  key: string,
  json: string,
  write: (key: string, value: unknown) => void,
): string | undefined {
  const state = sharedStateByKey(key);
  const known = KNOWN_SHARED_KEYS.some((entry) => entry.key === key);
  if ((!state || !SHARED_STATES.includes(state)) && !known)
    return `Unknown shared state key: ${key}`;
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return `Not valid JSON for ${key}: ${json}`;
  }
  if (state && SHARED_STATES.includes(state) && !state.accepts(value))
    return `Value rejected by the parser of ${key}: ${json}`;
  write(key, value);
  return undefined;
}
