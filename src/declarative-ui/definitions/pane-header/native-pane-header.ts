import {
  MOD__ORCA_CONTEXT_MENU_ID,
  MOD__ORCA_PANE_HEADER_ID,
} from "../../../config/definitions/mod-ids.js";
import {
  PANE_HEADER__CLOSE_PANE_ID_PREFIX,
  PANE_HEADER__CLOSE_PANE_TITLE_ID_PREFIX,
  PANE_HEADER__CLOSE_TAB_FROM_PANE_ID_PREFIX,
  PANE_HEADER__CLOSE_TAB_FROM_PANE_TITLE_ID_PREFIX,
  PANE_HEADER__OPEN_PANE_ACTIONS_BUTTON_ID_PREFIX,
  PANE_HEADER__OPEN_PANE_COMMANDS_ID_PREFIX,
  PANE_HEADER__ROOT_ID_PREFIX,
  PANE_HEADER__SPLIT_PANE_DOWN_ID_PREFIX,
  PANE_HEADER__SPLIT_PANE_RIGHT_FROM_TITLE_ID_PREFIX,
  PANE_HEADER__SPLIT_PANE_RIGHT_ID_PREFIX,
} from "../../../config/definitions/ui-ids/pane-header-ids.js";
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
import { h_flex } from "gpui-base";
import {
  panes,
  props,
  openOverlay,
  closeOverlay,
  spaces,
  terminals,
  theme,
  type OverlaySpec,
  type PaneInfo,
} from "herdr";
import { IconButton } from "../../extensions/icon-button.js";
import {
  agentGroupMembershipOf,
  agentGroupMembers,
  agentGroupSignature,
  paneAddressOf,
  paneIsGone,
  type AgentGroupMembership,
  type TerminalInfo,
} from "../../../composables/agent-group/agent-group-membership.js";
import { PaneDrag } from "../../../composables/pane-header/pane-drag.js";
import { closePaneOrTab, focusPane, splitPane } from "../../../services/panes/pane-actions.js";
import { focusLiveAgent } from "../../../services/agent-sessions/live-agent-discovery.js";
import { agentGroupCard, agentGroupChip } from "./agent-group-card.js";
import { ASSET_DIR, type StatusPalette } from "./status.js";
import { themeColor } from "../../extensions/theme-color.js";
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
  PANE_HEADER__AGENT_GROUP_POPUP_WIDTH_PX,
  PANE_HEADER__CLOSE_BUTTON_ICON_SIZE_PX,
  PANE_HEADER__CLOSE_BUTTON_RADIUS_PX,
  PANE_HEADER__CLOSE_BUTTON_SIZE_PX,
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
  PANE_HEADER__TEXT_SIZE_PX,
  PANE_HEADER__TITLE_CLOSE_ICON_SIZE_PX,
  PANE_HEADER__TITLE_CLOSE_RADIUS_PX,
  PANE_HEADER__TITLE_CLOSE_SIZE_PX,
  PANE_HEADER__TITLE_CONTENT_GAP_PX,
  PANE_HEADER__TITLE_GAP_PX,
  PANE_HEADER__TITLE_HEIGHT_PX,
  PANE_HEADER__TITLE_HORIZONTAL_PADDING_PX,
  PANE_HEADER__TITLE_MAX_WIDTH_PX,
  PANE_HEADER__TITLE_RADIUS_PX,
  PANE_HEADER__TITLE_TEXT_SIZE_PX,
} from "../../../config/ui-settings/pane-header.js";
import { PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS } from "../../../config/system-settings/pane-header-policy.js";
import { PRODUCT_ASSET_PREFIX__PANE_HEADER } from "../../../config/definitions/product-assets.js";

const PANE_HEADER_DIR = PRODUCT_ASSET_PREFIX__PANE_HEADER;
const POPUP = "popup";
const BUTTON_ROLE = "button";
const SPLIT_RIGHT_LABEL = "Split terminal right";
const MOUSE = { left: "left", right: "right" } as const;
const PANE_HEADER_MOD = MOD__ORCA_PANE_HEADER_ID;
const CONTEXT_MENU_MOD = MOD__ORCA_CONTEXT_MENU_ID;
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
const AGENT_GROUP_PALETTE = {
  ghost: PALETTE.ghost,
  chip: PALETTE.chip,
  muted: PALETTE.muted,
  white: PALETTE.white,
  rowHover: PALETTE.agentGroupRowHover,
} as const;
const paneHeaderIcon = (name: string): string => `${ASSET_DIR}${name}--${MOD__ORCA_PANE_HEADER_ID}.svg`;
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
type IconStyle = { id: string; size: Length; radius: AbsoluteLength; icon: Length };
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

const paneMenu = (pane: string, terminal: string | null): OverlaySpec => ({
  mod: CONTEXT_MENU_MOD,
  kind: POPUP,
  width: PANE_HEADER__MENU_WIDTH_PX,
  props: { tab: "pane", target: { pane, terminal } },
});

const terminalList = (): TerminalInfo[] => terminals() as unknown as TerminalInfo[];

export default class Pane extends View {
  timers: Task[] = [];
  isHovered = false;
  drag = new PaneDrag();

  agentGroup: AgentGroupMembership = { managing: [], managedBy: null };
  agentGroupSeen = "";

  init(_props: unknown, cx: AsyncContext): void {
    this.isHovered = false;
    this.drag.reset();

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
    return paneAddressOf(panes(), this.agentGroupPaneId());
  }

  agentGroupPaneGone(): boolean {
    return paneIsGone(panes(), spaces(), this.agentGroupPaneId());
  }

  me(): PaneInfo | undefined {
    return panes().find((p) => p.pane === paneProps().pane);
  }

  endPaneDrag(pos: Point, pane: string, terminal: string | null, cx: Context): void {
    if (this.drag.end(pos, cx)) openOverlay(paneMenu(pane, terminal));
  }

  openPaneMenu(pane: string, terminal: string | null): void {
    focusPane(pane);
    openOverlay(paneMenu(pane, terminal));
  }

  button(id: string, label: string, icon: string, action: (cx: Context) => void): NativeElement {
    return IconButton(
      id,
      label,
      svg(sharedAsset(`${PANE_HEADER_DIR}${icon}.svg`)).size(PANE_HEADER__ICON_SIZE_PX),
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
          action(cx);
        },
      },
    );
  }

  agentGroupChipFor(pane: string): NativeElement {
    return agentGroupChip({
      pane,
      agentGroup: this.agentGroup,
      t: themeColors(),
      palette: AGENT_GROUP_PALETTE,
      onOpen: () =>
        openOverlay({
          mod: PANE_HEADER_MOD,
          kind: POPUP,
          width: PANE_HEADER__AGENT_GROUP_POPUP_WIDTH_PX,
          props: { pane },
        }),
    });
  }

  agentGroupOverlay(): NativeElement {
    if (this.agentGroupPaneGone()) {
      const overlay = paneProps().overlay;
      if (overlay) closeOverlay(overlay);
      return div();
    }
    return agentGroupCard({
      agentGroup: this.agentGroup,
      t: themeColors(),
      palette: AGENT_GROUP_PALETTE,
      onSelectMember: (address) => {
        focusLiveAgent(address);
        const overlay = paneProps().overlay;
        if (overlay) closeOverlay(overlay);
      },
    });
  }

  close(): void {
    for (const timer of this.timers) timer.cancel();
    this.drag.cancel();
  }

  render(_cx: Context): NativeElement {
    if (paneProps().overlay) return this.agentGroupOverlay();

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
      .on_hover((isHovered, hoverCx) => {
        this.isHovered = isHovered;
        hoverCx.notify();
      })
      .on_click(() => focusPane(pane))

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
    { id, size, radius, icon }: IconStyle,
  ): NativeElement {
    const label = paneCount > 1 ? "Close pane" : "Close tab";
    return IconButton(id, label, svg(ICON.close).size(icon), {
      t: themeColors(),
      size,
      radius,
      tooltip: label,
      color: PALETTE.faint,
      hoverBg: PALETTE.ghost,
      hoverFg: PALETTE.danger,
      onActivate: (_e, clickCx) => {
        clickCx.stop_propagation();
        closePaneOrTab(p.pane, p.tab, paneCount);
      },
    });
  }

  titleCloseButton(p: PaneInfo, paneCount: number): NativeElement {
    return this.closeButton(p, paneCount, {
      id: `${paneCount > 1 ? PANE_HEADER__CLOSE_PANE_TITLE_ID_PREFIX : PANE_HEADER__CLOSE_TAB_FROM_PANE_TITLE_ID_PREFIX}${p.pane}`,
      size: PANE_HEADER__TITLE_CLOSE_SIZE_PX,
      radius: PANE_HEADER__TITLE_CLOSE_RADIUS_PX,
      icon: PANE_HEADER__TITLE_CLOSE_ICON_SIZE_PX,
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
            splitPane(p.pane, "right");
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
        this.drag.start(e.position, pane, p.terminal, downCx);
      })
      .on_mouse_up(MOUSE.left, (e, upCx) => {
        if (this.drag.isDragging) {
          upCx.stop_propagation();
          this.endPaneDrag(e.position, pane, p.terminal, upCx);
        } else {
          this.drag.abandon();
        }
      })
      .on_mouse_down(MOUSE.right, (_e, downCx) => {
        downCx.stop_propagation();
        this.openPaneMenu(pane, p.terminal);
      })
      .when(this.isHovered && paneCount > 1, (el) => el.child(this.gripDots()));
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
        el.child(this.agentGroupChipFor(pane)),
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
          () => splitPane(pane, "right"),
        ),
      )
      .child(
        this.button(
          `${PANE_HEADER__SPLIT_PANE_DOWN_ID_PREFIX}${pane}`,
          "Split terminal down",
          "split-down",
          () => splitPane(pane, "down"),
        ),
      )

      .child(
        this.closeButton(p, paneCount, {
          id: `${paneCount > 1 ? PANE_HEADER__CLOSE_PANE_ID_PREFIX : PANE_HEADER__CLOSE_TAB_FROM_PANE_ID_PREFIX}${pane}`,
          size: PANE_HEADER__CLOSE_BUTTON_SIZE_PX,
          radius: PANE_HEADER__CLOSE_BUTTON_RADIUS_PX,
          icon: PANE_HEADER__CLOSE_BUTTON_ICON_SIZE_PX,
        }),
      );
  }
}

const SHARED_ASSET_PATHS: Readonly<Record<string, string>> = Object.freeze({
  [`${PANE_HEADER_DIR}close.svg`]: paneHeaderIcon("close"),
  [`${PANE_HEADER_DIR}ellipsis.svg`]: paneHeaderIcon("ellipsis"),
  [`${PANE_HEADER_DIR}plus.svg`]: paneHeaderIcon("plus"),
  [`${PANE_HEADER_DIR}workflow.svg`]: paneHeaderIcon("workflow"),
  [`${PANE_HEADER_DIR}x.svg`]: paneHeaderIcon("x"),
});
function sharedAsset(path: string): string {
  return SHARED_ASSET_PATHS[path] ?? `${ASSET_DIR}${path.slice(path.lastIndexOf("/") + 1)}`;
}
