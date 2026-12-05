import { home, setShared, spaces, type SpaceInfo } from "herdr";
import { run } from "../../../apis/native/herdr/core-routing.js";
import {
  CONTEXT_MENU__COMMAND_ID,
  CONTEXT_MENU__EXTERNAL_KEY,
  CONTEXT_MENU__TARGET_KIND,
} from "../../../config/ui-settings/context-menu.js";
import {
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__TERMINAL_PAGE_ID,
} from "../../../config/definitions/layout-ids.js";
import { MOD__SIDEBAR_PROJECTS_ID } from "../../../config/definitions/mod-ids.js";
import { setDiscoveredVisibility } from "../../../stores/workspace/discovered-visibility.js";
import type { MenuProps, RowArgs } from "../../../services/tabs/context-menu-types.js";

const LAYOUT_CHILD = { stack: LAYOUT__MAIN_CONTENT_ID, child: LAYOUT__TERMINAL_PAGE_ID };
const storedCache = new Map<string, { raw: string | null; value: unknown }>();

export function stored(key: string, defaultValue: unknown): unknown {
  try {
    const raw = globalThis.localStorage.getItem(key);
    const cached = storedCache.get(key);
    if (cached && cached.raw === raw) return cached.value;
    const parsed: unknown = JSON.parse(raw ?? "null");
    const value = parsed && typeof parsed === "object" ? parsed : defaultValue;
    storedCache.set(key, { raw, value });
    return value;
  } catch {
    return defaultValue;
  }
}

export function workspaceArgs(
  space: string | null | undefined,
  folder: string | null | undefined,
  machine: string | null | undefined,
): RowArgs {
  return {
    ...(space ? { space } : {}),
    ...(folder ? { folder } : {}),
    ...(machine ? { machine } : {}),
  };
}

export function workspaceFolder(space: { folder?: string } | null | undefined): string | null {
  return space?.folder ?? null;
}

export function workspaceIsOpen(id: string | undefined): boolean {
  return spaces().some((space) => space.id === id);
}

export function groupMenuFacts(target: NonNullable<MenuProps["target"]>): {
  open: boolean;
  openSpace: SpaceInfo | undefined;
  folder: string | null;
  groupIds: string[];
  worktreeArgs: RowArgs;
} {
  const all = spaces();
  const open = all.some((space) => space.id === target.id);
  const inGroup = (space: SpaceInfo) =>
    space.id === target.id ||
    Boolean(
      target.path && (space.folder === target.path || space.folder?.startsWith(target.path + "/")),
    );
  const groupSpaces = all.filter(inGroup);
  const groupIds = (
    target.spaces?.length ? target.spaces : groupSpaces.map((space) => space.id)
  ).filter((id) => all.some((space) => space.id === id));
  const openSpace = groupSpaces[0];
  const folder = target.path ?? (openSpace ? workspaceFolder(openSpace) : null);
  return {
    open,
    openSpace,
    folder,
    groupIds,
    worktreeArgs: workspaceArgs(open ? target.id : openSpace?.id, folder, target.machine),
  };
}

export function copyPath(args: RowArgs | undefined, props: MenuProps | undefined): string {
  const target = props?.target ?? {};
  const space = spaces().find((item) => item.id === (target.id ?? ""));
  const folder = space?.folder ?? "";
  return (
    args?.path || target.path || target.folder || target.top || folder || (space ? home() : "")
  );
}

function namedSpaceNames(
  space: SpaceInfo | undefined,
  target: NonNullable<MenuProps["target"]>,
): string[] {
  if (!space?.named && !target.named) return [];
  return [space?.name ?? "", target.name ?? ""];
}

export function copyName(args: RowArgs | undefined, props: MenuProps | undefined): string {
  const target = props?.target ?? {};
  const space = spaces().find((item) => item.id === (target.id ?? ""));
  const folder = String(args?.folder ?? target.folder ?? target.path ?? space?.folder ?? "");
  return (
    [
      ...namedSpaceNames(space, target),
      args?.name,
      target.branch,
      folder.replace(/\/+$/, "").split("/").pop(),
      space?.name,
    ].find((value): value is string => Boolean(value)) ?? ""
  );
}

export function openTerminalInSpace(
  args: RowArgs | undefined,
  props: MenuProps | undefined,
  command: string,
): void {
  if (props?.tab !== CONTEXT_MENU__TARGET_KIND.space) {
    run(command, args);
    return;
  }
  const target = props.target ?? {};
  if (spaces().some((space) => space.id === target.id)) {
    run(CONTEXT_MENU__COMMAND_ID.spaceSelect, { id: target.id });
    run(CONTEXT_MENU__COMMAND_ID.terminalOpen, args);
  } else {
    const folder = args?.folder || target.folder || target.top || target.path;
    run(CONTEXT_MENU__COMMAND_ID.spaceNew, workspaceArgs(null, folder, target.machine));
  }
  run(CONTEXT_MENU__COMMAND_ID.layoutSelect, { ...LAYOUT_CHILD });
}

export function forgetProject(repo: string | undefined): void {
  if (!repo) return;
  setShared(CONTEXT_MENU__EXTERNAL_KEY.projectsForget, { repo, at: Date.now() });
  run(CONTEXT_MENU__COMMAND_ID.projectsForgetProject);
}

export function changeDiscoveredWorktrees(
  repo: string | undefined,
  action: string | undefined,
): void {
  if (!repo || (action !== "show" && action !== "hide")) return;
  setDiscoveredVisibility(repo, action === "show" ? "shown" : "dismissed");
  run(`${MOD__SIDEBAR_PROJECTS_ID}.options-changed`);
}

export function toggleUnread(id: string | undefined): void {
  try {
    const list = stored(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, []);
    const unread = new Set(Array.isArray(list) ? list : []);
    if (!unread.delete(id)) unread.add(id);
    const updated = [...unread];
    globalThis.localStorage.setItem(
      CONTEXT_MENU__EXTERNAL_KEY.unreadStorage,
      JSON.stringify(updated),
    );
    setShared(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, updated);
  } catch {}
}

export function closeGroup(ids: readonly string[] | undefined): void {
  for (const id of ids ?? []) run(CONTEXT_MENU__COMMAND_ID.spaceClose, { id, confirmed: true });
}
