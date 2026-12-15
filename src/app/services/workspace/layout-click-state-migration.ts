import { APP_NAME } from "@/settings/definitions/app";
import { appHome, layout, readTextFile } from "herdr";
import { run } from "@/app/apis/native/herdr/core-routing";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";

const LEGACY_LAYOUT_ID = {
  header: "header-tab-bar",
  "sidebar-top": "left-sidebar-navigation",
  "sidebar-projects": "left-sidebar-projects",
  "center-stack": "main-content",
  terminals: "terminal-page",
  landing: "welcome-page",
  "agent-settings": "agent-settings-page",
  "model-providers": "model-providers-page",
  tasks: "tasks-page",
  "right-sidebar-body": "right-sidebar-content",
  files: "right-sidebar-explorer",
  agents: "right-sidebar-agent-sessions",
  workspaces: "right-sidebar-attached-worktrees",
  "pr-checks-tab": "right-sidebar-pr-checks",
  changes: "right-sidebar-source-control",
  checks: "right-sidebar-checks",
  ports: "right-sidebar-ports",
  "status-indicators": "bottom-status-bar",
  "ports-button": "bottom-ports",
  "bottom-bar": "footer",
} as const;

const LEGACY_CHILD_ID = LEGACY_LAYOUT_ID;
const STATE_PATH = "/layouts/.state/orca.json";

type LayoutCommand = { name: string; args: Record<string, unknown> };
type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as RecordValue)
    : null;
}

function node(root: unknown, id: string): RecordValue | null {
  const value = record(root);
  if (!value) return null;
  if (value.id === id) return value;
  if (!Array.isArray(value.children)) return null;
  for (const child of value.children) {
    const found = node(child, id);
    if (found) return found;
  }
  return null;
}

function sizeArgs(value: unknown): RecordValue | null {
  const size = record(value);
  if (!size) return null;
  if (typeof size.px === "number" && Number.isFinite(size.px)) return { px: size.px };
  if (typeof size.weight === "number" && Number.isFinite(size.weight))
    return { weight: size.weight };
  return null;
}

export function layoutClickStateMigrationCommands(
  state: unknown,
  currentLayout: unknown,
): LayoutCommand[] {
  const nodes = record(record(state)?.nodes);
  if (!nodes) return [];
  const commands: LayoutCommand[] = [];
  for (const [oldId, newId] of Object.entries(LEGACY_LAYOUT_ID)) {
    const oldState = record(nodes[oldId]);
    const target = node(currentLayout, newId);
    if (!oldState || !target) continue;
    commands.push(...commandsForNode(oldState, record(nodes[newId]), target, newId));
  }
  return commands;
}

function commandsForNode(
  oldState: RecordValue,
  newState: RecordValue | null,
  target: RecordValue,
  id: string,
): LayoutCommand[] {
  return [
    sizeCommand(oldState, newState, id),
    hiddenCommand(oldState, newState, id),
    activeCommand(oldState, newState, target, id),
  ].filter((command): command is LayoutCommand => command !== null);
}

function sizeCommand(
  oldState: RecordValue,
  newState: RecordValue | null,
  id: string,
): LayoutCommand | null {
  if (Object.hasOwn(newState ?? {}, "size")) return null;
  const size = sizeArgs(oldState.size);
  return size ? { name: HERDR__COMMAND_ID.layoutResize, args: { id, ...size } } : null;
}

function hiddenCommand(
  oldState: RecordValue,
  newState: RecordValue | null,
  id: string,
): LayoutCommand | null {
  if (Object.hasOwn(newState ?? {}, "hidden") || typeof oldState.hidden !== "boolean") return null;
  return {
    name: oldState.hidden ? HERDR__COMMAND_ID.layoutHide : HERDR__COMMAND_ID.layoutShow,
    args: { id },
  };
}

function activeCommand(
  oldState: RecordValue,
  newState: RecordValue | null,
  target: RecordValue,
  id: string,
): LayoutCommand | null {
  if (Object.hasOwn(newState ?? {}, "active") || typeof oldState.active !== "string") return null;
  const child = LEGACY_CHILD_ID[oldState.active as keyof typeof LEGACY_CHILD_ID] ?? oldState.active;
  const children = Array.isArray(target.children) ? target.children : [];
  return children.some((item) => record(item)?.id === child)
    ? { name: HERDR__COMMAND_ID.layoutSelect, args: { stack: id, child } }
    : null;
}

export async function migrateLayoutClickState(): Promise<void> {
  let text: string | null;
  try {
    text = await readTextFile(`${appHome()}${STATE_PATH}`);
  } catch (error) {
    console.error(`Could not read saved ${APP_NAME} layout click state for ID migration`, error);
    return;
  }
  if (!text) return;
  let state: unknown;
  try {
    state = JSON.parse(text);
  } catch (error) {
    console.error(`Could not parse saved ${APP_NAME} layout click state for ID migration`, error);
    return;
  }
  for (const command of layoutClickStateMigrationCommands(state, layout()))
    run(command.name, command.args);
}
