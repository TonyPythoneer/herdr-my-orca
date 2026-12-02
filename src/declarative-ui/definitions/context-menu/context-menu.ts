import type {
  MenuProps,
  MenuTarget,
  Row,
  RowArgs,
} from "../../../services/tabs/context-menu-types.js";
import {
  CONTEXT_MENU__COMMAND_ID,
  CONTEXT_MENU__ACTION_LABEL,
  CONTEXT_MENU__TARGET_KIND,
} from "../../../config/ui-settings/context-menu.js";

export function worktreeRows(args: RowArgs, repo: boolean, linked: boolean): Row[] {
  return [
    ...(repo
      ? ([
          ["New worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "new" }],
          ["Open worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "open" }],
          ["Checkout branch", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "switch" }],
        ] satisfies Row[])
      : []),
    ...(linked
      ? ([
          ["Remove worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "remove" }],
        ] satisfies Row[])
      : []),
  ];
}

export function moveTabRows(tg: MenuTarget): Row[] {
  return (["right", "left", "down", "up"] as const).map((direction): Row => [
    `Move Tab to Split ${direction[0].toUpperCase()}${direction.slice(1)}`,
    CONTEXT_MENU__COMMAND_ID.moveTabSplit,
    { id: tg.id, direction },
  ]);
}

export function itemIdentity(
  command: string,
  args?: RowArgs,
  target?: MenuProps["target"],
): string {
  return encodeURIComponent(
    JSON.stringify([
      command,
      argsTargetId(args) || menuTargetId(target),
      args?.machine ?? target?.machine ?? "",
      itemVariant(command, args),
    ]),
  );
}

function argsTargetId(args?: RowArgs): string {
  return (
    [args?.id, args?.pane, args?.terminal, args?.space, args?.repo].find((value) =>
      Boolean(value),
    ) ?? ""
  );
}

function menuTargetId(target?: MenuProps["target"]): string {
  return (
    [target?.id, target?.pane, target?.terminal, target?.space, target?.repo].find((value) =>
      Boolean(value),
    ) ?? ""
  );
}

const ITEM_VARIANTS = new Map<string, (args?: RowArgs) => string | undefined>([
  [CONTEXT_MENU__COMMAND_ID.worktree, (args) => args?.action],
  [CONTEXT_MENU__COMMAND_ID.paneSplit, (args) => args?.direction],
  [CONTEXT_MENU__COMMAND_ID.moveTabSplit, (args) => args?.direction],
  [CONTEXT_MENU__COMMAND_ID.paneSwap, (args) => args?.direction],
  [CONTEXT_MENU__COMMAND_ID.terminalRightClick, (args) => args?.to],
  [CONTEXT_MENU__COMMAND_ID.appTheme, (args) => args?.name ?? undefined],
  [CONTEXT_MENU__COMMAND_ID.tabRename, (args) => (args?.name === "" ? "clear" : undefined)],
]);

function itemVariant(command: string, args?: RowArgs): string | undefined {
  return ITEM_VARIANTS.get(command)?.(args);
}

const SPLIT_COMMANDS: readonly string[] = [
  CONTEXT_MENU__COMMAND_ID.paneSplit,
  CONTEXT_MENU__COMMAND_ID.splitLeft,
  CONTEXT_MENU__COMMAND_ID.splitUp,
  CONTEXT_MENU__COMMAND_ID.unsplitToTab,
];
function isSplitRow(x: Row | undefined): boolean {
  return Boolean(x && SPLIT_COMMANDS.includes(x[1]));
}
const TITLE_BLOCK_COMMANDS: readonly string[] = [
  CONTEXT_MENU__COMMAND_ID.tabRename,
  CONTEXT_MENU__COMMAND_ID.terminalRightClick,
  CONTEXT_MENU__COMMAND_ID.terminalPark,
  CONTEXT_MENU__COMMAND_ID.copyTerminal,
  CONTEXT_MENU__COMMAND_ID.copyPaneId,
];
function isTitleRow(x: Row | undefined): boolean {
  return Boolean(
    x && (x[0] === CONTEXT_MENU__ACTION_LABEL.setTitle || TITLE_BLOCK_COMMANDS.includes(x[1])),
  );
}

export function paneBreak(it: Row, prev: Row): boolean {
  if (isSplitRow(it) && !isSplitRow(prev)) return true;
  if (it[1] === CONTEXT_MENU__COMMAND_ID.paneSwap && prev[1] !== CONTEXT_MENU__COMMAND_ID.paneSwap)
    return true;
  if (it[1] === CONTEXT_MENU__COMMAND_ID.paneZoom && prev[1] !== CONTEXT_MENU__COMMAND_ID.paneZoom)
    return true;
  if (isTitleRow(it) && !isTitleRow(prev)) return true;
  return it[1] === CONTEXT_MENU__COMMAND_ID.clearScreen;
}

const TAB_BREAK_COMMANDS: readonly string[] = [
  CONTEXT_MENU__COMMAND_ID.tabSettle,
  CONTEXT_MENU__COMMAND_ID.tabUnsettle,
  CONTEXT_MENU__COMMAND_ID.closeSplitPanes,
];
export function tabBreak(it: Row): boolean {
  return TAB_BREAK_COMMANDS.includes(it[1]) || it[0] === CONTEXT_MENU__ACTION_LABEL.changeTitle;
}

const SPACE_BREAK_COMMANDS: readonly string[] = [
  CONTEXT_MENU__COMMAND_ID.terminalOpen,
  CONTEXT_MENU__COMMAND_ID.toggleUnread,
  CONTEXT_MENU__COMMAND_ID.forgetProject,
];
export function spaceBreak(it: Row, prev: Row): boolean {
  if (it[1] === CONTEXT_MENU__COMMAND_ID.worktree)
    return prev[1] !== CONTEXT_MENU__COMMAND_ID.worktree;
  return SPACE_BREAK_COMMANDS.includes(it[1]);
}

const GROUP_BREAK_COMMANDS: readonly string[] = [
  CONTEXT_MENU__COMMAND_ID.copyPath,
  CONTEXT_MENU__COMMAND_ID.spaceRename,
  CONTEXT_MENU__COMMAND_ID.forgetProject,
];
export function groupBreak(it: Row): boolean {
  return GROUP_BREAK_COMMANDS.includes(it[1]);
}

export function globalBreak(it: Row, prev: Row): boolean {
  return (
    it[1] === CONTEXT_MENU__COMMAND_ID.appHelp ||
    (it[1] === CONTEXT_MENU__COMMAND_ID.appTheme && prev[1] !== CONTEXT_MENU__COMMAND_ID.appTheme)
  );
}

export const BREAK_BY_MENU: Record<string, (it: Row, prev: Row) => boolean> = {
  pane: paneBreak,
  tab: tabBreak,
  space: spaceBreak,
  group: groupBreak,
  global: globalBreak,
};

export function section(p: MenuProps | undefined, list: Row[], i: number): boolean {
  const it = list[i],
    prev = list[i - 1];
  if (!prev) return false;

  if (it[1] === CONTEXT_MENU__COMMAND_ID.deleteAllTabs) return true;
  if (it[1].endsWith(".close") || it[1] === CONTEXT_MENU__COMMAND_ID.closeGroup)
    return prev[1] !== CONTEXT_MENU__COMMAND_ID.deleteAllTabs;
  const menu = p?.tab || CONTEXT_MENU__TARGET_KIND.global;
  return Object.hasOwn(BREAK_BY_MENU, menu) ? BREAK_BY_MENU[menu](it, prev) : false;
}
