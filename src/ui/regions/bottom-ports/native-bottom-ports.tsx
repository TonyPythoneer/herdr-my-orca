import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
} from "@/config/definitions/product-assets";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { MOD__STATUS_PORTS_ID } from "@/config/definitions/mod-ids";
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
} from "@/config/ui-settings/bottom-ports-layout";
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
} from "@/config/definitions/ui-ids/bottom-ports-ids";
import {
  PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID,
  PORTS__LIST_ITEM_ID_PREFIX,
} from "@/config/definitions/ui-ids/ports-ids";
import {
  div,
  type AsyncContext,
  type ClickEvent,
  type Context,
  type FocusHandle,
  type MouseButtonEvent,
  type NativeElement,
} from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, closeOverlay, props, settings, shared, window as appWindow } from "herdr";
import { run } from "@/apis/native/herdr/core-routing";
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
} from "@/services/workspace/ports";
import { startPortRefresh } from "@/ui/regions/bottom-ports/port-refresh";
import {
  activeIconButtonStyle,
  IconButton,
  type IconButtonTheme,
} from "@/ui/components/icon-button";
import { readTheme, fadeColor } from "@/ui/runtime/theme-color";
import {
  footerPanelIsOpen,
  trackFooterPanel,
} from "@/ui/regions/bottom-status-bar/footer-panel-state";
import { HoverTooltipArrow, hoverTooltip } from "@/ui/components/hover-tooltip";
import { BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY } from "@/config/definitions/bottom-status-bar-state";
import { LAYOUT__BOTTOM_PORTS_ID } from "@/config/definitions/layout-ids";
import {
  FooterSegmentFit,
  footerControlHover,
} from "@/ui/regions/bottom-status-bar/footer-segment-fit";
import { footerPanelFrame, openFooterPanel } from "@/ui/regions/bottom-status-bar/footer-panel";
import { fillPortsCopy, PORTS_COPY as COPY } from "@/ui/regions/bottom-ports/ports-copy";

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
let buttonFocusHandle: FocusHandle | null = null;

function panelProps(): PanelProps | null | undefined {
  return props() as PanelProps | null | undefined;
}

const fade = fadeColor;

function buttonTooltip(view: PortSections): string {
  if (view.externalCount > 0)
    return fillPortsCopy(
      view.workspaceCount === 1 ? COPY.tooltipExternalOne : COPY.tooltipExternal,
      {
        count: view.workspaceCount,
        externalCount: view.externalCount,
      },
    );
  return fillPortsCopy(view.workspaceCount === 1 ? COPY.tooltipCountOne : COPY.tooltipCount, {
    count: view.workspaceCount,
  });
}

function buttonIcon(
  scanning: boolean,
  { iconSizePx = BOTTOM_PORTS__BUTTON_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return scanning ? (
    <svg
      path={`${ICON}loader-circle.svg`}
      size={iconSizePx}
      spin={BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS}
    />
  ) : (
    <svg path={PLUG_ICON} size={iconSizePx} />
  );
}

type PortIconButtonSizes = { iconSizePx?: number; buttonSizePx?: number };

type PortIconButtonOptions = {
  id: string;
  icon: string;
  label: string;
  onActivate: (event: ClickEvent, cx: Context) => void;
};

function portIconButton(
  { id, icon, label, onActivate }: PortIconButtonOptions,
  {
    iconSizePx = BOTTOM_PORTS__ROW_ACTION_ICON_SIZE_PX,
    buttonSizePx = BOTTOM_PORTS__ROW_ACTION_BUTTON_SIZE_PX,
  }: PortIconButtonSizes = {},
) {
  return hoverTooltip(
    <IconButton
      id={id}
      label={label}
      icon={<svg path={`${ICON}${icon}.svg`} size={iconSizePx} flex_none />}
      t={readTheme() as unknown as IconButtonTheme}
      size={buttonSizePx}
      radius={BOTTOM_PORTS__ROW_ACTION_BUTTON_BORDER_RADIUS_PX}
      onActivate={onActivate}
    />,
    label,
    { offset: 4 },
  );
}

type PanelHeaderSizes = { heightPx?: number; titleIconSizePx?: number };

function panelHeader(
  actions: NativeElement,
  {
    heightPx = BOTTOM_PORTS__PANEL_HEADER_HEIGHT_PX,
    titleIconSizePx = BOTTOM_PORTS__PANEL_TITLE_ICON_SIZE_PX,
  }: PanelHeaderSizes = {},
) {
  return (
    <h_flex
      w_full
      h={heightPx}
      flex_none
      items_center
      justify_between
      gap={BOTTOM_PORTS__PANEL_HEADER_GAP_PX}
      px={BOTTOM_PORTS__PANEL_HEADER_HORIZONTAL_PADDING_PX}
      border_b={1}
      border_color={$theme.border}
    >
      <h_flex items_center gap={BOTTOM_PORTS__PANEL_TITLE_GAP_PX} min_w={0}>
        <svg path={PLUG_ICON} size={titleIconSizePx} flex_none text_color={$theme.muted} />
        <div
          min_w={0}
          truncate
          text_size={BOTTOM_PORTS__PANEL_TITLE_TEXT_SIZE_PX}
          font_medium
          text_color={$theme.foreground}
        >
          {COPY.title}
        </div>
      </h_flex>
      {actions}
    </h_flex>
  );
}

function panelHeaderActions(
  view: PortSections,
  onClose: () => void,
  {
    closeButtonSizePx = BOTTOM_PORTS__PANEL_CLOSE_BUTTON_SIZE_PX,
  }: { closeButtonSizePx?: number } = {},
) {
  return (
    <h_flex flex_none items_center gap={BOTTOM_PORTS__PANEL_HEADER_ACTIONS_GAP_PX}>
      <div text_size={BOTTOM_PORTS__PANEL_COUNT_TEXT_SIZE_PX} text_color={$theme.muted}>
        {fillPortsCopy(COPY.panelCount, {
          value0: view.workspaceCount,
          value1: view.externalCount,
        })}
      </div>
      {hoverTooltip(
        <IconButton
          id={BOTTOM_PORTS__CLOSE_BUTTON_ID}
          label={COPY.close}
          icon="×"
          t={readTheme() as unknown as IconButtonTheme}
          size={closeButtonSizePx}
          radius={BOTTOM_PORTS__PANEL_CLOSE_BUTTON_RADIUS_PX}
          border={$theme.border}
          bg={$theme.raised}
          color={$theme.foreground}
          textSize={BOTTOM_PORTS__PANEL_CLOSE_BUTTON_TEXT_SIZE_PX}
          onActivate={onClose}
        />,
        COPY.close,
        { offset: 4 },
      )}
    </h_flex>
  );
}

type GroupHeaderOptions = { first: boolean; goToWorktreeButton: NativeElement; monoFont: string };

function groupHeader(
  group: PortSections["groups"][number],
  { first, goToWorktreeButton, monoFont }: GroupHeaderOptions,
  { heightPx = BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX }: { heightPx?: number } = {},
) {
  return (
    <h_flex
      w_full
      h={heightPx}
      flex_none
      items_center
      justify_between
      gap={BOTTOM_PORTS__PANEL_GROUP_GAP_PX}
      px={BOTTOM_PORTS__PANEL_GROUP_HORIZONTAL_PADDING_PX}
      border_b={1}
      border_color={fade($theme.border, 0.4)}
      border_t={first ? undefined : 1}
    >
      <div
        min_w={0}
        truncate
        text_size={BOTTOM_PORTS__PANEL_GROUP_NAME_TEXT_SIZE_PX}
        font_medium
        text_color={$theme.foreground}
      >
        {group.displayName || COPY.unnamedWorkspace}
      </div>
      <h_flex flex_none items_center gap={BOTTOM_PORTS__PANEL_GROUP_ACTIONS_GAP_PX}>
        {goToWorktreeButton}
        <div
          font_family={monoFont}
          text_size={BOTTOM_PORTS__PANEL_GROUP_COUNT_TEXT_SIZE_PX}
          text_color={$theme.dim}
        >
          {String(group.ports.length)}
        </div>
      </h_flex>
    </h_flex>
  );
}

type ExternalTriggerSizes = { heightPx?: number; iconSizePx?: number };

type ExternalTriggerOptions = {
  externalOpen: boolean;
  monoFont: string;
  onToggle: (cx: Context) => void;
};

function externalPortsTrigger(
  view: PortSections,
  { externalOpen, monoFont, onToggle }: ExternalTriggerOptions,
  {
    heightPx = BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX,
    iconSizePx = BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_ICON_SIZE_PX,
  }: ExternalTriggerSizes = {},
) {
  const chevron = externalOpen
    ? `${ICON}chevron-down--files.svg`
    : PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG;
  return (
    <h_flex
      id={PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID}
      w_full
      h={heightPx}
      flex_none
      items_center
      gap={BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_GAP_PX}
      px={BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_HORIZONTAL_PADDING_PX}
      border_t={1}
      border_color={fade($theme.border, 0.4)}
      role="button"
      accessibility_label={COPY.externalPorts}
      tab_index={0}
      cursor_pointer
      hover={(style) => style.bg($theme.hover)}
      on_click={(_event, cx) => onToggle(cx)}
      on_key_down={(event, cx) => {
        if (event.key !== "enter" && event.key !== "space") return;
        onToggle(cx);
        cx.stop_propagation();
      }}
    >
      <svg path={chevron} size={iconSizePx} flex_none text_color={$theme.muted} />
      <div
        text_size={BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_LABEL_TEXT_SIZE_PX}
        font_medium
        text_color={$theme.muted}
      >
        {COPY.externalPorts}
      </div>
      <div flex_1 />
      <div
        flex_none
        font_family={monoFont}
        text_size={BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_COUNT_TEXT_SIZE_PX}
        text_color={$theme.dim}
      >
        {String(view.externalCount)}
      </div>
    </h_flex>
  );
}

function portNumberCell(
  port: Port,
  monoFont: string,
  { widthPx = BOTTOM_PORTS__PANEL_PORT_NUMBER_WIDTH_PX }: { widthPx?: number } = {},
) {
  return (
    <div
      w={widthPx}
      flex_none
      pt={BOTTOM_PORTS__PANEL_PORT_NUMBER_TOP_PADDING_PX}
      font_family={monoFont}
      text_size={BOTTOM_PORTS__PANEL_PORT_NUMBER_TEXT_SIZE_PX}
      font_semibold
      text_color={$theme.foreground}
    >
      {String(port.port)}
    </div>
  );
}

type PortDetailsOptions = {
  external: boolean;
  actions: NativeElement | false;
  focus?: FocusHandle;
};

function portDetails(
  port: Port,
  { external, actions, focus }: PortDetailsOptions,
  { nameHeightPx = BOTTOM_PORTS__PANEL_ROW_NAME_HEIGHT_PX }: { nameHeightPx?: number } = {},
) {
  const name = port.processName ?? (port.pid ? `PID ${port.pid}` : COPY.unknownProcess);
  return (
    <v_flex flex_1 min_w={0} gap={BOTTOM_PORTS__PANEL_ROW_DETAIL_GAP_PX}>
      <h_flex relative w_full h={nameHeightPx} items_center>
        {hoverTooltip(
          div()
            .min_w(0)
            .truncate()
            .text_size(BOTTOM_PORTS__PANEL_ROW_NAME_TEXT_SIZE_PX)
            .text_color($theme.muted)
            .when(Boolean(focus), (element) => element.track_focus(focus!).tab_index(0))
            .child(name),
          name,
          { offset: 4 },
        )}
        {actions}
      </h_flex>
      <div
        min_w={0}
        truncate
        text_size={BOTTOM_PORTS__PANEL_ROW_ADDRESS_TEXT_SIZE_PX}
        text_color={$theme.dim}
      >
        {external ? port.kind : addressForPort(port)}
      </div>
    </v_flex>
  );
}

type PortsDropdownMenuProps = Readonly<{
  overlay: string;
  panelWidth: number | undefined;
  focusHandle: FocusHandle | undefined;
  empty: NativeElement | null;
  rows: readonly NativeElement[];
  externalTrigger: NativeElement;
  externalRows: readonly NativeElement[];
  header: NativeElement;
  bodyHeight: number;
  closePanel: () => void;
}>;

export function PortsDropdownMenu({
  overlay,
  panelWidth,
  focusHandle,
  empty,
  rows,
  externalTrigger,
  externalRows,
  header,
  bodyHeight,
  closePanel,
}: PortsDropdownMenuProps): NativeElement {
  const body = [...(empty ? [empty] : []), ...rows, externalTrigger, ...externalRows];
  const panel = (
    <v_flex
      id={BOTTOM_PORTS__PORTS_POPOVER_ID}
      role="dialog"
      accessibility_label={COPY.title}
      w={panelWidth ?? BOTTOM_PORTS__PANEL_WIDTH_PX}
      bg={$theme.popover}
      border_1
      border_color={$theme.border}
      rounded={BOTTOM_PORTS__PANEL_RADIUS_PX}
      overflow_hidden
      track_focus={focusHandle}
      on_key_down={(event, eventCx) => {
        if (event.key !== "escape") return;
        closePanel();
        eventCx.stop_propagation();
      }}
    >
      {header.flex_none()}
      <v_flex
        id={BOTTOM_PORTS__PORTS_LIST_ID}
        h={bodyHeight}
        flex_shrink={1}
        min_h={0}
        overflow_y_scrollbar
      >
        {body}
      </v_flex>
    </v_flex>
  );
  return footerPanelFrame(overlay, panel);
}

export default class PortsButton {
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
    const view = sections(this.ports);
    const label = buttonTooltip(view);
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
      .when(expanded, (el) => activeIconButtonStyle(el, $theme.foreground, $theme.background))
      .when(!expanded, (el) => el.text_color($theme.muted).hover(footerControlHover))
      .on_mouse_down("left", (event) => {
        this.pointer = { position: event.position, bounds: event.bounds };
      })
      .on_click(() => {
        const pointer = this.pointer;
        this.pointer = undefined;
        this.openPanel(pointer);
      })
      .child(this.arrow.anchorTarget(buttonIcon(this.scanning)))
      .child(
        <div
          text_size={BOTTOM_PORTS__BUTTON_COUNT_TEXT_SIZE_PX}
          font_family={this.mono()}
          font_medium
        >
          {String(view.workspaceCount)}
        </div>,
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
    return portIconButton({ id, icon, label, onActivate });
  }

  header(view: PortSections) {
    return panelHeader(this.headerActions(view));
  }

  private headerActions(view: PortSections) {
    return panelHeaderActions(view, () => this.closePanel());
  }

  groupHeader(group: PortSections["groups"][number], first: boolean) {
    return groupHeader(group, {
      first,
      goToWorktreeButton: this.iconButton(
        `${BOTTOM_PORTS__GO_TO_WORKTREE_BUTTON_ID_PREFIX}${group.spaceId}`,
        "folder-open",
        COPY.goToWorktree,
        () => this.goToSpace(group.spaceId),
      ),
      monoFont: this.mono(),
    });
  }

  ExternalPortsCollapsibleTrigger(view: PortSections) {
    return externalPortsTrigger(view, {
      externalOpen: this.externalOpen,
      monoFont: this.mono(),
      onToggle: (cx) => this.toggleExternal(cx),
    });
  }

  portListItem(port: Port, external: boolean) {
    const hovered = this.hoveredPortId === port.id;
    const focus = this.rowFocusHandles.get(port.id);
    const actionsVisible = hovered || Boolean(focus?.is_focused());
    return (
      <h_flex
        id={`${PORTS__LIST_ITEM_ID_PREFIX}${port.id}`}
        w_full
        h={BOTTOM_PORTS__PANEL_ROW_HEIGHT_PX}
        flex_none
        items_start
        gap={BOTTOM_PORTS__PANEL_ROW_GAP_PX}
        px={BOTTOM_PORTS__PANEL_ROW_HORIZONTAL_PADDING_PX}
        py={BOTTOM_PORTS__PANEL_ROW_VERTICAL_PADDING_PX}
        rounded={BOTTOM_PORTS__PANEL_ROW_RADIUS_PX}
        bg={hovered ? $theme.hover : undefined}
        track_focus={focus}
        on_hover={(isHovered, cx) => {
          let next = this.hoveredPortId;
          if (isHovered) next = port.id;
          else if (this.hoveredPortId === port.id) next = null;
          if (next !== this.hoveredPortId) {
            this.hoveredPortId = next;
            cx.notify();
          }
        }}
      >
        {portNumberCell(port, this.mono())}
        {portDetails(port, {
          external,
          actions: actionsVisible && this.rowActions(port),
          focus,
        })}
      </h_flex>
    );
  }

  rowActions(port: Port) {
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
    return (
      <h_flex
        absolute
        right={0}
        top={0}
        bottom={0}
        items_center
        gap={BOTTOM_PORTS__PANEL_ROW_ACTIONS_GAP_PX}
        px={BOTTOM_PORTS__PANEL_ROW_ACTIONS_HORIZONTAL_PADDING_PX}
        rounded={BOTTOM_PORTS__PANEL_ROW_ACTIONS_RADIUS_PX}
        border_1
        border_color={fade($theme.border, 0.4)}
        bg={$theme.popover}
      >
        {actions}
      </h_flex>
    );
  }

  emptyBody(view: PortSections) {
    if (this.scanError && this.ports.length === 0) {
      return (
        <div
          px={BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX}
          py={BOTTOM_PORTS__PANEL_ERROR_VERTICAL_PADDING_PX}
          text_size={BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX}
          text_color={$theme.muted}
        >
          {fillPortsCopy(COPY.scanUnavailable, { value0: "Local", value1: this.scanError })}
        </div>
      );
    }
    if (view.groups.length > 0) return null;
    return (
      <div
        px={BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX}
        py={BOTTOM_PORTS__PANEL_EMPTY_VERTICAL_PADDING_PX}
        w_full
        text_size={BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX}
        text_center
        text_color={$theme.muted}
      >
        {this.scanning || this.scanned === null ? COPY.scanning : COPY.noWorkspacePorts}
      </div>
    );
  }

  externalRows(view: PortSections): NativeElement[] {
    if (!this.externalOpen) return [];
    if (view.external.length === 0)
      return [
        <div
          px={BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX}
          py={BOTTOM_PORTS__PANEL_EXTERNAL_EMPTY_VERTICAL_PADDING_PX}
          text_size={BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX}
          text_color={$theme.muted}
        >
          {COPY.noExternalPorts}
        </div>,
      ];
    return view.external.map((port) => this.portListItem(port, true));
  }

  renderPanel() {
    const view = sections(this.ports);
    const empty = this.emptyBody(view);
    const rows: NativeElement[] = [];
    for (const [index, group] of view.groups.entries()) {
      rows.push(this.groupHeader(group, index === 0));
      for (const port of group.ports) rows.push(this.portListItem(port, false));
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
    return (
      <PortsDropdownMenu
        overlay={String(panelProps()?.overlay ?? "")}
        panelWidth={panelProps()?.panelWidth}
        focusHandle={this.focusHandle}
        empty={empty}
        rows={rows}
        externalTrigger={this.ExternalPortsCollapsibleTrigger(view)}
        externalRows={this.externalRows(view)}
        header={this.header(view)}
        bodyHeight={bodyHeight}
        closePanel={() => this.closePanel()}
      />
    );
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
