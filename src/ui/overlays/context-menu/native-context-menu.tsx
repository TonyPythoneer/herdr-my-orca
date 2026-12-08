import { shortcutMatchesAction } from "@/config/definitions/core-mod-command";
import { coreModRef } from "@/config/definitions/core-mod-roles";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__CONTEXT_MENU,
  PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
  PRODUCT_ASSET__PIN_SVG,
} from "@/config/definitions/product-assets";
import { CONTEXT_MENU__SHARED_ASSET_PATHS } from "@/config/definitions/context-menu-assets";
import {
  MOD__HANDOFF_ID,
  MOD__HEADER_ID,
  MOD__SPLIT_MENU_ID,
  MOD__WORKTREE_ID,
  MOD__CONTEXT_MENU_ID,
} from "@/config/definitions/mod-ids";
import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "@/config/system-settings/keyboard";
import {
  CONTEXT_MENU__COMMAND_ID_PREFIX,
  CONTEXT_MENU__ROOT_ID,
  CONTEXT_MENU__LABEL_HOVER_CARD_ID_PREFIX,
} from "@/config/definitions/ui-ids/context-menu-ids";
import {
  type AsyncContext,
  type ClickEvent,
  type Color,
  type Context,
  type FocusHandle,
  type KeyEvent,
  type MouseMoveEvent,
  type NativeElement,
} from "gpui-kit";
import {
  props,
  closeOverlay,
  setShared,
  shared,
  theme,
  keys,
  spaces,
  panes,
  type PaneInfo,
  type TabInfo,
} from "herdr";
import { run, openOverlay } from "@/apis/native/herdr/core-routing";
import { copyText } from "@/apis/system/clipboard";
import { classifyCheckout, type GitKind } from "@/models/source-control/checkout-kind";
import { closeSideTabs, type CloseSide } from "@/services/tabs/close-sides";
import type { MenuProps, Row, RowArgs } from "@/services/tabs/context-menu-types";
import { itemIdentity, section } from "@/ui/overlays/context-menu/context-menu";
import {
  closeOthersTabIds,
  closeTab as closeTabService,
  deleteTabsConfirmation,
  leadPane,
  moveTabToSplit,
  owningSpace,
  panesOfTab,
  tabsOf,
  unpinnedTabs,
  unsplitToTab,
} from "@/services/tabs/tab-context-menu-actions";
import { hoverCardPopup } from "@/ui/overlays/agent-launch-options/hover-card-popup";
import { items } from "@/ui/overlays/context-menu/context-menu-items";

import { themeColor } from "@/ui/runtime/theme-color";
import {
  CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX,
  CONTEXT_MENU__FORK_DIALOG_SIZE_PX,
  CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX,
  CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX,
  CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX,
  CONTEXT_MENU__COMMAND_ID,
  CONTEXT_MENU__CONFIRM_KIND,
  CONTEXT_MENU__ACTION_LABEL,
  CONTEXT_MENU__TARGET_KIND,
  CONTEXT_MENU__OVERLAY_KIND,
  CONTEXT_MENU__ICON_SIZE_PX,
  CONTEXT_MENU__ROOT_PADDING_PX,
  CONTEXT_MENU__TAB_HEADER_PADDING_PX,
  CONTEXT_MENU__TAB_HEADER_GAP_PX,
  CONTEXT_MENU__TAB_HEADER_TITLE_GAP_PX,
  CONTEXT_MENU__TAB_HEADER_TITLE_TEXT_SIZE_PX,
  CONTEXT_MENU__TAB_HEADER_PIN_PADDING_PX,
  CONTEXT_MENU__TAB_HEADER_PIN_RADIUS_PX,
  CONTEXT_MENU__TAB_HEADER_PIN_ICON_SIZE_PX,
  CONTEXT_MENU__TAB_HEADER_WHERE_TEXT_SIZE_PX,
  CONTEXT_MENU__ROOT_TEXT_SIZE_PX,
  CONTEXT_MENU__SECTION_LABEL_PADDING_PX,
  CONTEXT_MENU__SECTION_LABEL_TEXT_SIZE_PX,
  CONTEXT_MENU__DESTRUCTIVE_COLOR,
  CONTEXT_MENU__ROW_GAP_PX,
  CONTEXT_MENU__ROW_HEIGHT_PX,
  CONTEXT_MENU__ROW_HORIZONTAL_PADDING_PX,
  CONTEXT_MENU__INDENTED_ROW_PADDING_LEFT_PX,
  CONTEXT_MENU__ROW_RADIUS_PX,
  CONTEXT_MENU__SEPARATOR_MARGIN_Y_PX,
  CONTEXT_MENU__SHORTCUT_PADDING_LEFT_PX,
  CONTEXT_MENU__TAB_ROW_HEIGHT_PX,
  CONTEXT_MENU__EXTERNAL_KEY,
  CONTEXT_MENU__SUBMENU_GAP_PX,
  CONTEXT_MENU__SUBMENU_KIND,
  CONTEXT_MENU__SUBMENU_VIEWPORT_MARGIN_PX,
  CONTEXT_MENU__SUBMENU_WIDTH_PX,
} from "@/config/ui-settings/context-menu";
import {
  closeGroup as closeWorkspaceGroup,
  copyName as workspaceCopyName,
  copyPath as workspaceCopyPath,
  forgetProject,
  changeDiscoveredWorktrees,
  openTerminalInSpace as openWorkspaceTerminal,
  toggleUnread,
  workspaceFolder,
} from "@/ui/regions/left-sidebar/workspace-context-menu-actions";
import {
  closeSplitPanes as closeTerminalSplitPanes,
  copyContext as readTerminalContext,
  focusPane,
  readTerminalBuffer,
  runPaneCommand,
  splitPane as splitTerminalPane,
  splitThenSwap as splitTerminalThenSwap,
  swapPane,
  writeTerminalInput,
  zoomPane,
  hcSendCommands,
} from "@/apis/native/herdr/terminal-context-menu-actions";

type MenuTheme = {
  foreground: Color;
  popover: Color;
  selected: Color;
  muted: Color;
  border: Color;
};

type Look = { t: MenuTheme; zoomed: boolean | undefined; bad: Color };
type ActionContext = { p: MenuProps | undefined; cx: Context; command: string };
type Action = (args: RowArgs | undefined, at: ActionContext) => void;
type IconResolver = (
  label: string,
  args: RowArgs | undefined,
  zoomed?: boolean,
) => string | undefined;
declare global {
  interface Window {
    appearance(): string;
    viewport_size?(): { width: number; height: number };
  }
}

function menuProps(): MenuProps | undefined {
  return props();
}

function menuTheme(): MenuTheme {
  const raw = theme();
  return {
    foreground: themeColor(raw.foreground),
    popover: themeColor(raw.popover),
    selected: themeColor(raw.selected),
    muted: themeColor(raw.muted),
    border: themeColor(raw.border),
  };
}

function iconPath(name: string): string {
  return sharedAsset(`${PRODUCT_ASSET_PREFIX__CONTEXT_MENU}${name}.svg`);
}
function arrowIcon(args: RowArgs | undefined): string {
  return `arrow-${args?.direction ?? "right"}`;
}
const WORKTREE_ICONS: Record<string, string> = {
  new: "git-branch-plus",
  open: "workflow",
  switch: "git-fork",
};
const ICON_BY_COMMAND = new Map<string, IconResolver>([
  [CONTEXT_MENU__COMMAND_ID.forgetProject, () => "trash"],
  [CONTEXT_MENU__COMMAND_ID.setDiscoveredWorktrees, () => "git-branch-plus"],
  [
    CONTEXT_MENU__COMMAND_ID.modOpen,
    (_label, args) => (args?.name === MOD__SPLIT_MENU_ID ? "panel-right-close" : undefined),
  ],
  [
    CONTEXT_MENU__COMMAND_ID.paneSplit,
    (_label, args) => (args?.direction === "down" ? "panel-bottom-close" : "panel-right-close"),
  ],
  [CONTEXT_MENU__COMMAND_ID.splitLeft, () => "arrow-left"],
  [CONTEXT_MENU__COMMAND_ID.splitUp, () => "arrow-up"],
  [CONTEXT_MENU__COMMAND_ID.moveTabSplit, (_label, args) => arrowIcon(args)],
  [CONTEXT_MENU__COMMAND_ID.moveTabSplitMenu, () => "columns-2"],
  [CONTEXT_MENU__COMMAND_ID.splitTerminalMenu, () => "terminal-square"],
  [CONTEXT_MENU__COMMAND_ID.unsplitToTab, () => "plus"],
  [CONTEXT_MENU__COMMAND_ID.paneSwap, (_label, args) => arrowIcon(args)],
  [
    CONTEXT_MENU__COMMAND_ID.paneZoom,
    (_label, _args, zoomed) => (zoomed ? "minimize-2" : "maximize-2"),
  ],
  [
    CONTEXT_MENU__COMMAND_ID.worktree,
    (_label, args) => (args?.action ? WORKTREE_ICONS[args.action] : undefined) ?? "unlink",
  ],
  [
    CONTEXT_MENU__COMMAND_ID.tabMove,
    (label) => (label === CONTEXT_MENU__ACTION_LABEL.moveLeft ? "arrow-left" : "arrow-right"),
  ],
  [CONTEXT_MENU__COMMAND_ID.closeOthers, () => "x"],
  [CONTEXT_MENU__COMMAND_ID.deleteAllTabs, () => "x"],
  [CONTEXT_MENU__COMMAND_ID.closeSplitPanes, () => "x"],
  [CONTEXT_MENU__COMMAND_ID.tabSettle, () => "pin"],
  [CONTEXT_MENU__COMMAND_ID.tabUnsettle, () => "pin-off"],
  [CONTEXT_MENU__COMMAND_ID.handoff, () => "message-square-plus"],
  [CONTEXT_MENU__COMMAND_ID.fork, () => "git-fork"],
  [CONTEXT_MENU__COMMAND_ID.copyContext, () => "copy"],

  [CONTEXT_MENU__COMMAND_ID.selectAll, () => "text-select"],
  [CONTEXT_MENU__COMMAND_ID.clearScreen, () => "eraser"],
  [CONTEXT_MENU__COMMAND_ID.resetTerminal, () => "rotate-ccw"],

  [
    CONTEXT_MENU__COMMAND_ID.toggleUnread,
    (label) => (label === CONTEXT_MENU__ACTION_LABEL.markRead ? "bell-off" : "bell"),
  ],
  ...[
    CONTEXT_MENU__COMMAND_ID.copyPath,
    CONTEXT_MENU__COMMAND_ID.copyName,
    CONTEXT_MENU__COMMAND_ID.copyTerminal,
    CONTEXT_MENU__COMMAND_ID.copyPaneId,
    CONTEXT_MENU__COMMAND_ID.copyHcSend,
    CONTEXT_MENU__COMMAND_ID.copyHcSendReply,
    CONTEXT_MENU__COMMAND_ID.terminalCopy,
  ].map((command): [string, IconResolver] => [command, () => "copy"]),
  [CONTEXT_MENU__COMMAND_ID.terminalPaste, () => "clipboard"],
  [CONTEXT_MENU__COMMAND_ID.terminalOpen, () => "folder-open"],
  [CONTEXT_MENU__COMMAND_ID.closeGroup, () => "x"],
  [CONTEXT_MENU__COMMAND_ID.appTheme, () => "settings"],
]);

const ICON_BY_SUFFIX: [string, string][] = [
  [".close", "x"],
  [".rename", "pencil"],
  [".new", "plus"],
];

export function menuIcon(it: Row, zoomed: boolean | undefined): string {
  const [label, command, args] = it;
  if (label === CONTEXT_MENU__ACTION_LABEL.clearPaneTitle) return iconPath("x");
  const named = ICON_BY_COMMAND.get(command)?.(label, args, zoomed);
  return iconPath(
    named ?? ICON_BY_SUFFIX.find(([suffix]) => command.endsWith(suffix))?.[1] ?? "terminal",
  );
}

function destructive(): Color {
  return CONTEXT_MENU__DESTRUCTIVE_COLOR[
    globalThis.window.appearance() === "dark" ? "dark" : "light"
  ];
}

const ALWAYS_DESTRUCTIVE: readonly string[] = [
  CONTEXT_MENU__COMMAND_ID.paneClose,
  CONTEXT_MENU__COMMAND_ID.closeSplitPanes,
  CONTEXT_MENU__COMMAND_ID.deleteAllTabs,
  CONTEXT_MENU__COMMAND_ID.forgetProject,
];
export function isDestructive(p: MenuProps | undefined, it: Row): boolean {
  if (ALWAYS_DESTRUCTIVE.includes(it[1])) return true;
  if (p?.tab === CONTEXT_MENU__TARGET_KIND.pane) return it[1] === CONTEXT_MENU__COMMAND_ID.tabClose;
  return (
    (p?.tab === CONTEXT_MENU__TARGET_KIND.space || p?.tab === CONTEXT_MENU__TARGET_KIND.group) &&
    (it[1] === CONTEXT_MENU__COMMAND_ID.spaceClose || it[1] === CONTEXT_MENU__COMMAND_ID.closeGroup)
  );
}

export function shortcut(name: string, args: RowArgs | undefined): string {
  const value = args && Object.values(args)[0];
  const k = (keys() ?? []).find(
    (b) =>
      shortcutMatchesAction(b.action, name) || shortcutMatchesAction(b.action, `${name}:${value}`),
  );
  return k ? k.keys : "";
}

const MODIFIER_KEY_SYMBOLS: [string, string][] = [
  ["ctrl", "⌃"],
  ["alt", "⌥"],
  ["shift", "⇧"],
  ["cmd", "⌘"],
];
export function keyHint(chord: string | null | undefined): string {
  let rest = String(chord ?? "");
  const held = new Set<string>();
  let m = /^(cmd|ctrl|alt|shift)-/.exec(rest);
  while (m) {
    held.add(m[1]);
    rest = rest.slice(m[0].length);
    m = /^(cmd|ctrl|alt|shift)-/.exec(rest);
  }
  if (held.size === 0) return rest;
  return (
    MODIFIER_KEY_SYMBOLS.filter(([name]) => held.has(name))
      .map(([, symbol]) => symbol)
      .join("") + rest.toUpperCase()
  );
}

function tabLabel(tab: TabInfo, pane: PaneInfo | undefined): string {
  return tab.named
    ? (tab.name ?? "Terminal")
    : pane?.title || pane?.program?.name || tab.name || "Terminal";
}

function contextHeader(p: MenuProps, t: MenuTheme): NativeElement {
  const tg = p?.target ?? {};
  const space = spaces().find((s) => s.id === tg.space) ?? owningSpace(tg.id);
  const tab = tabsOf(space).find((x) => x.id === tg.id);
  if (!tab) return <div />;
  const lead = leadPane(tab.id);
  const label = tabLabel(tab, lead);
  const where = [space?.name, space?.branch].filter(Boolean).join(" · ");
  return (
    <v_flex
      px={CONTEXT_MENU__TAB_HEADER_PADDING_PX.x}
      pt={CONTEXT_MENU__TAB_HEADER_PADDING_PX.top}
      pb={CONTEXT_MENU__TAB_HEADER_PADDING_PX.bottom}
      gap={CONTEXT_MENU__TAB_HEADER_GAP_PX}
    >
      {titleRow(label, tab.settled, t)}
      {Boolean(where) && headerNote(where, t)}
      {Boolean(lead?.terminal) && headerNote(`hc id: ${lead?.terminal}`, t)}
    </v_flex>
  );
}

function titleRow(label: string, settled: boolean | undefined, t: MenuTheme): NativeElement {
  return (
    <h_flex items_center gap={CONTEXT_MENU__TAB_HEADER_TITLE_GAP_PX}>
      <div
        flex_1
        min_w={0}
        truncate
        text_size={CONTEXT_MENU__TAB_HEADER_TITLE_TEXT_SIZE_PX}
        font_semibold
        text_color={t.foreground}
      >
        {label}
      </div>
      {Boolean(settled) && pinBadge(t)}
    </h_flex>
  );
}

function pinBadge(
  t: MenuTheme,
  { iconSizePx = CONTEXT_MENU__TAB_HEADER_PIN_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex
      flex_none
      items_center
      justify_center
      p={CONTEXT_MENU__TAB_HEADER_PIN_PADDING_PX}
      rounded={CONTEXT_MENU__TAB_HEADER_PIN_RADIUS_PX}
      border_1
      border_color={t.border}
    >
      <svg path={PRODUCT_ASSET__PIN_SVG} size={iconSizePx} text_color={t.muted} />
    </h_flex>
  );
}

function headerNote(text: string, t: MenuTheme): NativeElement {
  return (
    <div truncate text_size={CONTEXT_MENU__TAB_HEADER_WHERE_TEXT_SIZE_PX} text_color={t.muted}>
      {text}
    </div>
  );
}

const CLOSE_ROW_COMMANDS: readonly string[] = [
  CONTEXT_MENU__COMMAND_ID.tabClose,
  CONTEXT_MENU__COMMAND_ID.closeOthers,
  CONTEXT_MENU__COMMAND_ID.closeRight,
  CONTEXT_MENU__COMMAND_ID.closeLeft,
];
export function closeRow(p: MenuProps | undefined, it: Row): boolean {
  return p?.tab === CONTEXT_MENU__TARGET_KIND.tab && CLOSE_ROW_COMMANDS.includes(it[1]);
}

const INDENTED_COMMANDS: readonly string[] = [
  CONTEXT_MENU__COMMAND_ID.copyHcSend,
  CONTEXT_MENU__COMMAND_ID.copyHcSendReply,
  CONTEXT_MENU__COMMAND_ID.closeOthers,
  CONTEXT_MENU__COMMAND_ID.closeRight,
  CONTEXT_MENU__COMMAND_ID.closeLeft,
];

const MOD_COMMAND_PREFIX = `${MOD__CONTEXT_MENU_ID}.`;

function openConfirmClose(
  confirmClose: Record<string, unknown>,
  size = CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX,
): void {
  openOverlay({
    mod: MOD__HEADER_ID,
    kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
    modal: true,
    ...size,
    props: { confirmClose },
  });
}

function copyPath(args: RowArgs | undefined, { p, cx }: ActionContext): void {
  copyText(workspaceCopyPath(args, p), cx);
}

function copyName(args: RowArgs | undefined, { p, cx }: ActionContext): void {
  copyText(workspaceCopyName(args, p), cx);
}

function closeOthers(args: RowArgs | undefined): void {
  const tabIds = closeOthersTabIds(tabsOf(owningSpace(args!.id)), args!.id!);
  if (tabIds.length > 0)
    openConfirmClose({ kind: CONTEXT_MENU__CONFIRM_KIND.bulk, scope: "others", tabIds });
}

function closeSide(side: CloseSide): Action {
  return (args) => {
    const tabIds = closeSideTabs(owningSpace(args!.id), args!.id, side);
    if (tabIds.length > 0)
      openConfirmClose({ kind: CONTEXT_MENU__CONFIRM_KIND.bulk, scope: side, tabIds });
  };
}

function deleteAllTabs(args: RowArgs | undefined): void {
  const ids = unpinnedTabs(args!.ids ?? [args!.id]);
  if (ids.length === 0) return;
  const confirmation = deleteTabsConfirmation(ids, spaces());
  openConfirmClose({
    kind: CONTEXT_MENU__CONFIRM_KIND.bulk,
    scope: "all",
    ...confirmation,
  });
}

function closeSplitPanes(args: RowArgs | undefined): void {
  closeTerminalSplitPanes(args!.id!);
}

function splitThenSwap(direction: "right" | "down"): Action {
  return (args) => splitTerminalThenSwap(direction, args?.pane);
}

function copyContext(args: RowArgs | undefined, { cx }: ActionContext): void {
  if (!args!.terminal) return;
  focusPane(args?.pane);
  void readTerminalContext(args!.terminal).then((text) => text && copyText(text, cx));
}

function selectAll(args: RowArgs | undefined, { cx }: ActionContext): void {
  if (!args!.terminal) return;
  focusPane(args?.pane);
  void readTerminalBuffer(args!.terminal).then((text) => text && copyText(text, cx));
}

function writeToTerminal(action: "clear" | "reset"): Action {
  return (args) => {
    if (!args!.terminal) return;
    focusPane(args?.pane);
    writeTerminalInput(args!.terminal, action);
  };
}

function terminalDialog(size: { width: number; height: number }, action: string): Action {
  return (args) => {
    focusPane(args?.pane);
    openOverlay({
      ...coreModRef(MOD__HANDOFF_ID, { action, terminal: args!.terminal, pane: args!.pane }),
      kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
      ...size,
    });
  };
}

function copyId(args: RowArgs | undefined, { cx }: ActionContext): void {
  copyText(args!.id, cx);
}

function copyHcCommands(args: RowArgs | undefined, { cx, command }: ActionContext): void {
  if (!args?.terminal) return;
  switch (command) {
    case CONTEXT_MENU__COMMAND_ID.copyHcSend:
      copyText(hcSendCommands(args.terminal), cx);
      break;
    case CONTEXT_MENU__COMMAND_ID.copyHcSendReply:
      if (args.replyTerminal) copyText(hcSendCommands(args.terminal, args.replyTerminal), cx);
      break;
  }
}

const MOD_ACTIONS = new Map<string, Action>([
  [CONTEXT_MENU__COMMAND_ID.copyHcSend, copyHcCommands],
  [CONTEXT_MENU__COMMAND_ID.copyHcSendReply, copyHcCommands],
  [CONTEXT_MENU__COMMAND_ID.copyPath, copyPath],
  [CONTEXT_MENU__COMMAND_ID.copyName, copyName],
  [CONTEXT_MENU__COMMAND_ID.closeGroup, (args) => closeWorkspaceGroup(args?.ids)],
  [CONTEXT_MENU__COMMAND_ID.forgetProject, (args) => forgetProject(args?.repo)],
  [
    CONTEXT_MENU__COMMAND_ID.setDiscoveredWorktrees,
    (args) => changeDiscoveredWorktrees(args?.repo, args?.action),
  ],
  [CONTEXT_MENU__COMMAND_ID.toggleUnread, (args) => toggleUnread(args?.id)],
  [CONTEXT_MENU__COMMAND_ID.closeOthers, closeOthers],
  [CONTEXT_MENU__COMMAND_ID.closeRight, closeSide("right")],
  [CONTEXT_MENU__COMMAND_ID.closeLeft, closeSide("left")],
  [CONTEXT_MENU__COMMAND_ID.deleteAllTabs, deleteAllTabs],
  [CONTEXT_MENU__COMMAND_ID.moveTabSplit, (args) => moveTabToSplit(args?.id, args?.direction)],
  [CONTEXT_MENU__COMMAND_ID.unsplitToTab, (args) => unsplitToTab(args?.terminal, args?.pane)],
  [CONTEXT_MENU__COMMAND_ID.closeSplitPanes, closeSplitPanes],
  [CONTEXT_MENU__COMMAND_ID.splitLeft, splitThenSwap("right")],
  [CONTEXT_MENU__COMMAND_ID.splitUp, splitThenSwap("down")],
  [CONTEXT_MENU__COMMAND_ID.copyTerminal, copyId],
  [CONTEXT_MENU__COMMAND_ID.copyPaneId, copyId],
  [CONTEXT_MENU__COMMAND_ID.copyContext, copyContext],

  [
    CONTEXT_MENU__COMMAND_ID.handoff,
    terminalDialog(CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX, "handoff"),
  ],

  [CONTEXT_MENU__COMMAND_ID.fork, terminalDialog(CONTEXT_MENU__FORK_DIALOG_SIZE_PX, "fork")],
  [CONTEXT_MENU__COMMAND_ID.selectAll, selectAll],
  [CONTEXT_MENU__COMMAND_ID.clearScreen, writeToTerminal("clear")],
  [CONTEXT_MENU__COMMAND_ID.resetTerminal, writeToTerminal("reset")],
]);

function copyOrPaste(args: RowArgs | undefined, { p, command }: ActionContext): void {
  const tg = p?.target ?? {};
  runPaneCommand(command, args, tg.pane, tg.terminal);
}

function splitPane(args: RowArgs | undefined, { p }: ActionContext): void {
  const tabId = p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? p.target?.id : undefined;
  splitTerminalPane(tabId, args?.pane, args);
}

function openWorktreeDialog(args: RowArgs | undefined): void {
  const picker = args!.action === "open" || args!.action === "switch";
  openOverlay({
    ...coreModRef(MOD__WORKTREE_ID, args),
    kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
    ...(picker
      ? CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX
      : CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX),
  });
}

function closeTab(args: RowArgs | undefined): void {
  const tab = tabsOf(owningSpace(args!.id)).find((x) => x.id === args!.id);
  const tabPanes = tab ? panesOfTab(tab.id) : [];
  const pane = tabPanes.find((x) => x.program?.agent) ?? tabPanes[0];
  const confirmation = closeTabService(tab, tabPanes, tab ? tabLabel(tab, pane) : "", args!.id!);
  if (confirmation)
    openConfirmClose(
      { kind: confirmation.kind, tabId: confirmation.tabId, tabLabel: confirmation.tabLabel },
      confirmation.size,
    );
}

const HOST_ACTIONS = new Map<string, Action>([
  [CONTEXT_MENU__COMMAND_ID.terminalCopy, copyOrPaste],
  [CONTEXT_MENU__COMMAND_ID.terminalPaste, copyOrPaste],
  [CONTEXT_MENU__COMMAND_ID.paneSwap, (args) => swapPane(args!.direction!, args?.pane)],
  [CONTEXT_MENU__COMMAND_ID.paneZoom, (args) => zoomPane(args, args?.pane)],
  [CONTEXT_MENU__COMMAND_ID.paneSplit, splitPane],
  [
    CONTEXT_MENU__COMMAND_ID.terminalOpen,
    (args, { p, command }) => openWorkspaceTerminal(args, p, command),
  ],
  [CONTEXT_MENU__COMMAND_ID.worktree, openWorktreeDialog],
  [CONTEXT_MENU__COMMAND_ID.tabClose, closeTab],
]);

function rowHeight(p: MenuProps | undefined): number {
  return p?.tab === CONTEXT_MENU__TARGET_KIND.tab
    ? CONTEXT_MENU__TAB_ROW_HEIGHT_PX
    : CONTEXT_MENU__ROW_HEIGHT_PX;
}

function rowBackground(current: boolean, accent: boolean, { t, bad }: Look): Color | undefined {
  if (!current) return undefined;
  return accent ? `${bad}1a` : t.selected;
}

function rowColor(accent: boolean, off: boolean, { t, bad }: Look): Color {
  if (accent) return bad;
  return off ? t.muted : t.foreground;
}

function shortcutElement(p: MenuProps | undefined, it: Row, muted: Color): NativeElement {
  const value = shortcut(it[1], it[2]);
  return (
    <div pl={CONTEXT_MENU__SHORTCUT_PADDING_LEFT_PX} flex_none whitespace_nowrap text_color={muted}>
      {p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? keyHint(value) : value}
    </div>
  );
}

function dismiss(p: MenuProps | undefined): void {
  closeOverlay(p?.overlay as string);
}

const SUBMENU_BY_COMMAND = new Map<string, string>([
  [CONTEXT_MENU__COMMAND_ID.moveTabSplitMenu, CONTEXT_MENU__SUBMENU_KIND.move],
  [CONTEXT_MENU__COMMAND_ID.splitTerminalMenu, CONTEXT_MENU__SUBMENU_KIND.split],
]);
type OpenSubmenu = { id: string; kind: string };
type RowEdge = { left: number; right: number; y: number };

function openSubmenu(): OpenSubmenu | null {
  const open = shared(CONTEXT_MENU__EXTERNAL_KEY.submenuOverlay) as OpenSubmenu | null;
  return open && typeof open.id === "string" ? open : null;
}

function startSubmenu(p: MenuProps | undefined, handle: FocusHandle): void {
  if (!p?.sub || p.focus) handle.focus();
  if (!p?.sub) closeSubmenu();
}

function releaseSubmenu(p: MenuProps | undefined): void {
  if (!p?.sub) closeSubmenu();
  else if (openSubmenu()?.id === p.overlay)
    setShared(CONTEXT_MENU__EXTERNAL_KEY.submenuOverlay, null);
}

function submenuKey(key: string, p: MenuProps | undefined, row: Row | undefined): boolean {
  return (
    key === (p?.sub ? "left" : "right") &&
    (Boolean(p?.sub) || SUBMENU_BY_COMMAND.has(row?.[1] ?? ""))
  );
}

function trailing(
  p: MenuProps | undefined,
  it: Row,
  submenu: string | undefined,
  muted: Color,
  { chevronSizePx = CONTEXT_MENU__ICON_SIZE_PX }: { chevronSizePx?: number } = {},
): NativeElement {
  return submenu ? (
    <svg
      path={PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG}
      size={chevronSizePx}
      flex_none
      text_color={muted}
    />
  ) : (
    shortcutElement(p, it, muted)
  );
}

function trackSubmenu(
  p: MenuProps | undefined,
  submenu: string | undefined,
): (e: MouseMoveEvent) => void {
  return (e) => {
    if (p?.sub) return;
    if (!submenu) return closeSubmenu();
    const left = e.position.x - e.local_position.x;
    const edge = { left, right: left + e.bounds.width, y: e.position.y - e.local_position.y };
    showSubmenu(p, submenu, edge, false);
  };
}

export function closeSubmenu(): void {
  const open = openSubmenu();
  if (!open) return;
  closeOverlay(open.id);
  setShared(CONTEXT_MENU__EXTERNAL_KEY.submenuOverlay, null);
}

export function submenuAt(edge: RowEdge | null): "pointer" | { x: number; y: number } {
  if (!edge) return "pointer";
  const width = CONTEXT_MENU__SUBMENU_WIDTH_PX,
    gap = CONTEXT_MENU__SUBMENU_GAP_PX,
    margin = CONTEXT_MENU__SUBMENU_VIEWPORT_MARGIN_PX;
  const vp = globalThis.window.viewport_size?.();
  const right = edge.right + gap;
  const fits = !vp || right + width <= vp.width - margin;
  return {
    x: fits ? right : Math.max(margin, edge.left - gap - width),
    y: edge.y - CONTEXT_MENU__ROOT_PADDING_PX,
  };
}

function showSubmenu(
  p: MenuProps | undefined,
  kind: string,
  edge: RowEdge | null,
  focus: boolean,
): void {
  if (openSubmenu()?.kind === kind) return;
  closeSubmenu();
  const id = openOverlay({
    mod: MOD__CONTEXT_MENU_ID,
    kind: "popup",
    width: CONTEXT_MENU__SUBMENU_WIDTH_PX,
    at: submenuAt(edge),
    props: { tab: p?.tab, target: p?.target, sub: kind, parent: p?.overlay, focus },
  });
  setShared(CONTEXT_MENU__EXTERNAL_KEY.submenuOverlay, { id, kind });
}

function labelClips({ available, intrinsic }: { available: number; intrinsic: number }): boolean {
  return available > 0 && intrinsic > available;
}

export default class Menu {
  private labelWidths = new Map<string, { available: number; intrinsic: number }>();
  at = 0;
  git: GitKind | null = null;
  closed = false;
  handle = { focus: () => {} } as FocusHandle;

  close(): void {
    this.closed = true;
    const p = menuProps();
    if (p?.sub) releaseSubmenu(p);
  }

  init(_props: unknown, cx: AsyncContext): void {
    this.closed = false;
    this.labelWidths.clear();
    this.at = 0;
    this.git = null;
    this.handle = cx.focus_handle();
    const p = menuProps();
    startSubmenu(p, this.handle);
    const tg = p?.target ?? {};
    const space =
      p?.tab === CONTEXT_MENU__TARGET_KIND.space ? spaces().find((s) => s.id === tg.id) : undefined;

    const folder = space ? workspaceFolder(space) : (tg.folder ?? tg.top ?? null);
    if (p?.tab === CONTEXT_MENU__TARGET_KIND.space && folder && typeof tg.linked !== "boolean")
      cx.spawn(async (taskCx) => {
        const git = await classifyCheckout(folder, tg.machine ?? space?.machine ?? null).catch(
          () => null,
        );
        if (this.closed) return;
        this.git = git;
        taskCx.notify();
      });
  }

  choose(it: Row | undefined, cx: Context): void {
    const p = menuProps();
    if (!it || it[2]?.disabled) return;
    const [, command, args] = it;
    const submenu = SUBMENU_BY_COMMAND.get(command);
    if (submenu) {
      showSubmenu(p, submenu, null, true);
      return;
    }
    const isModCommand = command.startsWith(MOD_COMMAND_PREFIX);
    const action = (isModCommand ? MOD_ACTIONS : HOST_ACTIONS).get(command);
    if (action) action(args, { p, cx, command });
    else if (!isModCommand) run(command, args);
    releaseSubmenu(p);
    if (p?.sub && p.parent) closeOverlay(p.parent);
    dismiss(p);
  }

  handleKeyDown(e: KeyEvent, cx: Context, list: Row[]): void {
    if (e.key === "down") this.at = (this.at + 1) % list.length;
    else if (e.key === "up") this.at = (this.at + list.length - 1) % list.length;
    else if (e.key === "home") this.at = 0;
    else if (e.key === "end") this.at = list.length - 1;
    else if (e.key === KEYBOARD__ENTER_KEY || e.key === "space") this.choose(list[this.at], cx);
    else if (e.key === KEYBOARD__ESCAPE_KEY) this.escape();
    else if (submenuKey(e.key, menuProps(), list[this.at])) this.submenuKey(list[this.at], cx);
    else return;
    cx.notify();
  }

  dismissMenu(): void {
    const p = menuProps();
    releaseSubmenu(p);
    dismiss(p);
  }

  escape(): void {
    const p = menuProps();
    if (p?.sub && p.parent) closeOverlay(p.parent);
    this.dismissMenu();
  }

  submenuKey(it: Row | undefined, cx: Context): void {
    if (menuProps()?.sub) this.dismissMenu();
    else this.choose(it, cx);
  }

  private measureLabel(
    id: string,
    part: "available" | "intrinsic",
    width: number,
    cx: Context,
  ): void {
    if (this.closed) return;
    const previous = this.labelWidths.get(id) ?? { available: 0, intrinsic: 0 };
    if (previous[part] === width) return;
    const next = { ...previous, [part]: width };
    this.labelWidths.set(id, next);
    if (labelClips(previous) !== labelClips(next)) cx.notify();
  }

  private rowLabel(id: string, label: string): NativeElement {
    const text = (
      <div w_full min_w={0} truncate>
        {label}
      </div>
    );
    const widths = this.labelWidths.get(id);
    const display =
      widths && labelClips(widths) ? (
        <HoverCard
          id={`${CONTEXT_MENU__LABEL_HOVER_CARD_ID_PREFIX}${id}`}
          w_full
          anchor="top_center"
          trigger={text}
          content={hoverCardPopup(label)}
        />
      ) : (
        text
      );
    return (
      <div
        relative
        flex_1
        min_w={0}
        on_size_change={({ width }, cx) => this.measureLabel(id, "available", width, cx)}
      >
        <div
          absolute
          top={0}
          left={-10_000}
          opacity={0}
          whitespace_nowrap
          on_size_change={({ width }, cx) => this.measureLabel(id, "intrinsic", width, cx)}
        >
          {label}
        </div>
        {display}
      </div>
    );
  }

  private hoverRow(i: number, off: boolean) {
    return (hovered: boolean, cx: Context) => {
      if (hovered && !off && this.at !== i) {
        this.at = i;
        cx.notify();
      }
    };
  }

  row(p: MenuProps | undefined, list: Row[], i: number, look: Look): NativeElement {
    const { t, zoomed, bad } = look;
    const it = list[i];
    const off = Boolean(it[2]?.disabled);
    const red = !off && isDestructive(p, it);
    const current = i === this.at && !off;
    const warn = closeRow(p, it) && current;
    const indented = INDENTED_COMMANDS.includes(it[1]);
    const submenu = SUBMENU_BY_COMMAND.get(it[1]);
    const accent = red || warn;
    const identity = itemIdentity(it[1], it[2], p?.target);
    return (
      <v_flex>
        {section(p, list, i) && (
          <div
            mx={CONTEXT_MENU__ROW_HORIZONTAL_PADDING_PX}
            my={CONTEXT_MENU__SEPARATOR_MARGIN_Y_PX}
            h={1}
            bg={t.border}
          />
        )}
        <h_flex
          id={`${CONTEXT_MENU__COMMAND_ID_PREFIX}${identity}`}
          h={rowHeight(p)}
          px={CONTEXT_MENU__ROW_HORIZONTAL_PADDING_PX}
          pl={indented ? CONTEXT_MENU__INDENTED_ROW_PADDING_LEFT_PX : undefined}
          gap={CONTEXT_MENU__ROW_GAP_PX}
          rounded={CONTEXT_MENU__ROW_RADIUS_PX}
          items_center
          justify_between
          line_height="16px"
          whitespace_nowrap
          text_color={rowColor(accent, off, look)}
          bg={rowBackground(current, accent, look)}
          on_hover={this.hoverRow(i, off)}
          on_mouse_move={trackSubmenu(p, submenu)}
          on_click={(_e: ClickEvent, cx: Context) => this.choose(it, cx)}
        >
          {!indented && (
            <svg
              path={menuIcon(it, zoomed)}
              size={CONTEXT_MENU__ICON_SIZE_PX}
              flex_none
              text_color={accent ? bad : t.muted}
            />
          )}
          {this.rowLabel(identity, it[0])}
          {trailing(p, it, submenu, t.muted)}
        </h_flex>
      </v_flex>
    );
  }

  render(): NativeElement {
    const t = menuTheme();
    const p = menuProps();
    const list = items(p, this.git);
    const look: Look = {
      t,
      bad: destructive(),
      zoomed: panes().find((x) => x.pane === p?.target?.pane)?.zoomed,
    };
    return (
      <v_flex
        id={CONTEXT_MENU__ROOT_ID}
        track_focus={this.handle}
        w_full
        min_h={0}
        p={CONTEXT_MENU__ROOT_PADDING_PX}
        bg={t.popover}
        text_size={CONTEXT_MENU__ROOT_TEXT_SIZE_PX}
        on_key_down={(e: KeyEvent, cx: Context) => this.handleKeyDown(e, cx, list)}
      >
        {p?.tab === CONTEXT_MENU__TARGET_KIND.space && Boolean(p?.multi) && (
          <div
            px={CONTEXT_MENU__SECTION_LABEL_PADDING_PX.x}
            pt={CONTEXT_MENU__SECTION_LABEL_PADDING_PX.top}
            pb={CONTEXT_MENU__SECTION_LABEL_PADDING_PX.bottom}
            text_size={CONTEXT_MENU__SECTION_LABEL_TEXT_SIZE_PX}
            font_semibold
            text_color={t.muted}
          >
            Workspace
          </div>
        )}
        {p?.tab === CONTEXT_MENU__TARGET_KIND.tab && !p.sub && contextHeader(p, t)}
        {list.map((_it, i) => this.row(p, list, i, look))}
      </v_flex>
    );
  }
}

function sharedAsset(path: string): string {
  return (
    CONTEXT_MENU__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
