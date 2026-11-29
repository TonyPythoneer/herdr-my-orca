import {
  PANE_HEADER__CLOSE_PANE_ID_PREFIX,
  PANE_HEADER__CLOSE_PANE_TITLE_ID_PREFIX,
  PANE_HEADER__CLOSE_TAB_FROM_PANE_ID_PREFIX,
  PANE_HEADER__OPEN_PANE_ACTIONS_BUTTON_ID_PREFIX,
  PANE_HEADER__OPEN_PANE_COMMANDS_ID_PREFIX,
  PANE_HEADER__ROOT_ID_PREFIX,
  PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX,
  PANE_HEADER__SPLIT_PANE_DOWN_ID_PREFIX,
  PANE_HEADER__SPLIT_PANE_RIGHT_FROM_TITLE_ID_PREFIX,
  PANE_HEADER__SPLIT_PANE_RIGHT_ID_PREFIX,
} from "../../config/definitions/ui-ids/pane-header-ids.js";
import {
  PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX,
  PANE_AGENT_GROUP__POPUP_ID,
} from "../../config/definitions/ui-ids/pane-agent-group-ids.js";
import {
  View,
  div,
  svg,
  type AbsoluteLength,
  type AsyncContext,
  type ClickEvent,
  type Color,
  type Context,
  type Length,
  type NativeElement,
  type Point,
  type Task,
} from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import {
  panes,
  props,
  run,
  openOverlay,
  closeOverlay,
  spaces,
  setShared,
  settings,
  terminals,
  theme,
  type OverlaySpec,
  type PaneInfo,
} from "herdr";
import { IconButton } from "../../primitives/icon-button.js";
import {
  agentGroupMembershipOf,
  agentGroupSections,
  agentGroupMembers,
  agentGroupSignature,
  type AgentGroupMembership,
  type AgentGroupStatus,
  type TerminalInfo,
} from "../../composables/agent-group/agent-group-membership.js";
import { ASSET_DIR, statusMark, agentMark, type StatusPalette } from "./status.js";
import { themeColor } from "../../primitives/theme-color.js";
import {
  PANE_HEADER__ACTION_ACTIVE_OPACITY,
  PANE_HEADER__ACTION_BUTTON_RADIUS_PX,
  PANE_HEADER__ACTION_BUTTON_SIZE_PX,
  PANE_HEADER__ACTION_CLUSTER_GAP_PX,
  PANE_HEADER__ACTION_INACTIVE_OPACITY,
  PANE_HEADER__BORDER_WIDTH_PX,
  PANE_HEADER__BREADCRUMB_TEXT_SIZE_PX,
  PANE_HEADER__COMMAND_BUTTON_GAP_PX,
  PANE_HEADER__COMMAND_BUTTON_HEIGHT_PX,
  PANE_HEADER__COMMAND_BUTTON_HORIZONTAL_PADDING_PX,
  PANE_HEADER__COMMAND_BUTTON_RADIUS_PX,
  PANE_HEADER__COMMAND_ICON_TEXT_SIZE_PX,
  PANE_HEADER__COMMAND_LABEL_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_CARD_HEADER_HEIGHT_PX,
  PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_CARD_TITLE_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_CHIP_GAP_PX,
  PANE_HEADER__AGENT_GROUP_CHIP_HEIGHT_PX,
  PANE_HEADER__AGENT_GROUP_CHIP_HORIZONTAL_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_CHIP_RADIUS_PX,
  PANE_HEADER__AGENT_GROUP_COUNT_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_MARK_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_OVERFLOW_MARGIN_PX,
  PANE_HEADER__AGENT_GROUP_OVERFLOW_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_POPUP_WIDTH_PX,
  PANE_HEADER__AGENT_GROUP_ROW_GAP_PX,
  PANE_HEADER__AGENT_GROUP_ROW_HEIGHT_PX,
  PANE_HEADER__AGENT_GROUP_ROW_LEFT_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_ROW_RIGHT_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_ROW_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_SECTION_GAP_PX,
  PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_SECTION_TOP_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_SLOT_OVERLAP_PX,
  PANE_HEADER__AGENT_GROUP_SLOT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_STACK_GAP_PX,
  PANE_HEADER__CLOSE_BUTTON_GLYPH_SIZE_PX,
  PANE_HEADER__CLOSE_BUTTON_RADIUS_PX,
  PANE_HEADER__CLOSE_BUTTON_SIZE_PX,
  PANE_HEADER__DRAG_START_DISTANCE_PX,
  PANE_HEADER__DRAG_STILL_TICK_COUNT,
  PANE_HEADER__AGENT_GROUP_STACK_VISIBLE_COUNT,
  PANE_HEADER__GRIP_COLUMN_COUNT,
  PANE_HEADER__GRIP_DOT_SIZE_PX,
  PANE_HEADER__GRIP_GAP_PX,
  PANE_HEADER__GRIP_ROW_COUNT,
  PANE_HEADER__HEIGHT_PX,
  PANE_HEADER__HORIZONTAL_PADDING_PX,
  PANE_HEADER__ICON_SIZE_PX,
  PANE_HEADER__INACTIVE_OPACITY,
  PANE_HEADER__MENU_WIDTH_PX,
  PANE_HEADER__SPLIT_BUTTON_RADIUS_PX,
  PANE_HEADER__SPLIT_BUTTON_SIZE_PX,
  PANE_HEADER__TAB_STRIP_HEIGHT_PX,
  PANE_HEADER__TEXT_SIZE_PX,
  PANE_HEADER__TITLE_CLOSE_GLYPH_SIZE_PX,
  PANE_HEADER__TITLE_CLOSE_RADIUS_PX,
  PANE_HEADER__TITLE_CLOSE_SIZE_PX,
  PANE_HEADER__TITLE_CONTENT_GAP_PX,
  PANE_HEADER__TITLE_GAP_PX,
  PANE_HEADER__TITLE_HEIGHT_PX,
  PANE_HEADER__TITLE_HORIZONTAL_PADDING_PX,
  PANE_HEADER__TITLE_MAX_WIDTH_PX,
  PANE_HEADER__TITLE_RADIUS_PX,
  PANE_HEADER__TITLE_TEXT_SIZE_PX,
} from "../../config/ui-settings/pane-header.js";
import {
  PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS,
  PANE_HEADER__DRAG_POLL_INTERVAL_MS,
} from "../../config/system-settings/pane-header-policy.js";

const pointerOf = (host: object): Point | null =>
  Reflect.apply(Reflect.get(host, "mouse_position"), host, []);

const GROUP_WORD: Record<AgentGroupStatus, string> = {
  blocked: "need you",
  working: "working",
  done: "done",
  idle: "idle",
};

const titleOf = (m: TerminalInfo): string =>
  m.title?.trim() || m.report?.app || m.program?.name || m.address;

const PANE_HEADER_DIR = "mods/orca-pane-header";
const POPUP = "popup";
const BUTTON_ROLE = "button";
const SPLIT_RIGHT_LABEL = "Split terminal right";
const MOUSE = { left: "left", right: "right" } as const;
const DIRECTION = { right: "right", down: "down" } as const;
const PANE_HEADER_MOD = "orca-pane-header";
const CONTEXT_MENU_MOD = "orca-context-menu";
const DRAG_STATE_KEY = "orca-header.pane-drag";
const ACTION_KEY = "orca-header.action";
const UNSPLIT_TO_TAB = "unsplit-to-tab";
const RUN = {
  focusPane: "pane.focus",
  splitPane: "pane.split",
  closePane: "pane.close",
  closeTab: "tab.close",
  focusAgent: "agent.focus",
} as const;
const PALETTE = {
  header: "#141416",
  focusedBorder: "#ffffff24",
  border: "#ffffff0f",
  titleFocused: "#222226",
  title: "#19191c",
  titleBorder: "#ffffff0d",
  caret: "#8a8a93",
  faint: "#ffffff4d",
  soft: "#ffffffcc",
  ghost: "#ffffff14",
  chip: "#ffffff0a",
  white: "#ffffff",
  muted: "#a1a1aa",
  danger: "#ef4444",
  grip: "#ffffff66",
  agentGroupRowHover: "#4040402e",
} as const;
const paneHeaderIcon = (name: string): string => `${ASSET_DIR}/${name}--orca-pane-header.svg`;
const ICON = {
  workflow: paneHeaderIcon("workflow"),
  close: paneHeaderIcon("x"),
  plus: paneHeaderIcon("plus"),
};

type PaneProps = { pane?: string; overlay?: string };
type PaneTheme = StatusPalette & {
  surface: Color;
  background: Color;
  foreground: Color;
  border: Color;
  hover: Color;
  dim: Color;
  muted: Color;
};
type DragStart = { x: number; y: number; pane: string; terminal: string | null; time: number };
type IconStyle = { id: string; size: Length; radius: AbsoluteLength; glyph: Length };
const paneProps = (): PaneProps => props() ?? {};
const themeColors = (): PaneTheme => {
  const t = theme();
  return {
    blocked: themeColor(t.blocked),
    working: themeColor(t.working),
    done: themeColor(t.done),
    idle: themeColor(t.idle),
    surface: themeColor(t.surface),
    background: themeColor(t.background),
    foreground: themeColor(t.foreground),
    border: themeColor(t.border),
    hover: themeColor(t.hover),
    dim: themeColor(t.dim),
    muted: themeColor(t.muted),
  };
};
const zoomLevel = (): number => Number(settings().zoom || 1);

function cancelQuietly(timer: Task): void {
  try {
    timer.cancel();
  } catch {}
}

function pointerAt(): Point | null;
function pointerAt(fallback: Point): Point;
function pointerAt(fallback: Point | null = null): Point | null {
  return typeof window !== "undefined" ? pointerOf(window) : fallback;
}
const stripBottom = (): number => PANE_HEADER__TAB_STRIP_HEIGHT_PX * zoomLevel();
const paneMenu = (pane: string, terminal: string | null): OverlaySpec => ({
  mod: CONTEXT_MENU_MOD,
  kind: POPUP,
  width: PANE_HEADER__MENU_WIDTH_PX,
  props: { tab: "pane", target: { pane, terminal } },
});

const terminalList = (): TerminalInfo[] => terminals() as unknown as TerminalInfo[];

export default class Pane extends View {
  timers: Task[] = [];
  hovered = false;
  dragStart: DragStart | null = null;
  isDragging = false;
  pollTimer: Task | null = null;
  lastPos: Point | null = null;
  still = 0;

  agentGroup: AgentGroupMembership = { managing: [], managedBy: null };
  agentGroupSeen = "";

  init(_props: unknown, cx: AsyncContext): void {
    this.hovered = false;
    this.dragStart = null;
    this.isDragging = false;
    this.pollTimer = null;
    this.lastPos = null;
    this.still = 0;

    this.agentGroup = { managing: [], managedBy: null };
    this.agentGroupSeen = "";
    const read = (): void => {
      this.agentGroup = agentGroupMembershipOf(terminalList(), this.agentGroupAddress());
    };
    read();
    this.agentGroupSeen = agentGroupSignature(this.agentGroup);
    this.timers.push(
      cx.timer.every(PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS, (tickCx) => {
        const before = this.agentGroupSeen;
        read();
        this.agentGroupSeen = agentGroupSignature(this.agentGroup);
        if (this.agentGroupSeen !== before) tickCx.notify();
      }),
    );

    if (paneProps().overlay) {
      this.timers.push(
        cx.timer.every(PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS, () => {
          const overlay = paneProps().overlay;
          if (this.agentGroupPaneGone() && overlay) closeOverlay(overlay);
        }),
      );
    }
  }

  agentGroupPaneId(): string | undefined {
    return paneProps().pane ?? panes().find((x) => x.focused)?.pane;
  }

  agentGroupAddress(): string | null {
    return panes().find((x) => x.pane === this.agentGroupPaneId())?.terminal ?? null;
  }

  agentGroupPaneGone(): boolean {
    const p = panes().find((x) => x.pane === this.agentGroupPaneId());
    if (!p) return true;
    const space = spaces().find((s) => s.tabs.some((t) => t.id === p.tab));
    return !space?.tabs.find((t) => t.id === p.tab)?.active;
  }

  me(): PaneInfo | undefined {
    return panes().find((p) => p.pane === paneProps().pane);
  }

  startPaneDrag(pos: Point, pane: string, terminal: string | null, cx: AsyncContext): void {
    this.dragStart = {
      x: pos.x,
      y: pos.y,
      pane,
      terminal,
      time: Date.now(),
    };
    this.isDragging = false;
    this.still = 0;
    this.lastPos = { x: pos.x, y: pos.y };
    this.stopPollTimer();
    this.pollTimer = cx.timer.every(PANE_HEADER__DRAG_POLL_INTERVAL_MS, (tickCx) =>
      this.pollPaneDrag(tickCx),
    );
  }

  stopPollTimer(): void {
    if (!this.pollTimer) return;
    cancelQuietly(this.pollTimer);
    this.pollTimer = null;
  }

  pollPaneDrag(cx: Context): void {
    if (!this.dragStart) {
      this.stopPollTimer();
      return;
    }
    const at = pointerAt();
    if (!at) return;
    const dist = Math.hypot(at.x - this.dragStart.x, at.y - this.dragStart.y);
    if (!this.isDragging && dist >= PANE_HEADER__DRAG_START_DISTANCE_PX) this.isDragging = true;
    if (!this.isDragging) return;

    setShared(DRAG_STATE_KEY, {
      active: true,
      pane: this.dragStart.pane,
      terminal: this.dragStart.terminal,
      x: at.x,
      y: at.y,
      inTabStrip: at.y <= stripBottom(),
    });

    const moved = !this.lastPos || this.lastPos.x !== at.x || this.lastPos.y !== at.y;
    this.lastPos = { x: at.x, y: at.y };
    this.still = moved ? 0 : (this.still ?? 0) + 1;

    if (this.still >= PANE_HEADER__DRAG_STILL_TICK_COUNT) this.finishPaneDrag(at, cx);
  }

  finishPaneDrag(at: Point, cx: Context): void {
    const drag = this.dragStart;
    this.dragStart = null;
    this.isDragging = false;
    this.still = 0;
    this.lastPos = null;
    this.stopPollTimer();
    setShared(DRAG_STATE_KEY, null);

    if (!drag) return;

    if (at.y <= stripBottom()) {
      setShared(ACTION_KEY, {
        kind: UNSPLIT_TO_TAB,
        terminal: drag.terminal,
        pane: drag.pane,
        dropX: at.x,
      });
      cx.notify();
    }
  }

  endPaneDrag(pos: Point, pane: string, terminal: string | null, cx: Context): void {
    if (!this.dragStart) return;
    const wasDragging = this.isDragging;
    this.finishPaneDrag(pointerAt(pos), cx);

    if (!wasDragging) openOverlay(paneMenu(pane, terminal));
  }

  openPaneMenu(pane: string, terminal: string | null): void {
    run(RUN.focusPane, { pane });
    openOverlay(paneMenu(pane, terminal));
  }

  button(
    id: string,
    label: string,
    icon: string,
    action: string | ((cx: Context) => void),
    args?: Record<string, unknown>,
  ): NativeElement {
    return IconButton(
      id,
      label,
      svg(sharedAsset(`${PANE_HEADER_DIR}/${icon}.svg`)).size(PANE_HEADER__ICON_SIZE_PX),
      {
        t: themeColors(),
        size: PANE_HEADER__ACTION_BUTTON_SIZE_PX,
        radius: PANE_HEADER__ACTION_BUTTON_RADIUS_PX,
        tooltip: label,
        color: PALETTE.faint,
        hoverBg: null,
        hoverFg: PALETTE.soft,
        onActivate: (_e: ClickEvent, cx: Context) => {
          cx.stop_propagation();
          if (typeof action === "function") action(cx);
          else run(action, args);
        },
      },
    );
  }

  agentGroupChip(pane: string, t: PaneTheme): NativeElement {
    const groups = agentGroupSections(this.agentGroup);
    const label = groups.map((g) => `${g.members.length} ${GROUP_WORD[g.status]}`).join(", ");
    return h_flex()
      .id(`${PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX}${pane}`)
      .h(PANE_HEADER__AGENT_GROUP_CHIP_HEIGHT_PX)
      .px(PANE_HEADER__AGENT_GROUP_CHIP_HORIZONTAL_PADDING_PX)
      .gap(PANE_HEADER__AGENT_GROUP_CHIP_GAP_PX)
      .items_center()
      .flex_none()
      .rounded(PANE_HEADER__AGENT_GROUP_CHIP_RADIUS_PX)
      .border_1()
      .border_color(PALETTE.ghost)
      .bg(PALETTE.chip)
      .text_color(PALETTE.muted)
      .hover((s) => s.bg(PALETTE.ghost).text_color(PALETTE.white))
      .cursor_pointer()
      .tooltip(`Orchestration: ${label}`)
      .role(BUTTON_ROLE)
      .accessibility_label(`Show orchestration: ${label}`)
      .on_click((_e, cx) => {
        cx.stop_propagation();
        openOverlay({
          mod: PANE_HEADER_MOD,
          kind: POPUP,
          width: PANE_HEADER__AGENT_GROUP_POPUP_WIDTH_PX,
          props: { pane },
        });
      })
      .child(svg(ICON.workflow).size(PANE_HEADER__ICON_SIZE_PX).flex_none())

      .when(this.agentGroup.managing.length > 0, (el) =>
        el.child(
          div()
            .text_size(PANE_HEADER__AGENT_GROUP_COUNT_TEXT_SIZE_PX)
            .child(String(this.agentGroup.managing.length)),
        ),
      )
      .children(
        groups.map((g) =>
          h_flex()
            .gap(PANE_HEADER__AGENT_GROUP_STACK_GAP_PX)
            .items_center()
            .flex_none()
            .child(statusMark(g.status, PANE_HEADER__ICON_SIZE_PX, t))
            .child(this.agentStack(g.members, t)),
        ),
      );
  }

  agentStack(members: TerminalInfo[], t: PaneTheme): NativeElement {
    const shown = members.slice(0, PANE_HEADER__AGENT_GROUP_STACK_VISIBLE_COUNT);
    return h_flex()
      .items_center()
      .flex_none()
      .children(
        shown.map((m, i) => {
          const mark = agentMark(m, PANE_HEADER__AGENT_GROUP_MARK_SIZE_PX, t);
          const slot = div()
            .size(PANE_HEADER__AGENT_GROUP_SLOT_SIZE_PX)
            .rounded_full()
            .flex()
            .items_center()
            .justify_center()
            .bg(t.surface)
            .when(i > 0, (el) => el.ml(-PANE_HEADER__AGENT_GROUP_SLOT_OVERLAP_PX));
          return mark ? slot.child(mark) : slot;
        }),
      )
      .when(members.length > shown.length, (el) =>
        el.child(
          div()
            .ml(PANE_HEADER__AGENT_GROUP_OVERFLOW_MARGIN_PX)
            .text_size(PANE_HEADER__AGENT_GROUP_OVERFLOW_TEXT_SIZE_PX)
            .text_color(t.muted)
            .child(`+${members.length - shown.length}`),
        ),
      );
  }

  agentGroupCardHeading(t: PaneTheme): NativeElement {
    return h_flex()
      .h(PANE_HEADER__AGENT_GROUP_CARD_HEADER_HEIGHT_PX)
      .flex_none()
      .px(PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX)
      .items_center()
      .border_b(PANE_HEADER__BORDER_WIDTH_PX)
      .border_color(t.border)
      .child(
        div()
          .text_size(PANE_HEADER__AGENT_GROUP_CARD_TITLE_TEXT_SIZE_PX)
          .font_medium()
          .child("Orchestration"),
      );
  }

  agentGroupCard(): NativeElement {
    if (this.agentGroupPaneGone()) {
      const overlay = paneProps().overlay;
      if (overlay) closeOverlay(overlay);
      return div();
    }
    const t = themeColors();
    const agentGroup = this.agentGroup;
    const allSections: Array<[string, TerminalInfo[]]> = [
      ["Managing", agentGroup.managing],
      ["Managed by", agentGroup.managedBy ? [agentGroup.managedBy] : []],
    ];
    const sections = allSections.filter(([, rows]) => rows.length > 0);

    return v_flex()
      .id(PANE_AGENT_GROUP__POPUP_ID)
      .w_full()
      .bg(t.surface)
      .text_color(t.foreground)
      .child(this.agentGroupCardHeading(t))
      .children(
        sections.map(([title, rows]) =>
          v_flex()
            .pt(PANE_HEADER__AGENT_GROUP_SECTION_TOP_PADDING_PX)
            .pb(PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX)
            .child(
              h_flex()
                .px(PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX)
                .pb(PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX)
                .gap(PANE_HEADER__AGENT_GROUP_SECTION_GAP_PX)
                .items_center()
                .child(
                  div()
                    .text_size(PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX)
                    .font_semibold()
                    .text_color(t.muted)
                    .child(title.toUpperCase()),
                )
                .child(
                  div()
                    .text_size(PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX)
                    .font_semibold()
                    .text_color(t.muted)
                    .child(String(rows.length)),
                ),
            )
            .children(rows.map((m) => this.agentGroupRow(m, t))),
        ),
      );
  }

  agentGroupRow(m: TerminalInfo, t: PaneTheme): NativeElement {
    const mark = agentMark(m, PANE_HEADER__AGENT_GROUP_MARK_SIZE_PX, t);
    const row = h_flex()
      .id(`${PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX}${m.address}`)
      .h(PANE_HEADER__AGENT_GROUP_ROW_HEIGHT_PX)
      .w_full()
      .pl(PANE_HEADER__AGENT_GROUP_ROW_LEFT_PADDING_PX)
      .pr(PANE_HEADER__AGENT_GROUP_ROW_RIGHT_PADDING_PX)
      .gap(PANE_HEADER__AGENT_GROUP_ROW_GAP_PX)
      .items_center()
      .cursor_pointer()
      .hover((s) => s.bg(PALETTE.agentGroupRowHover))
      .role(BUTTON_ROLE)
      .accessibility_label(`${titleOf(m)} - ${m.status}`)
      .on_click((_e, cx) => {
        cx.stop_propagation();
        run(RUN.focusAgent, { terminal: m.address });
        const overlay = paneProps().overlay;
        if (overlay) closeOverlay(overlay);
      })
      .child(statusMark(m.status, PANE_HEADER__ICON_SIZE_PX, t));
    return (mark ? row.child(mark) : row).child(
      div()
        .min_w(0)
        .flex_1()
        .truncate()
        .text_size(PANE_HEADER__AGENT_GROUP_ROW_TEXT_SIZE_PX)
        .child(titleOf(m)),
    );
  }

  close(): void {
    for (const timer of [...this.timers, this.pollTimer]) timer?.cancel();
  }

  render(_cx: Context): NativeElement {
    if (paneProps().overlay) return this.agentGroupCard();

    const p = this.me();
    if (!p) return div();
    const pane = p.pane;
    const tab = spaces()
      .flatMap((s) => s.tabs)
      .find((t) => t.id === p.tab);
    const tabTitle = tab && tab.named ? tab.name : p.title;
    const isFocused = Boolean(p.focused);
    const paneCount = panes().filter((x) => x.tab === p.tab).length;

    return h_flex()
      .id(`${PANE_HEADER__ROOT_ID_PREFIX}${pane}`)
      .size_full()
      .h(PANE_HEADER__HEIGHT_PX)
      .px(PANE_HEADER__HORIZONTAL_PADDING_PX)
      .items_center()
      .relative()
      .bg(PALETTE.header)
      .border_b(PANE_HEADER__BORDER_WIDTH_PX)
      .border_color(isFocused ? PALETTE.focusedBorder : PALETTE.border)
      .when(!isFocused, (el) => el.opacity(PANE_HEADER__INACTIVE_OPACITY))
      .text_size(PANE_HEADER__TEXT_SIZE_PX)
      .font_family("JetBrains Mono")
      .on_hover((hovered, hoverCx) => {
        this.hovered = hovered;
        hoverCx.notify();
      })
      .on_click(() => run(RUN.focusPane, { pane }))

      .on_mouse_down(MOUSE.right, (_e, downCx) => {
        downCx.stop_propagation();
        this.openPaneMenu(pane, p.terminal);
      })

      .child(this.titleCluster(p, tabTitle, isFocused, paneCount))

      .child(this.dragHandle(p, paneCount))

      .child(this.actionCluster(p, isFocused, paneCount));
  }

  closeButton(
    p: PaneInfo,
    paneCount: number,
    { id, size, radius, glyph }: IconStyle,
  ): NativeElement {
    const label = paneCount > 1 ? "Close pane" : "Close tab";
    return IconButton(id, label, svg(ICON.close).size(glyph), {
      t: themeColors(),
      size,
      radius,
      tooltip: label,
      color: PALETTE.faint,
      hoverBg: PALETTE.ghost,
      hoverFg: PALETTE.danger,
      onActivate: (_e, clickCx) => {
        clickCx.stop_propagation();
        run(
          paneCount > 1 ? RUN.closePane : RUN.closeTab,
          paneCount > 1 ? { pane: p.pane } : { id: p.tab },
        );
      },
    });
  }

  titleCloseButton(p: PaneInfo, paneCount: number): NativeElement {
    return this.closeButton(p, paneCount, {
      id: `${PANE_HEADER__CLOSE_PANE_TITLE_ID_PREFIX}${p.pane}`,
      size: PANE_HEADER__TITLE_CLOSE_SIZE_PX,
      radius: PANE_HEADER__TITLE_CLOSE_RADIUS_PX,
      glyph: PANE_HEADER__TITLE_CLOSE_GLYPH_SIZE_PX,
    });
  }

  titleCluster(
    p: PaneInfo,
    tabTitle: string,
    isFocused: boolean,
    paneCount: number,
  ): NativeElement {
    return h_flex()
      .items_center()
      .gap(PANE_HEADER__TITLE_GAP_PX)
      .child(
        h_flex()
          .h(PANE_HEADER__TITLE_HEIGHT_PX)
          .px(PANE_HEADER__TITLE_HORIZONTAL_PADDING_PX)
          .gap(PANE_HEADER__TITLE_CONTENT_GAP_PX)
          .items_center()
          .rounded(PANE_HEADER__TITLE_RADIUS_PX)
          .bg(isFocused ? PALETTE.titleFocused : PALETTE.title)
          .border_1()
          .border_color(isFocused ? PALETTE.focusedBorder : PALETTE.titleBorder)
          .cursor_pointer()
          .child(
            div()
              .text_size(PANE_HEADER__BREADCRUMB_TEXT_SIZE_PX)
              .text_color(PALETTE.caret)
              .child(">"),
          )
          .child(
            div()
              .max_w(PANE_HEADER__TITLE_MAX_WIDTH_PX)
              .truncate()
              .text_size(PANE_HEADER__TITLE_TEXT_SIZE_PX)
              .font_medium()
              .text_color(isFocused ? PALETTE.white : PALETTE.muted)
              .child(tabTitle || "terminal"),
          )
          .child(this.titleCloseButton(p, paneCount)),
      )
      .child(
        div()
          .id(`${PANE_HEADER__SPLIT_PANE_RIGHT_FROM_TITLE_ID_PREFIX}${p.pane}`)
          .size(PANE_HEADER__SPLIT_BUTTON_SIZE_PX)
          .flex()
          .items_center()
          .justify_center()
          .rounded(PANE_HEADER__SPLIT_BUTTON_RADIUS_PX)
          .text_color(PALETTE.faint)
          .hover((s) => s.text_color(PALETTE.soft).bg(PALETTE.ghost))
          .tooltip(SPLIT_RIGHT_LABEL)
          .role(BUTTON_ROLE)
          .accessibility_label(SPLIT_RIGHT_LABEL)
          .on_click((_e, clickCx) => {
            clickCx.stop_propagation();
            run(RUN.splitPane, { direction: DIRECTION.right, pane: p.pane });
          })
          .child(svg(ICON.plus).size(PANE_HEADER__ICON_SIZE_PX)),
      );
  }

  gripDots(): NativeElement {
    return div()
      .flex()
      .flex_col()
      .gap(PANE_HEADER__GRIP_GAP_PX)
      .items_center()
      .children(
        Array.from({ length: PANE_HEADER__GRIP_ROW_COUNT }).map(() =>
          div()
            .flex()
            .gap(PANE_HEADER__GRIP_GAP_PX)
            .children(
              Array.from({ length: PANE_HEADER__GRIP_COLUMN_COUNT }).map(() =>
                div().size(PANE_HEADER__GRIP_DOT_SIZE_PX).rounded_full().bg(PALETTE.grip),
              ),
            ),
        ),
      );
  }

  dragHandle(p: PaneInfo, paneCount: number): NativeElement {
    const pane = p.pane;
    return div()
      .flex_1()
      .h_full()
      .flex()
      .items_center()
      .justify_center()
      .cursor_grab()
      .active((s) => s.cursor_grabbing())
      .on_mouse_down(MOUSE.left, (e, downCx) => {
        this.startPaneDrag(e.position, pane, p.terminal, downCx);
      })
      .on_mouse_up(MOUSE.left, (e, upCx) => {
        if (this.isDragging) {
          upCx.stop_propagation();
          this.endPaneDrag(e.position, pane, p.terminal, upCx);
        } else {
          this.dragStart = null;
          this.stopPollTimer();
        }
      })
      .on_mouse_down(MOUSE.right, (_e, downCx) => {
        downCx.stop_propagation();
        this.openPaneMenu(pane, p.terminal);
      })
      .when(this.hovered && paneCount > 1, (el) => el.child(this.gripDots()));
  }

  commandButton(p: PaneInfo, isFocused: boolean): NativeElement {
    return h_flex()
      .id(`${PANE_HEADER__OPEN_PANE_COMMANDS_ID_PREFIX}${p.pane}`)
      .h(PANE_HEADER__COMMAND_BUTTON_HEIGHT_PX)
      .px(PANE_HEADER__COMMAND_BUTTON_HORIZONTAL_PADDING_PX)
      .gap(PANE_HEADER__COMMAND_BUTTON_GAP_PX)
      .items_center()
      .rounded(PANE_HEADER__COMMAND_BUTTON_RADIUS_PX)
      .border_1()
      .border_color(PALETTE.ghost)
      .text_color(isFocused ? PALETTE.white : PALETTE.muted)
      .hover((s) => s.bg(PALETTE.ghost).text_color(PALETTE.white))
      .tooltip("Open pane commands")
      .role(BUTTON_ROLE)
      .accessibility_label("Open pane commands")
      .on_click((_e, clickCx) => {
        clickCx.stop_propagation();
        this.openPaneMenu(p.pane, p.terminal);
      })
      .child(
        div()
          .text_size(PANE_HEADER__COMMAND_ICON_TEXT_SIZE_PX)
          .text_color(PALETTE.muted)
          .child("▷"),
      )
      .child(
        div().text_size(PANE_HEADER__COMMAND_LABEL_TEXT_SIZE_PX).font_medium().child("Command"),
      );
  }

  actionCluster(p: PaneInfo, isFocused: boolean, paneCount: number): NativeElement {
    const pane = p.pane;
    return h_flex()
      .items_center()
      .gap(PANE_HEADER__ACTION_CLUSTER_GAP_PX)
      .when(!isFocused, (el) =>
        el
          .opacity(PANE_HEADER__ACTION_INACTIVE_OPACITY)
          .hover((s) => s.opacity(PANE_HEADER__ACTION_ACTIVE_OPACITY)),
      )

      .when(agentGroupMembers(this.agentGroup).length > 0, (el) =>
        el.child(this.agentGroupChip(pane, themeColors())),
      )

      .child(this.commandButton(p, isFocused))

      .child(
        this.button(
          `${PANE_HEADER__OPEN_PANE_ACTIONS_BUTTON_ID_PREFIX}${pane}`,
          "Pane actions",
          "ellipsis",
          () => this.openPaneMenu(pane, p.terminal),
        ),
      )

      .child(
        this.button(
          `${PANE_HEADER__SPLIT_PANE_RIGHT_ID_PREFIX}${pane}`,
          SPLIT_RIGHT_LABEL,
          "square-split-vertical",
          RUN.splitPane,
          {
            direction: DIRECTION.right,
            pane,
          },
        ),
      )
      .child(
        this.button(
          `${PANE_HEADER__SPLIT_PANE_DOWN_ID_PREFIX}${pane}`,
          "Split terminal down",
          "split-down",
          RUN.splitPane,
          {
            direction: DIRECTION.down,
            pane,
          },
        ),
      )

      .child(
        this.closeButton(p, paneCount, {
          id: `${paneCount > 1 ? PANE_HEADER__CLOSE_PANE_ID_PREFIX : PANE_HEADER__CLOSE_TAB_FROM_PANE_ID_PREFIX}${pane}`,
          size: PANE_HEADER__CLOSE_BUTTON_SIZE_PX,
          radius: PANE_HEADER__CLOSE_BUTTON_RADIUS_PX,
          glyph: PANE_HEADER__CLOSE_BUTTON_GLYPH_SIZE_PX,
        }),
      );
  }
}

const SHARED_ASSET_PATHS: Readonly<Record<string, string>> = Object.freeze({
  [`${PANE_HEADER_DIR}/close.svg`]: paneHeaderIcon("close"),
  [`${PANE_HEADER_DIR}/ellipsis.svg`]: paneHeaderIcon("ellipsis"),
  [`${PANE_HEADER_DIR}/plus.svg`]: paneHeaderIcon("plus"),
  [`${PANE_HEADER_DIR}/workflow.svg`]: paneHeaderIcon("workflow"),
  [`${PANE_HEADER_DIR}/x.svg`]: paneHeaderIcon("x"),
});
function sharedAsset(path: string): string {
  return SHARED_ASSET_PATHS[path] ?? `${ASSET_DIR}/${path.slice(path.lastIndexOf("/") + 1)}`;
}
