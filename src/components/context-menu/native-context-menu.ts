import {
  MOD__ORCA_HANDOFF_ID,
  MOD__ORCA_HEADER_ID,
  MOD__ORCA_SPLIT_MENU_ID,
  MOD__ORCA_WORKTREE_ID,
} from "../../config/definitions/mod-ids.js";
import {
  CONTEXT_MENU__COMMAND_ID_PREFIX,
  CONTEXT_MENU__ROOT_ID,
} from "../../config/definitions/ui-ids/context-menu-ids.js";
import {
  View,
  div,
  svg,
  type AsyncContext,
  type ClickEvent,
  type Color,
  type Context,
  type FocusHandle,
  type KeyEvent,
  type NativeElement,
} from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  run,
  props,
  closeOverlay,
  openOverlay,
  theme,
  keys,
  spaces,
  panes,
  type PaneInfo,
  type TabInfo,
} from "herdr";
import { copyText } from "../../services/desktop/clip.js";
import { classifyCheckout, type GitKind } from "../../services/source-control/checkout-kind.js";
import { closeSideTabs, type CloseSide } from "../../services/tabs/close-sides.js";
import type { MenuProps, Row, RowArgs } from "../../services/tabs/context-menu-types.js";
import { itemIdentity, section } from "./context-menu.js";
import {
  closeOthersTabIds,
  closeTab as closeTabService,
  deleteTabsConfirmation,
  moveTabToSplit,
  owningSpace,
  panesOfTab,
  tabsOf,
  unpinnedTabs,
  unsplitToTab,
} from "../../services/tabs/tab-context-menu-actions.js";
import { items } from "./context-menu-items.js";

import { themeColor } from "../../primitives/theme-color.js";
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
  CONTEXT_MENU__ROW_INSET_LEFT_PX,
  CONTEXT_MENU__ROW_RADIUS_PX,
  CONTEXT_MENU__SEPARATOR_MARGIN_Y_PX,
  CONTEXT_MENU__SHORTCUT_PADDING_LEFT_PX,
  CONTEXT_MENU__TAB_ROW_HEIGHT_PX,
} from "../../config/ui-settings/context-menu.js";
import {
  closeGroup as closeWorkspaceGroup,
  copyName as workspaceCopyName,
  copyPath as workspaceCopyPath,
  forgetProject,
  openTerminalInSpace as openWorkspaceTerminal,
  toggleUnread,
  workspaceFolder,
} from "../../services/workspaces/workspace-context-menu-actions.js";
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
} from "../../services/terminals/terminal-context-menu-actions.js";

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
  return sharedAsset(`mods/orca-context-menu/${name}.svg`);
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
  [
    CONTEXT_MENU__COMMAND_ID.modOpen,
    (_label, args) => (args?.name === MOD__ORCA_SPLIT_MENU_ID ? "panel-right-close" : undefined),
  ],
  [
    CONTEXT_MENU__COMMAND_ID.paneSplit,
    (_label, args) => (args?.direction === "down" ? "panel-bottom-close" : "panel-right-close"),
  ],
  [CONTEXT_MENU__COMMAND_ID.splitLeft, () => "arrow-left"],
  [CONTEXT_MENU__COMMAND_ID.splitUp, () => "arrow-up"],
  [CONTEXT_MENU__COMMAND_ID.moveTabSplit, (_label, args) => arrowIcon(args)],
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
  const k = (keys() ?? []).find((b) => b.action === name || b.action === `${name}:${value}`);
  return k ? k.keys : "";
}

const MODIFIER_GLYPHS: [string, string][] = [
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
    MODIFIER_GLYPHS.filter(([name]) => held.has(name))
      .map(([, glyph]) => glyph)
      .join("") + rest.toUpperCase()
  );
}

function tabLabel(tab: TabInfo, pane: PaneInfo | undefined): string {
  return tab.named
    ? (tab.name ?? "Terminal")
    : pane?.title || pane?.program?.name || tab.name || "Terminal";
}

function leadPane(tabId: string): PaneInfo | undefined {
  const mine = panesOfTab(tabId);
  return mine.find((x) => x.program?.agent) ?? mine[0];
}

function contextHeader(p: MenuProps, t: MenuTheme): NativeElement {
  const tg = p?.target ?? {};
  const space = spaces().find((s) => s.id === tg.space) ?? owningSpace(tg.id);
  const tab = tabsOf(space).find((x) => x.id === tg.id);
  if (!tab) return div();
  const label = tabLabel(tab, leadPane(tab.id));
  const where = [space?.name, space?.branch].filter(Boolean).join(" · ");
  return v_flex()
    .px(CONTEXT_MENU__TAB_HEADER_PADDING_PX.x)
    .pt(CONTEXT_MENU__TAB_HEADER_PADDING_PX.top)
    .pb(CONTEXT_MENU__TAB_HEADER_PADDING_PX.bottom)
    .gap(CONTEXT_MENU__TAB_HEADER_GAP_PX)
    .child(
      h_flex()
        .items_center()
        .gap(CONTEXT_MENU__TAB_HEADER_TITLE_GAP_PX)
        .child(
          div()
            .flex_1()
            .min_w(0)
            .truncate()
            .text_size(CONTEXT_MENU__TAB_HEADER_TITLE_TEXT_SIZE_PX)
            .font_semibold()
            .text_color(t.foreground)
            .child(label),
        )

        .when(Boolean(tab.settled), (el: NativeElement) =>
          el.child(
            h_flex()
              .flex_none()
              .items_center()
              .justify_center()
              .p(CONTEXT_MENU__TAB_HEADER_PIN_PADDING_PX)
              .rounded(CONTEXT_MENU__TAB_HEADER_PIN_RADIUS_PX)
              .border_1()
              .border_color(t.border)
              .child(
                svg("mods/orca-assets/pin.svg")
                  .size(CONTEXT_MENU__TAB_HEADER_PIN_ICON_SIZE_PX)
                  .text_color(t.muted),
              ),
          ),
        ),
    )
    .when(Boolean(where), (el: NativeElement) =>
      el.child(
        div()
          .truncate()
          .text_size(CONTEXT_MENU__TAB_HEADER_WHERE_TEXT_SIZE_PX)
          .text_color(t.muted)
          .child(where),
      ),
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

const INSET_COMMANDS: readonly string[] = [
  CONTEXT_MENU__COMMAND_ID.copyTabId,
  CONTEXT_MENU__COMMAND_ID.closeOthers,
  CONTEXT_MENU__COMMAND_ID.closeRight,
  CONTEXT_MENU__COMMAND_ID.closeLeft,
];

const ORCA_PREFIX = "orca-context-menu.";

function openConfirmClose(
  confirmClose: Record<string, unknown>,
  size = CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX,
): void {
  openOverlay({
    mod: MOD__ORCA_HEADER_ID,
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
      mod: MOD__ORCA_HANDOFF_ID,
      kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
      ...size,
      props: { action, terminal: args!.terminal, pane: args!.pane },
    });
  };
}

function copyId(args: RowArgs | undefined, { cx }: ActionContext): void {
  copyText(args!.id, cx);
}

const ORCA_ACTIONS = new Map<string, Action>([
  [CONTEXT_MENU__COMMAND_ID.copyTabId, (args, { cx }) => copyText(`orcaTabId: ${args!.id}`, cx)],
  [CONTEXT_MENU__COMMAND_ID.copyPath, copyPath],
  [CONTEXT_MENU__COMMAND_ID.copyName, copyName],
  [CONTEXT_MENU__COMMAND_ID.closeGroup, (args) => closeWorkspaceGroup(args?.ids)],
  [CONTEXT_MENU__COMMAND_ID.forgetProject, (args) => forgetProject(args?.repo)],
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
    mod: MOD__ORCA_WORKTREE_ID,
    kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
    ...(picker
      ? CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX
      : CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX),
    props: args,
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

function rowColor(accent: boolean, off: boolean, { t, bad }: Look): Color {
  if (accent) return bad;
  return off ? t.muted : t.foreground;
}

function shortcutElement(p: MenuProps | undefined, it: Row, muted: Color): NativeElement {
  const value = shortcut(it[1], it[2]);
  return div()
    .pl(CONTEXT_MENU__SHORTCUT_PADDING_LEFT_PX)
    .flex_none()
    .whitespace_nowrap()
    .text_color(muted)
    .child(p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? keyHint(value) : value);
}

function dismiss(p: MenuProps | undefined): void {
  closeOverlay(p?.overlay as string);
}

export default class Menu extends View {
  at = 0;
  git: GitKind | null = null;
  handle = { focus: () => {} } as FocusHandle;

  init(_props: unknown, cx: AsyncContext): void {
    this.at = 0;
    this.git = null;
    this.handle = cx.focus_handle();
    this.handle.focus();
    const p = menuProps();
    const tg = p?.target ?? {};
    const space =
      p?.tab === CONTEXT_MENU__TARGET_KIND.space ? spaces().find((s) => s.id === tg.id) : undefined;

    const folder = space ? workspaceFolder(space) : (tg.folder ?? tg.top ?? null);
    if (p?.tab === CONTEXT_MENU__TARGET_KIND.space && folder && typeof tg.linked !== "boolean")
      cx.spawn(async (taskCx) => {
        this.git = await classifyCheckout(folder, tg.machine ?? space?.machine ?? null).catch(
          () => null,
        );
        taskCx.notify();
      });
  }

  choose(it: Row | undefined, cx: Context): void {
    const p = menuProps();
    if (!it || it[2]?.disabled) return;
    const [, command, args] = it;
    const isOrca = command.startsWith(ORCA_PREFIX);
    const action = (isOrca ? ORCA_ACTIONS : HOST_ACTIONS).get(command);
    if (action) action(args, { p, cx, command });
    else if (!isOrca) run(command, args);
    dismiss(p);
  }

  handleKeyDown(e: KeyEvent, cx: Context, list: Row[]): void {
    if (e.key === "down") this.at = (this.at + 1) % list.length;
    else if (e.key === "up") this.at = (this.at + list.length - 1) % list.length;
    else if (e.key === "home") this.at = 0;
    else if (e.key === "end") this.at = list.length - 1;
    else if (e.key === "enter" || e.key === "space") this.choose(list[this.at], cx);
    else if (e.key === "escape") dismiss(menuProps());
    else return;
    cx.notify();
  }

  row(p: MenuProps | undefined, list: Row[], i: number, look: Look): NativeElement {
    const { t, zoomed, bad } = look;
    const it = list[i];
    const off = Boolean(it[2]?.disabled);
    const red = !off && isDestructive(p, it);
    const current = i === this.at && !off;
    const warn = closeRow(p, it) && current;
    const inset = INSET_COMMANDS.includes(it[1]);
    const accent = red || warn;
    return v_flex()
      .when(section(p, list, i), (el: NativeElement) =>
        el.child(
          div()
            .mx(CONTEXT_MENU__ROW_HORIZONTAL_PADDING_PX)
            .my(CONTEXT_MENU__SEPARATOR_MARGIN_Y_PX)
            .h(1)
            .bg(t.border),
        ),
      )
      .child(
        h_flex()
          .id(`${CONTEXT_MENU__COMMAND_ID_PREFIX}${itemIdentity(it[1], it[2], p?.target)}`)

          .h(
            p?.tab === CONTEXT_MENU__TARGET_KIND.tab
              ? CONTEXT_MENU__TAB_ROW_HEIGHT_PX
              : CONTEXT_MENU__ROW_HEIGHT_PX,
          )
          .px(CONTEXT_MENU__ROW_HORIZONTAL_PADDING_PX)
          .when(inset, (el: NativeElement) => el.pl(CONTEXT_MENU__ROW_INSET_LEFT_PX))
          .gap(CONTEXT_MENU__ROW_GAP_PX)
          .rounded(CONTEXT_MENU__ROW_RADIUS_PX)
          .items_center()
          .justify_between()
          .line_height("16px")

          .whitespace_nowrap()
          .text_color(rowColor(accent, off, look))

          .when(current, (el: NativeElement) => el.bg(accent ? `${bad}1a` : t.selected))
          .on_hover((hovered: boolean, cx: Context) => {
            if (hovered && !off && this.at !== i) {
              this.at = i;
              cx.notify();
            }
          })
          .on_click((_e: ClickEvent, cx: Context) => this.choose(it, cx))
          .when(!inset, (el: NativeElement) =>
            el.child(
              svg(menuIcon(it, zoomed))
                .size(CONTEXT_MENU__ICON_SIZE_PX)
                .flex_none()
                .text_color(accent ? bad : t.muted),
            ),
          )
          .child(div().flex_1().min_w(0).truncate().child(it[0]))

          .child(shortcutElement(p, it, t.muted)),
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
    return v_flex()
      .id(CONTEXT_MENU__ROOT_ID)
      .track_focus(this.handle)
      .w_full()
      .min_h(0)

      .p(CONTEXT_MENU__ROOT_PADDING_PX)
      .bg(t.popover)
      .text_size(CONTEXT_MENU__ROOT_TEXT_SIZE_PX)
      .on_key_down((e: KeyEvent, cx: Context) => this.handleKeyDown(e, cx, list))
      .children([
        ...(p?.tab === CONTEXT_MENU__TARGET_KIND.space && p?.multi
          ? [
              div()
                .px(CONTEXT_MENU__SECTION_LABEL_PADDING_PX.x)
                .pt(CONTEXT_MENU__SECTION_LABEL_PADDING_PX.top)
                .pb(CONTEXT_MENU__SECTION_LABEL_PADDING_PX.bottom)
                .text_size(CONTEXT_MENU__SECTION_LABEL_TEXT_SIZE_PX)
                .font_semibold()
                .text_color(t.muted)
                .child("Workspace"),
            ]
          : []),
        ...(p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? [contextHeader(p, t)] : []),
        ...list.map((_it, i) => this.row(p, list, i, look)),
      ]);
  }
}

const SHARED_ASSET_PATHS: Record<string, string> = Object.freeze({
  "mods/orca-context-menu/bell.svg": "mods/orca-assets/bell--orca-context-menu.svg",
  "mods/orca-context-menu/git-branch-plus.svg":
    "mods/orca-assets/git-branch-plus--orca-context-menu.svg",
  "mods/orca-context-menu/minimize-2.svg": "mods/orca-assets/minimize-2--orca-context-menu.svg",
  "mods/orca-context-menu/panel-right-close.svg":
    "mods/orca-assets/panel-right-close--orca-context-menu.svg",
  "mods/orca-context-menu/pencil.svg": "mods/orca-assets/pencil--orca-context-menu.svg",
  "mods/orca-context-menu/plus.svg": "mods/orca-assets/plus--orca-agent-flyout.svg",
  "mods/orca-context-menu/rotate-ccw.svg": "mods/orca-assets/rotate-ccw--orca-context-menu.svg",
  "mods/orca-context-menu/workflow.svg": "mods/orca-assets/workflow--orca-context-menu.svg",
  "mods/orca-context-menu/x.svg": "mods/orca-assets/x--orca-context-menu.svg",
});
function sharedAsset(path: string): string {
  return SHARED_ASSET_PATHS[path] ?? `mods/orca-assets/${path.slice(path.lastIndexOf("/") + 1)}`;
}
