import type { GitKind } from "../source-control/checkout-kind.js";
import type {
  MenuProps,
  MenuTarget,
  Row,
  RowArgs,
} from "../../components/context-menu/native-context-menu.js";
import { COMMAND, LABEL, MENU } from "../../config/ui-settings/context-menu.js";

export function worktreeFacts(
  tg: MenuTarget,
  git: GitKind | null,
): { linked: boolean; repo: boolean } {
  const known = typeof tg.linked === "boolean";
  return { linked: known ? Boolean(tg.linked) : git === "linked", repo: known || git !== null };
}

export function worktreeRows(args: RowArgs, repo: boolean, linked: boolean): Row[] {
  return [
    ...(repo
      ? ([
          ["New worktree", COMMAND.worktree, { ...args, action: "new" }],
          ["Open worktree", COMMAND.worktree, { ...args, action: "open" }],
          ["Checkout branch", COMMAND.worktree, { ...args, action: "switch" }],
        ] satisfies Row[])
      : []),
    ...(linked
      ? ([["Remove worktree", COMMAND.worktree, { ...args, action: "remove" }]] satisfies Row[])
      : []),
  ];
}

export function moveTabRows(tg: MenuTarget): Row[] {
  return (["right", "left", "down", "up"] as const).map((direction): Row => [
    `Move Tab to Split ${direction[0].toUpperCase()}${direction.slice(1)}`,
    COMMAND.moveTabSplit,
    { id: tg.id, direction },
  ]);
}

const SPLIT_COMMANDS: readonly string[] = [
  COMMAND.paneSplit,
  COMMAND.splitLeft,
  COMMAND.splitUp,
  COMMAND.unsplitToTab,
];
function isSplitRow(x: Row | undefined): boolean {
  return Boolean(x && SPLIT_COMMANDS.includes(x[1]));
}
const TITLE_BLOCK_COMMANDS: readonly string[] = [
  COMMAND.tabRename,
  COMMAND.terminalRightClick,
  COMMAND.terminalPark,
  COMMAND.copyTerminal,
  COMMAND.copyPaneId,
];
function isTitleRow(x: Row | undefined): boolean {
  return Boolean(x && (x[0] === LABEL.setTitle || TITLE_BLOCK_COMMANDS.includes(x[1])));
}

export function paneBreak(it: Row, prev: Row): boolean {
  if (isSplitRow(it) && !isSplitRow(prev)) return true;
  if (it[1] === COMMAND.paneSwap && prev[1] !== COMMAND.paneSwap) return true;
  if (it[1] === COMMAND.paneZoom && prev[1] !== COMMAND.paneZoom) return true;
  if (isTitleRow(it) && !isTitleRow(prev)) return true;
  return it[1] === COMMAND.clearScreen;
}

const TAB_BREAK_COMMANDS: readonly string[] = [
  COMMAND.tabSettle,
  COMMAND.tabUnsettle,
  COMMAND.closeSplitPanes,
];
export function tabBreak(it: Row): boolean {
  return TAB_BREAK_COMMANDS.includes(it[1]) || it[0] === LABEL.changeTitle;
}

const SPACE_BREAK_COMMANDS: readonly string[] = [
  COMMAND.terminalOpen,
  COMMAND.toggleUnread,
  COMMAND.forgetProject,
];
export function spaceBreak(it: Row, prev: Row): boolean {
  if (it[1] === COMMAND.worktree) return prev[1] !== COMMAND.worktree;
  return SPACE_BREAK_COMMANDS.includes(it[1]);
}

const GROUP_BREAK_COMMANDS: readonly string[] = [
  COMMAND.copyPath,
  COMMAND.spaceRename,
  COMMAND.forgetProject,
];
export function groupBreak(it: Row): boolean {
  return GROUP_BREAK_COMMANDS.includes(it[1]);
}

export function globalBreak(it: Row, prev: Row): boolean {
  return it[1] === COMMAND.appHelp || (it[1] === COMMAND.appTheme && prev[1] !== COMMAND.appTheme);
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

  if (it[1] === COMMAND.deleteAllTabs) return true;
  if (it[1].endsWith(".close") || it[1] === COMMAND.closeGroup)
    return prev[1] !== COMMAND.deleteAllTabs;
  const menu = p?.tab || MENU.global;
  return Object.hasOwn(BREAK_BY_MENU, menu) ? BREAK_BY_MENU[menu](it, prev) : false;
}
