import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
} from "../../../config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { MOD__STATUS_PORTS_ID } from "../../../config/definitions/mod-ids.js";
import {
  BOTTOM_PORTS__BUTTON_BORDER_RADIUS_PX,
  BOTTOM_PORTS__BUTTON_COUNT_TEXT_SIZE_PX,
  BOTTOM_PORTS__BUTTON_GAP_PX,
  BOTTOM_PORTS__BUTTON_HORIZONTAL_PADDING_PX,
  BOTTOM_PORTS__BUTTON_ICON_SIZE_PX,
  BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS,
  BOTTOM_PORTS__BUTTON_VERTICAL_PADDING_PX,
  BOTTOM_PORTS__ROW_ACTION_BUTTON_BORDER_RADIUS_PX,
  BOTTOM_PORTS__ROW_ACTION_BUTTON_SIZE_PX,
  BOTTOM_PORTS__ROW_ACTION_ICON_SIZE_PX,
  BOTTOM_PORTS__PANEL_CLOSE_BUTTON_RADIUS_PX,
  BOTTOM_PORTS__PANEL_CLOSE_BUTTON_SIZE_PX,
  BOTTOM_PORTS__PANEL_CLOSE_BUTTON_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_COUNT_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_EMPTY_VERTICAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_ERROR_VERTICAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_EXTERNAL_EMPTY_VERTICAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_COUNT_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_GAP_PX,
  BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_HORIZONTAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_ICON_SIZE_PX,
  BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_LABEL_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_GROUP_ACTIONS_GAP_PX,
  BOTTOM_PORTS__PANEL_GROUP_COUNT_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_GROUP_GAP_PX,
  BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX,
  BOTTOM_PORTS__PANEL_GROUP_HORIZONTAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_GROUP_NAME_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_HEADER_ACTIONS_GAP_PX,
  BOTTOM_PORTS__PANEL_HEADER_GAP_PX,
  BOTTOM_PORTS__PANEL_HEADER_HORIZONTAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_HEADER_HEIGHT_PX,
  BOTTOM_PORTS__PANEL_MAX_BODY_HEIGHT_PX,
  BOTTOM_PORTS__PANEL_RADIUS_PX,
  BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_PORT_NUMBER_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_PORT_NUMBER_TOP_PADDING_PX,
  BOTTOM_PORTS__PANEL_PORT_NUMBER_WIDTH_PX,
  BOTTOM_PORTS__PANEL_ROW_ACTIONS_GAP_PX,
  BOTTOM_PORTS__PANEL_ROW_ACTIONS_HORIZONTAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_ROW_ACTIONS_RADIUS_PX,
  BOTTOM_PORTS__PANEL_ROW_ADDRESS_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_ROW_DETAIL_GAP_PX,
  BOTTOM_PORTS__PANEL_ROW_GAP_PX,
  BOTTOM_PORTS__PANEL_ROW_HEIGHT_PX,
  BOTTOM_PORTS__PANEL_ROW_HORIZONTAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_ROW_NAME_HEIGHT_PX,
  BOTTOM_PORTS__PANEL_ROW_NAME_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_ROW_RADIUS_PX,
  BOTTOM_PORTS__PANEL_ROW_VERTICAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_TITLE_GAP_PX,
  BOTTOM_PORTS__PANEL_TITLE_ICON_SIZE_PX,
  BOTTOM_PORTS__PANEL_TITLE_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_WIDTH_PX,
} from "../../../config/ui-settings/bottom-ports-layout.js";
import {
  BOTTOM_PORTS__CLOSE_BUTTON_ID,
  BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX,
  BOTTOM_PORTS__GO_TO_WORKTREE_BUTTON_ID_PREFIX,
  BOTTOM_PORTS__OPEN_PORT_BUTTON_ID_PREFIX,
  BOTTOM_PORTS__PORTS_BUTTON_ID,
  BOTTOM_PORTS__PORTS_LIST_ID,
  BOTTOM_PORTS__PORTS_POPOVER_ID,
  BOTTOM_PORTS__PORTS_TOOLTIP_ID,
  BOTTOM_PORTS__STOP_PORT_PROCESS_BUTTON_ID_PREFIX,
} from "../../../config/definitions/ui-ids/bottom-ports-ids.js";
import {
  PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID,
  PORTS__LIST_ITEM_ID_PREFIX,
} from "../../../config/definitions/ui-ids/ports-ids.js";
import {
  div,
  svg,
  type AsyncContext,
  type ClickEvent,
  type Color,
  type Context,
  type FocusHandle,
  type MouseButtonEvent,
  type NativeElement,
} from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { checking, closeOverlay, props, settings, shared, theme, window as appWindow } from "herdr";
import { run } from "../../../services/host-roles/core-routing.js";
import {
  cachePorts,
  cachedPorts,
  addressForPort,
  canStopPort,
  copyPortAddress,
  messageOf,
  openPortInBrowser,
  portsSignature,
  savePortsOverlay,
  savedPortsOverlay,
  scanPorts,
  sections,
  stopPortProcess,
  type Port,
} from "../../../services/ports/scan.js";
import { startPortRefresh } from "../../../composables/bottom-ports/port-refresh.js";
import { activeIconButtonStyle, IconButton } from "../../extensions/icon-button.js";
import { fadeColor, themeColor } from "../../extensions/theme-color.js";
import {
  footerPanelIsOpen,
  trackFooterPanel,
} from "../../../composables/bottom-status-bar/footer-panel-state.js";
import { HoverTooltipArrow, hoverTooltip } from "../../extensions/hover-tooltip.js";
import { BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY } from "../../../config/definitions/bottom-status-bar-state.js";
import { LAYOUT__BOTTOM_PORTS_ID } from "../../../config/definitions/layout-ids.js";
import { FooterSegmentFit, footerControlHover } from "../bottom-status-bar/footer-segment-fit.js";
import { footerPanelFrame, openFooterPanel } from "../bottom-status-bar/footer-panel.js";
import { fillPortsCopy, PORTS_COPY as COPY } from "./ports-copy.js";

const MOD = MOD__STATUS_PORTS_ID;
const ICON = PRODUCT_ASSET_PREFIX__ASSETS;
const PLUG_ICON = `${ICON}plug--right-sidebar-placeholders.svg`;

type PanelProps = {
  panel?: boolean;
  externalOpen?: boolean;
  overlay?: string;
  panelWidth?: number;
};
type PortSections = ReturnType<typeof sections>;
type PortTheme = {
  surface: Color;
  border: Color;
  hover: Color;
  muted: Color;
  foreground: Color;
  raised: Color;
  dim: Color;
  popover: Color;
  background: Color;
  accent: Color;
};

let buttonFocusHandle: FocusHandle | null = null;

function panelProps(): PanelProps | null | undefined {
  return props() as PanelProps | null | undefined;
}

function portTheme(): PortTheme {
  const raw = theme();
  return {
    surface: themeColor(raw.surface),
    border: themeColor(raw.border),
    hover: themeColor(raw.hover),
    muted: themeColor(raw.muted),
    foreground: themeColor(raw.foreground),
    raised: themeColor(raw.raised),
    dim: themeColor(raw.dim),
    popover: themeColor(raw.popover),
    background: themeColor(raw.background),
    accent: themeColor(raw.accent ?? raw.hover),
  };
}

const fade = fadeColor;

export default class Ports {
  stopRefresh: (() => void) | undefined;
  private readonly arrow = new HoverTooltipArrow();
  private pointer?: Pick<MouseButtonEvent, "bounds" | "position">;
  private fit = new FooterSegmentFit(LAYOUT__BOTTOM_PORTS_ID);
  private releasePanelState?: () => void;
  private focusHandle?: FocusHandle;
  private readonly rowFocusHandles = new Map<string, FocusHandle>();
  declare hoveredPortId: string | null;
  declare scanError: string | null;
  declare scanning: boolean;
  declare externalOpen: boolean;
  declare scanned: Port[] | null;
  declare lastSignature: string | undefined;

  init(_props: unknown, cx: AsyncContext): void {
    this.hoveredPortId = null;
    this.scanError = null;
    this.scanning = false;
    const input = panelProps();
    this.externalOpen = input?.externalOpen === true;
    if (input?.panel === true && typeof input.overlay === "string")
      this.releasePanelState = trackFooterPanel(MOD, input.overlay);
    if (typeof cx.focus_handle === "function") {
      if (this.isPanel()) this.focusHandle = cx.focus_handle();
      else buttonFocusHandle = cx.focus_handle();
    }

    this.scanned = cachedPorts(Date.now());
    this.syncRowFocusHandles(cx);
    if (checking()) return;
    this.refresh(cx);

    if (this.isPanel()) return;
    this.stopRefresh = startPortRefresh(cx, {
      refresh: (refreshCx) => this.refresh(refreshCx),
      openPanel: () => this.openPanel(),
    });
  }

  isPanel(): boolean {
    return panelProps()?.panel === true;
  }

  get ports(): Port[] {
    return this.scanned ?? [];
  }

  private syncRowFocusHandles(cx: AsyncContext): void {
    if (!this.focusHandle || typeof cx.focus_handle !== "function") return;
    const ids = new Set<string>();
    if (Array.isArray(this.scanned)) {
      for (const port of this.scanned) {
        if (typeof port?.id === "string") ids.add(port.id);
      }
    }
    for (const [id, handle] of this.rowFocusHandles) {
      if (ids.has(id)) continue;
      handle.release();
      this.rowFocusHandles.delete(id);
    }
    for (const id of ids) {
      if (!this.rowFocusHandles.has(id)) this.rowFocusHandles.set(id, cx.focus_handle());
    }
  }

  async refresh(cx: AsyncContext): Promise<void> {
    if (this.scanning) return;
    this.scanning = true;
    this.scanError = null;
    cx.notify();
    try {
      this.scanned = await scanPorts();
      this.syncRowFocusHandles(cx);
      const signature = portsSignature(this.scanned);
      if (signature !== this.lastSignature) {
        this.lastSignature = signature;
        cachePorts(this.scanned, Date.now());
      }
    } catch (error: unknown) {
      this.scanError = String(messageOf(error) ?? error ?? "port scan failed");
    } finally {
      this.scanning = false;
      cx.notify();
    }
  }

  renderButton(cx: Context) {
    const t = portTheme();
    const view = sections(this.ports);
    const label =
      view.externalCount > 0
        ? fillPortsCopy(
            view.workspaceCount === 1 ? COPY.tooltipExternalOne : COPY.tooltipExternal,
            { count: view.workspaceCount, externalCount: view.externalCount },
          )
        : fillPortsCopy(view.workspaceCount === 1 ? COPY.tooltipCountOne : COPY.tooltipCount, {
            count: view.workspaceCount,
          });
    const expanded = footerPanelIsOpen(MOD);
    const button = h_flex()
      .id(BOTTOM_PORTS__PORTS_BUTTON_ID)
      .items_center()
      .gap(BOTTOM_PORTS__BUTTON_GAP_PX)
      .px(BOTTOM_PORTS__BUTTON_HORIZONTAL_PADDING_PX)
      .py(BOTTOM_PORTS__BUTTON_VERTICAL_PADDING_PX)
      .rounded(BOTTOM_PORTS__BUTTON_BORDER_RADIUS_PX)
      .role("button")
      .cursor_pointer()
      .accessibility_label(
        fillPortsCopy(view.workspaceCount === 1 ? COPY.accessibleCountOne : COPY.accessibleCount, {
          count: view.workspaceCount,
        }),
      )
      .when(Boolean(buttonFocusHandle), (element) => element.track_focus(buttonFocusHandle!))
      .when(expanded, (el) => activeIconButtonStyle(el, t.foreground, t.background))
      .when(!expanded, (el) => el.text_color(t.muted).hover(footerControlHover))
      .on_mouse_down("left", (event) => {
        this.pointer = { position: event.position, bounds: event.bounds };
      })
      .on_click(() => {
        const pointer = this.pointer;
        this.pointer = undefined;
        this.openPanel(pointer);
      })
      .child(
        this.arrow.anchorTarget(
          this.scanning
            ? svg(`${ICON}loader-circle.svg`)
                .size(BOTTOM_PORTS__BUTTON_ICON_SIZE_PX)
                .spin(BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS)
            : svg(PLUG_ICON).size(BOTTOM_PORTS__BUTTON_ICON_SIZE_PX),
        ),
      )
      .child(
        div()
          .text_size(BOTTOM_PORTS__BUTTON_COUNT_TEXT_SIZE_PX)
          .font_family(this.mono())
          .font_medium()
          .child(String(view.workspaceCount)),
      );
    return hoverTooltip(button, label, { id: BOTTOM_PORTS__PORTS_TOOLTIP_ID, arrow: this.arrow });
  }

  openPanel(trigger?: Pick<MouseButtonEvent, "bounds" | "position">): void {
    const open = savedPortsOverlay();
    if (open) closeOverlay(open);
    savePortsOverlay(
      openFooterPanel({
        mod: MOD,
        key: "ports-panel",
        width: BOTTOM_PORTS__PANEL_WIDTH_PX,
        trigger: trigger?.bounds,
        props: { panel: true, externalOpen: false },
      }),
    );
  }

  toggleExternal(cx?: Context): void {
    this.externalOpen = !this.externalOpen;
    cx?.notify();
  }

  closePanel(): void {
    closeOverlay(panelProps()?.overlay as string);
    buttonFocusHandle?.focus();
  }

  goToSpace(spaceId: string): void {
    run(HERDR__COMMAND_ID.spaceSelect, { id: spaceId });
    this.closePanel();
  }

  stop(port: Port, cx: Context): void {
    cx.spawn(async (taskCx) => {
      if (await stopPortProcess(port)) await this.refresh(taskCx);
    });
  }

  mono(): string {
    return (settings()?.font_family ?? "JetBrains Mono") as string;
  }

  iconButton(
    id: string,
    icon: string,
    label: string,
    onActivate: (event: ClickEvent, cx: Context) => void,
  ) {
    return hoverTooltip(
      IconButton(
        id,
        label,
        svg(`${ICON}${icon}.svg`).size(BOTTOM_PORTS__ROW_ACTION_ICON_SIZE_PX).flex_none(),
        {
          t: portTheme(),
          size: BOTTOM_PORTS__ROW_ACTION_BUTTON_SIZE_PX,
          radius: BOTTOM_PORTS__ROW_ACTION_BUTTON_BORDER_RADIUS_PX,
          onActivate,
        },
      ),
      label,
      { offset: 4 },
    );
  }

  header(t: PortTheme, view: PortSections) {
    return h_flex()
      .w_full()
      .h(BOTTOM_PORTS__PANEL_HEADER_HEIGHT_PX)
      .flex_none()
      .items_center()
      .justify_between()
      .gap(BOTTOM_PORTS__PANEL_HEADER_GAP_PX)
      .px(BOTTOM_PORTS__PANEL_HEADER_HORIZONTAL_PADDING_PX)
      .border_b(1)
      .border_color(t.border)
      .child(
        h_flex()
          .items_center()
          .gap(BOTTOM_PORTS__PANEL_TITLE_GAP_PX)
          .min_w(0)
          .child(
            svg(PLUG_ICON)
              .size(BOTTOM_PORTS__PANEL_TITLE_ICON_SIZE_PX)
              .flex_none()
              .text_color(t.muted),
          )
          .child(
            div()
              .min_w(0)
              .truncate()
              .text_size(BOTTOM_PORTS__PANEL_TITLE_TEXT_SIZE_PX)
              .font_medium()
              .text_color(t.foreground)
              .child(COPY.title),
          ),
      )
      .child(this.headerActions(t, view));
  }

  private headerActions(t: PortTheme, view: PortSections) {
    return h_flex()
      .flex_none()
      .items_center()
      .gap(BOTTOM_PORTS__PANEL_HEADER_ACTIONS_GAP_PX)
      .child(
        div()
          .text_size(BOTTOM_PORTS__PANEL_COUNT_TEXT_SIZE_PX)
          .text_color(t.muted)
          .child(
            fillPortsCopy(COPY.panelCount, {
              value0: view.workspaceCount,
              value1: view.externalCount,
            }),
          ),
      )
      .child(
        hoverTooltip(
          IconButton(BOTTOM_PORTS__CLOSE_BUTTON_ID, COPY.close, "×", {
            t,
            size: BOTTOM_PORTS__PANEL_CLOSE_BUTTON_SIZE_PX,
            radius: BOTTOM_PORTS__PANEL_CLOSE_BUTTON_RADIUS_PX,
            border: t.border,
            bg: t.raised,
            color: t.foreground,
            textSize: BOTTOM_PORTS__PANEL_CLOSE_BUTTON_TEXT_SIZE_PX,
            onActivate: () => this.closePanel(),
          }),
          COPY.close,
          { offset: 4 },
        ),
      );
  }

  groupHeader(t: PortTheme, group: PortSections["groups"][number], first: boolean) {
    return h_flex()
      .w_full()
      .h(BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX)
      .flex_none()
      .items_center()
      .justify_between()
      .gap(BOTTOM_PORTS__PANEL_GROUP_GAP_PX)
      .px(BOTTOM_PORTS__PANEL_GROUP_HORIZONTAL_PADDING_PX)
      .border_b(1)
      .border_color(fade(t.border, 0.4))
      .when(!first, (element) => element.border_t(1).border_color(fade(t.border, 0.4)))
      .child(
        div()
          .min_w(0)
          .truncate()
          .text_size(BOTTOM_PORTS__PANEL_GROUP_NAME_TEXT_SIZE_PX)
          .font_medium()
          .text_color(t.foreground)
          .child(group.displayName || COPY.unnamedWorkspace),
      )
      .child(
        h_flex()
          .flex_none()
          .items_center()
          .gap(BOTTOM_PORTS__PANEL_GROUP_ACTIONS_GAP_PX)
          .child(
            this.iconButton(
              `${BOTTOM_PORTS__GO_TO_WORKTREE_BUTTON_ID_PREFIX}${group.spaceId}`,
              "folder-open",
              COPY.goToWorktree,
              () => this.goToSpace(group.spaceId),
            ),
          )
          .child(
            div()
              .font_family(this.mono())
              .text_size(BOTTOM_PORTS__PANEL_GROUP_COUNT_TEXT_SIZE_PX)
              .text_color(t.dim)
              .child(String(group.ports.length)),
          ),
      );
  }

  ExternalPortsCollapsibleTrigger(t: PortTheme, view: PortSections) {
    const chevron = this.externalOpen
      ? `${ICON}chevron-down--files.svg`
      : PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG;
    return h_flex()
      .id(PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID)
      .w_full()
      .h(BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX)
      .flex_none()
      .items_center()
      .gap(BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_GAP_PX)
      .px(BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_HORIZONTAL_PADDING_PX)
      .border_t(1)
      .border_color(fade(t.border, 0.4))
      .role("button")
      .accessibility_label(COPY.externalPorts)
      .tab_index(0)
      .cursor_pointer()
      .hover((style) => style.bg(t.hover))
      .on_click((_event, cx) => this.toggleExternal(cx))
      .on_key_down((event, cx) => {
        if (event.key !== "enter" && event.key !== "space") return;
        this.toggleExternal(cx);
        cx.stop_propagation();
      })
      .child(
        svg(chevron)
          .size(BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_ICON_SIZE_PX)
          .flex_none()
          .text_color(t.muted),
      )
      .child(
        div()
          .text_size(BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_LABEL_TEXT_SIZE_PX)
          .font_medium()
          .text_color(t.muted)
          .child(COPY.externalPorts),
      )
      .child(div().flex_1())
      .child(
        div()
          .flex_none()
          .font_family(this.mono())
          .text_size(BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_COUNT_TEXT_SIZE_PX)
          .text_color(t.dim)
          .child(String(view.externalCount)),
      );
  }

  portListItem(t: PortTheme, port: Port, external: boolean) {
    const hovered = this.hoveredPortId === port.id;
    const focus = this.rowFocusHandles.get(port.id);
    const actionsVisible = hovered || Boolean(focus?.is_focused());
    return h_flex()
      .id(`${PORTS__LIST_ITEM_ID_PREFIX}${port.id}`)
      .w_full()
      .h(BOTTOM_PORTS__PANEL_ROW_HEIGHT_PX)
      .flex_none()
      .items_start()
      .gap(BOTTOM_PORTS__PANEL_ROW_GAP_PX)
      .px(BOTTOM_PORTS__PANEL_ROW_HORIZONTAL_PADDING_PX)
      .py(BOTTOM_PORTS__PANEL_ROW_VERTICAL_PADDING_PX)
      .rounded(BOTTOM_PORTS__PANEL_ROW_RADIUS_PX)
      .when(hovered, (element) => element.bg(t.hover))
      .when(Boolean(focus), (element) => element.track_focus(focus!))
      .on_hover((isHovered, cx) => {
        let next = this.hoveredPortId;
        if (isHovered) next = port.id;
        else if (this.hoveredPortId === port.id) next = null;
        if (next !== this.hoveredPortId) {
          this.hoveredPortId = next;
          cx.notify();
        }
      })
      .child(
        div()
          .w(BOTTOM_PORTS__PANEL_PORT_NUMBER_WIDTH_PX)
          .flex_none()
          .pt(BOTTOM_PORTS__PANEL_PORT_NUMBER_TOP_PADDING_PX)
          .font_family(this.mono())
          .text_size(BOTTOM_PORTS__PANEL_PORT_NUMBER_TEXT_SIZE_PX)
          .font_semibold()
          .text_color(t.foreground)
          .child(String(port.port)),
      )
      .child(this.portDetails(t, port, external, actionsVisible, focus));
  }

  portDetails(
    t: PortTheme,
    port: Port,
    external: boolean,
    actionsVisible: boolean,
    focus?: FocusHandle,
  ) {
    const name = port.processName ?? (port.pid ? `PID ${port.pid}` : COPY.unknownProcess);
    return v_flex()
      .flex_1()
      .min_w(0)
      .gap(BOTTOM_PORTS__PANEL_ROW_DETAIL_GAP_PX)
      .child(
        h_flex()
          .relative()
          .w_full()
          .h(BOTTOM_PORTS__PANEL_ROW_NAME_HEIGHT_PX)
          .items_center()
          .child(
            hoverTooltip(
              div()
                .min_w(0)
                .truncate()
                .text_size(BOTTOM_PORTS__PANEL_ROW_NAME_TEXT_SIZE_PX)
                .text_color(t.muted)
                .when(Boolean(focus), (element) => element.track_focus(focus!).tab_index(0))
                .child(name),
              name,
              { offset: 4 },
            ),
          )
          .when(actionsVisible, (element) => element.child(this.rowActions(t, port))),
      )
      .child(
        div()
          .min_w(0)
          .truncate()
          .text_size(BOTTOM_PORTS__PANEL_ROW_ADDRESS_TEXT_SIZE_PX)
          .text_color(t.dim)
          .child(external ? port.kind : addressForPort(port)),
      );
  }

  rowActions(t: PortTheme, port: Port) {
    const actions = [
      this.iconButton(
        `${BOTTOM_PORTS__OPEN_PORT_BUTTON_ID_PREFIX}${port.id}`,
        "external-link",
        COPY.openInBrowser,
        (_event, cx) =>
          openPortInBrowser(
            port,
            typeof cx?.open_url === "function"
              ? undefined
              : (appWindow() as { platform: string }).platform,
            cx,
          ),
      ),
      this.iconButton(
        `${BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX}${port.id}`,
        "copy",
        fillPortsCopy(COPY.copy, { value0: addressForPort(port) }),
        (_event, cx) => copyPortAddress(port, cx),
      ),
    ];
    if (canStopPort(port)) {
      actions.push(
        this.iconButton(
          `${BOTTOM_PORTS__STOP_PORT_PROCESS_BUTTON_ID_PREFIX}${port.id}`,
          "trash-2",
          COPY.stopProcess,
          (event, cx) => this.stop(port, cx),
        ),
      );
    }
    return h_flex()
      .absolute()
      .right(0)
      .top(0)
      .bottom(0)
      .items_center()
      .gap(BOTTOM_PORTS__PANEL_ROW_ACTIONS_GAP_PX)
      .px(BOTTOM_PORTS__PANEL_ROW_ACTIONS_HORIZONTAL_PADDING_PX)
      .rounded(BOTTOM_PORTS__PANEL_ROW_ACTIONS_RADIUS_PX)
      .border_1()
      .border_color(fade(t.border, 0.4))
      .bg(t.popover)
      .children(actions);
  }

  emptyBody(t: PortTheme, view: PortSections) {
    if (this.scanError && this.ports.length === 0) {
      return div()
        .px(BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX)
        .py(BOTTOM_PORTS__PANEL_ERROR_VERTICAL_PADDING_PX)
        .text_size(BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX)
        .text_color(t.muted)
        .child(fillPortsCopy(COPY.scanUnavailable, { value0: "Local", value1: this.scanError }));
    }
    if (view.groups.length > 0) return null;
    return div()
      .px(BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX)
      .py(BOTTOM_PORTS__PANEL_EMPTY_VERTICAL_PADDING_PX)
      .w_full()
      .text_size(BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX)
      .text_center()
      .text_color(t.muted)
      .child(this.scanning || this.scanned === null ? COPY.scanning : COPY.noWorkspacePorts);
  }

  externalRows(t: PortTheme, view: PortSections): NativeElement[] {
    if (!this.externalOpen) return [];
    if (view.external.length === 0)
      return [
        div()
          .px(BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX)
          .py(BOTTOM_PORTS__PANEL_EXTERNAL_EMPTY_VERTICAL_PADDING_PX)
          .text_size(BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX)
          .text_color(t.muted)
          .child(COPY.noExternalPorts),
      ];
    return view.external.map((port) => this.portListItem(t, port, true));
  }

  renderPanel() {
    const t = portTheme();
    const view = sections(this.ports);
    const empty = this.emptyBody(t, view);
    const rows = [];
    for (const [index, group] of view.groups.entries()) {
      rows.push(this.groupHeader(t, group, index === 0));
      for (const port of group.ports) rows.push(this.portListItem(t, port, false));
    }
    const workspacePorts = view.groups.reduce((count, group) => count + group.ports.length, 0);
    const externalRowsCount = this.externalOpen ? Math.max(1, view.external.length) : 0;
    const bodyHeight = empty
      ? Math.min(BOTTOM_PORTS__PANEL_MAX_BODY_HEIGHT_PX, 64)
      : Math.min(
          BOTTOM_PORTS__PANEL_MAX_BODY_HEIGHT_PX,
          view.groups.length * BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX +
            workspacePorts * BOTTOM_PORTS__PANEL_ROW_HEIGHT_PX +
            BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX +
            externalRowsCount * BOTTOM_PORTS__PANEL_ROW_HEIGHT_PX,
        );
    const body = [
      ...(empty ? [empty] : []),
      ...rows,
      this.ExternalPortsCollapsibleTrigger(t, view),
      ...this.externalRows(t, view),
    ];

    const panel = v_flex()
      .id(BOTTOM_PORTS__PORTS_POPOVER_ID)
      .role("dialog")
      .accessibility_label(COPY.title)
      .w(panelProps()?.panelWidth ?? BOTTOM_PORTS__PANEL_WIDTH_PX)
      .bg(t.popover)
      .border_1()
      .border_color(t.border)
      .rounded(BOTTOM_PORTS__PANEL_RADIUS_PX)
      .overflow_hidden()
      .when(Boolean(this.focusHandle), (element) => element.track_focus(this.focusHandle!))
      .on_key_down((event, eventCx) => {
        if (event.key !== "escape") return;
        this.closePanel();
        eventCx.stop_propagation();
      })
      .child(this.header(t, view).flex_none())
      .child(
        v_flex()
          .id(BOTTOM_PORTS__PORTS_LIST_ID)

          .h(bodyHeight)
          .flex_shrink(1)
          .min_h(0)
          .overflow_y_scrollbar()
          .children(body),
      );
    return footerPanelFrame(String(panelProps()?.overlay ?? ""), panel);
  }

  close(): void {
    this.releasePanelState?.();
    this.stopRefresh?.();
    this.stopRefresh = undefined;
  }

  render(cx: Context) {
    if (this.isPanel()) return this.renderPanel();
    const visibility = (shared(BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY) ?? {}) as {
      ports?: boolean;
    };
    if (visibility.ports === false) return this.fit.render(null);
    return this.fit.render(
      this.renderButton(cx).on_mouse_down("right", (_event, eventCx) => eventCx.stop_propagation()),
    );
  }
}
