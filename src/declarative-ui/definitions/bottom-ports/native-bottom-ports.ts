import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET__CHEVRON_RIGHT_ORCA_AGENT_SETTINGS_SVG,
} from "../../../config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { MOD__ORCA_STATUS_PORTS_ID, MOD__ORCA_FILES_ID, MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID } from "../../../config/definitions/mod-ids.js";
import {
  BOTTOM_PORTS__BAR_PADDING_RIGHT_PX,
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
  BOTTOM_PORTS__PANEL_BAR_HEIGHT_PX,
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
  BOTTOM_PORTS__PANEL_HEADER_HEIGHT_PX,
  BOTTOM_PORTS__PANEL_HEADER_HORIZONTAL_PADDING_PX,
  BOTTOM_PORTS__PANEL_MARGIN_PX,
  BOTTOM_PORTS__PANEL_MAX_BODY_HEIGHT_PX,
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
  BOTTOM_PORTS__PANEL_DEFAULT_VIEWPORT_HEIGHT_PX,
  BOTTOM_PORTS__PANEL_DEFAULT_VIEWPORT_WIDTH_PX,
} from "../../../config/ui-settings/bottom-ports-layout.js";
import {
  BOTTOM_PORTS__CLOSE_BUTTON_ID,
  BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX,
  BOTTOM_PORTS__GO_TO_WORKTREE_BUTTON_ID_PREFIX,
  BOTTOM_PORTS__OPEN_PORT_BUTTON_ID_PREFIX,
  BOTTOM_PORTS__PORTS_BUTTON_ID,
  BOTTOM_PORTS__PORTS_POPOVER_ID,
  BOTTOM_PORTS__STOP_PORT_PROCESS_BUTTON_ID_PREFIX,
} from "../../../config/definitions/ui-ids/bottom-ports-ids.js";
import {
  PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID,
  PORTS__LIST_ITEM_ID_PREFIX,
} from "../../../config/definitions/ui-ids/ports-ids.js";
import {
  View,
  div,
  svg,
  type AsyncContext,
  type ClickEvent,
  type Color,
  type Context,
} from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  checking,
  closeOverlay,
  notify,
  openOverlay,
  props,
  run,
  settings,
  theme,
  window as appWindow,
} from "herdr";
import {
  cachePorts,
  cachedPorts,
  addressForPort,
  canStopPort,
  messageOf,
  openPortInBrowser,
  panelAt,
  panelHeight,
  portsSignature,
  savePortsOverlay,
  savedPortsOverlay,
  scanPorts,
  sections,
  stopPortProcess,
  type Port,
} from "../../../services/ports/scan.js";
import { copyText } from "../../../services/desktop/clip.js";
import { startPortRefresh } from "../../../composables/bottom-ports/port-refresh.js";
import { IconButton } from "../../extensions/icon-button.js";
import { themeColor } from "../../extensions/theme-color.js";

const MOD = MOD__ORCA_STATUS_PORTS_ID;
const ICON = PRODUCT_ASSET_PREFIX__ASSETS;
const PLUG_ICON = `${ICON}plug--${MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID}.svg`;

type Anchor = { x: number; bottom: number };
type PanelProps = { panel?: boolean; externalOpen?: boolean; overlay?: string; anchor?: Anchor };
type HostWindow = {
  viewport_size?(): { width?: number; height?: number } | null | undefined;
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
};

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
  };
}

function fade(hex: Color | undefined, alpha: number): Color {
  const value = String(hex ?? "");
  if (!/^#[0-9a-f]{6}$/i.test(value)) return value as Color;
  return `${value}${Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0")}` as Color;
}

export default class Ports extends View {
  stopRefresh: (() => void) | undefined;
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
    this.externalOpen = panelProps()?.externalOpen === true;

    this.scanned = cachedPorts(Date.now());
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

  async refresh(cx: AsyncContext): Promise<void> {
    if (this.scanning) return;
    this.scanning = true;
    this.scanError = null;
    cx.notify();
    try {
      this.scanned = await scanPorts();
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
        ? `Ports — ${view.workspaceCount} workspace port${view.workspaceCount === 1 ? "" : "s"} · ${view.externalCount} external`
        : `Ports — ${view.workspaceCount} workspace port${view.workspaceCount === 1 ? "" : "s"}`;
    return h_flex()
      .w_full()
      .h_full()
      .items_center()
      .justify_center()
      .pr(BOTTOM_PORTS__BAR_PADDING_RIGHT_PX)
      .bg(t.surface)
      .border_t(1)
      .border_color(t.border)
      .child(
        h_flex()
          .id(BOTTOM_PORTS__PORTS_BUTTON_ID)
          .items_center()
          .gap(BOTTOM_PORTS__BUTTON_GAP_PX)
          .px(BOTTOM_PORTS__BUTTON_HORIZONTAL_PADDING_PX)
          .py(BOTTOM_PORTS__BUTTON_VERTICAL_PADDING_PX)
          .rounded(BOTTOM_PORTS__BUTTON_BORDER_RADIUS_PX)
          .role("button")
          .cursor_pointer()
          .accessibility_label(
            `Ports, ${view.workspaceCount} workspace port${view.workspaceCount === 1 ? "" : "s"}`,
          )
          .tooltip(label)
          .hover((style) => style.bg(t.hover))
          .on_click(() => this.openPanel())
          .child(
            this.scanning
              ? svg(`${ICON}loader-circle.svg`)
                  .size(BOTTOM_PORTS__BUTTON_ICON_SIZE_PX)
                  .flex_none()
                  .text_color(t.muted)
                  .spin(BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS)
              : svg(PLUG_ICON)
                  .size(BOTTOM_PORTS__BUTTON_ICON_SIZE_PX)
                  .flex_none()
                  .text_color(t.muted),
          )
          .child(
            div()
              .text_size(BOTTOM_PORTS__BUTTON_COUNT_TEXT_SIZE_PX)
              .text_color(t.muted)
              .child(String(view.workspaceCount)),
          ),
      );
  }

  openPanel(): void {
    const open = savedPortsOverlay();
    if (open) closeOverlay(open);
    const size =
      (globalThis.window as unknown as HostWindow | undefined)?.viewport_size?.() ?? null;
    const height = panelHeight(sections(this.ports), false);
    const at = panelAt(
      size?.width ?? BOTTOM_PORTS__PANEL_DEFAULT_VIEWPORT_WIDTH_PX,
      size?.height ?? BOTTOM_PORTS__PANEL_DEFAULT_VIEWPORT_HEIGHT_PX,
      height,
    );
    const id = openOverlay({
      mod: MOD,
      kind: "popup",
      width: BOTTOM_PORTS__PANEL_WIDTH_PX,
      height,
      at,
      props: {
        panel: true,
        externalOpen: false,
        anchor: {
          x: at.x,
          bottom:
            (size?.height ?? BOTTOM_PORTS__PANEL_DEFAULT_VIEWPORT_HEIGHT_PX) -
            BOTTOM_PORTS__PANEL_BAR_HEIGHT_PX -
            BOTTOM_PORTS__PANEL_MARGIN_PX,
        },
      },
    });
    savePortsOverlay(id);
  }

  toggleExternal(): void {
    const overlay = panelProps()?.overlay;
    const anchor = panelProps()?.anchor;
    this.externalOpen = !this.externalOpen;
    if (!overlay) return;
    closeOverlay(overlay);
    const height = panelHeight(sections(this.ports), this.externalOpen);
    openOverlay({
      mod: MOD,
      kind: "popup",
      width: BOTTOM_PORTS__PANEL_WIDTH_PX,
      height,
      at: anchor
        ? { x: anchor.x, y: Math.max(BOTTOM_PORTS__PANEL_MARGIN_PX, anchor.bottom - height) }
        : "pointer",
      props: { panel: true, externalOpen: this.externalOpen, anchor },
    });
  }

  closePanel(): void {
    closeOverlay(panelProps()?.overlay as string);
  }

  goToSpace(spaceId: string): void {
    run(HERDR__COMMAND_ID.spaceSelect, { id: spaceId });
    this.closePanel();
  }

  stop(port: Port, cx: AsyncContext): void {
    stopPortProcess(port).then((stopped) => {
      if (stopped) return this.refresh(cx);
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
    return IconButton(
      id,
      label,
      svg(`${ICON}${icon}.svg`).size(BOTTOM_PORTS__ROW_ACTION_ICON_SIZE_PX).flex_none(),
      {
        t: portTheme(),
        size: BOTTOM_PORTS__ROW_ACTION_BUTTON_SIZE_PX,
        radius: BOTTOM_PORTS__ROW_ACTION_BUTTON_BORDER_RADIUS_PX,
        tooltip: label,
        onActivate,
      },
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
              .child("Ports"),
          ),
      )
      .child(
        h_flex()
          .flex_none()
          .items_center()
          .gap(BOTTOM_PORTS__PANEL_HEADER_ACTIONS_GAP_PX)
          .child(
            div()
              .text_size(BOTTOM_PORTS__PANEL_COUNT_TEXT_SIZE_PX)
              .text_color(t.muted)
              .child(`${view.workspaceCount} workspace · ${view.externalCount} external`),
          )
          .child(
            IconButton(BOTTOM_PORTS__CLOSE_BUTTON_ID, "Close", "×", {
              t,
              size: BOTTOM_PORTS__PANEL_CLOSE_BUTTON_SIZE_PX,
              radius: BOTTOM_PORTS__PANEL_CLOSE_BUTTON_RADIUS_PX,
              border: t.border,
              bg: t.raised,
              color: t.foreground,
              textSize: BOTTOM_PORTS__PANEL_CLOSE_BUTTON_TEXT_SIZE_PX,
              tooltip: "Close",
              onActivate: () => this.closePanel(),
            }),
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
          .child(group.displayName || "Workspace"),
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
              "Go to Worktree",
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
      ? `${ICON}chevron-down--${MOD__ORCA_FILES_ID}.svg`
      : PRODUCT_ASSET__CHEVRON_RIGHT_ORCA_AGENT_SETTINGS_SVG;
    return h_flex()
      .id(PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID)
      .w_full()
      .h(BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX)
      .flex_none()
      .items_center()
      .gap(BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_GAP_PX)
      .px(BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_HORIZONTAL_PADDING_PX)
      .border_t(1)
      .border_color(fade(t.border, 0.6))
      .role("button")
      .cursor_pointer()
      .hover((style) => style.bg(t.hover))
      .on_click(() => this.toggleExternal())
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
          .child("EXTERNAL PORTS"),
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
      .child(this.portDetails(t, port, external, hovered));
  }

  portDetails(t: PortTheme, port: Port, external: boolean, hovered: boolean) {
    const name = port.processName ?? (port.pid ? `PID ${port.pid}` : "Unknown process");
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
            div()
              .min_w(0)
              .truncate()
              .text_size(BOTTOM_PORTS__PANEL_ROW_NAME_TEXT_SIZE_PX)
              .text_color(t.muted)
              .child(name),
          )
          .when(hovered, (element) => element.child(this.rowActions(t, port))),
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
        "Open in Browser",
        () => openPortInBrowser(port, (appWindow() as { platform: string }).platform),
      ),
      this.iconButton(
        `${BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX}${port.id}`,
        "copy",
        `Copy ${addressForPort(port)}`,
        (event, cx) => {
          copyText(addressForPort(port), cx);
          notify({
            title: `Copied ${addressForPort(port)}`,
            level: "success",
          });
        },
      ),
    ];
    if (canStopPort(port)) {
      actions.push(
        this.iconButton(
          `${BOTTOM_PORTS__STOP_PORT_PROCESS_BUTTON_ID_PREFIX}${port.id}`,
          "trash",
          "Stop Process",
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
    if (this.scanError) {
      return div()
        .px(BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX)
        .py(BOTTOM_PORTS__PANEL_ERROR_VERTICAL_PADDING_PX)
        .text_size(BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX)
        .text_color(t.muted)
        .child(`Port scan unavailable: ${this.scanError}`);
    }
    if (view.groups.length > 0) return null;
    return div()
      .px(BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX)
      .py(BOTTOM_PORTS__PANEL_EMPTY_VERTICAL_PADDING_PX)
      .w_full()
      .text_size(BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX)
      .text_center()
      .text_color(t.muted)
      .child(
        this.scanning || this.scanned === null
          ? "Scanning for workspace ports..."
          : "No workspace ports detected",
      );
  }

  renderPanel(cx: Context) {
    const t = portTheme();
    const view = sections(this.ports);
    const empty = this.emptyBody(t, view);
    const rows = [];
    for (const [index, group] of view.groups.entries()) {
      rows.push(this.groupHeader(t, group, index === 0));
      for (const port of group.ports) rows.push(this.portListItem(t, port, false));
    }
    const externalRows = () => {
      if (!this.externalOpen) return [];
      if (view.external.length === 0)
        return [
          div()
            .px(BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX)
            .py(BOTTOM_PORTS__PANEL_EXTERNAL_EMPTY_VERTICAL_PADDING_PX)
            .text_size(BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX)
            .text_color(t.muted)
            .child("No external ports detected"),
        ];
      return view.external.map((port) => this.portListItem(t, port, true));
    };
    const body = [
      ...(empty ? [empty] : []),
      ...rows,
      this.ExternalPortsCollapsibleTrigger(t, view),
      ...externalRows(),
    ];

    return v_flex()
      .id(BOTTOM_PORTS__PORTS_POPOVER_ID)
      .w(BOTTOM_PORTS__PANEL_WIDTH_PX)
      .child(this.header(t, view))
      .child(
        v_flex()
          .max_h(BOTTOM_PORTS__PANEL_MAX_BODY_HEIGHT_PX)
          .overflow_y_scrollbar()
          .children(body),
      );
  }

  close(): void {
    this.stopRefresh?.();
    this.stopRefresh = undefined;
  }

  render(cx: Context) {
    return this.isPanel() ? this.renderPanel(cx) : this.renderButton(cx);
  }
}
