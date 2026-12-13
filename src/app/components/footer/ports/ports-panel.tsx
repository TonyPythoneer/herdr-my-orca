import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
} from "@/settings/definitions/product-assets";
import {
  BOTTOM_PORTS__BUTTON_ICON_SIZE_PX,
  BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS,
  BOTTOM_PORTS__ROW_ACTION_BUTTON_BORDER_RADIUS_PX,
  BOTTOM_PORTS__ROW_ACTION_BUTTON_SIZE_PX,
  BOTTOM_PORTS__ROW_ACTION_ICON_SIZE_PX,
  BOTTOM_PORTS__PANEL_CLOSE_BUTTON_RADIUS_PX,
  BOTTOM_PORTS__PANEL_CLOSE_BUTTON_SIZE_PX,
  BOTTOM_PORTS__PANEL_CLOSE_BUTTON_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_COUNT_TEXT_SIZE_PX,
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
  BOTTOM_PORTS__PANEL_RADIUS_PX,
  BOTTOM_PORTS__PANEL_PORT_NUMBER_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_PORT_NUMBER_TOP_PADDING_PX,
  BOTTOM_PORTS__PANEL_PORT_NUMBER_WIDTH_PX,
  BOTTOM_PORTS__PANEL_ROW_ADDRESS_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_ROW_DETAIL_GAP_PX,
  BOTTOM_PORTS__PANEL_ROW_NAME_HEIGHT_PX,
  BOTTOM_PORTS__PANEL_ROW_NAME_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_TITLE_GAP_PX,
  BOTTOM_PORTS__PANEL_TITLE_ICON_SIZE_PX,
  BOTTOM_PORTS__PANEL_TITLE_TEXT_SIZE_PX,
  BOTTOM_PORTS__PANEL_WIDTH_PX,
} from "@/settings/ui-settings/bottom-ports-layout";
import {
  BOTTOM_PORTS__CLOSE_BUTTON_ID,
  BOTTOM_PORTS__PORTS_LIST_ID,
  BOTTOM_PORTS__PORTS_POPOVER_ID,
} from "@/settings/definitions/ui-ids/bottom-ports-ids";
import { PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID } from "@/settings/definitions/ui-ids/ports-ids";
import { div, type ClickEvent, type Context, type FocusHandle, type NativeElement } from "gpui-kit";
import { props as hostProps } from "herdr";
import { addressForPort, sections, type Port } from "@/app/services/workspace/ports";
import { OButton } from "@/app/components/button";
import { fadeColor } from "@/app/runtime/theme-color";
import { hoverTooltip } from "@/app/components/hover-tooltip";
import { footerPanelFrame } from "@/app/components/footer/status-bar/footer-panel";
import { fillPortsCopy, PORTS_COPY as COPY } from "@/app/components/footer/ports/ports-copy";

const ICON = PRODUCT_ASSET_PREFIX__ASSETS;
const PLUG_ICON = `${ICON}plug--right-sidebar-placeholders.svg`;

type PanelProps = {
  panel?: boolean;
  externalOpen?: boolean;
  overlay?: string;
  panelWidth?: number;
};
type PortSections = ReturnType<typeof sections>;

export function panelProps(): PanelProps | null | undefined {
  return hostProps() as PanelProps | null | undefined;
}

export const fade = fadeColor;

export function buttonTooltip(view: PortSections): string {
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

export function buttonIcon(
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

type PortButtonSizes = { iconSizePx?: number; buttonSizePx?: number };

type PortButtonOptions = {
  id: string;
  icon: string;
  label: string;
  onActivate: (event: ClickEvent, cx: Context) => void;
};

export function portButton(
  { id, icon, label, onActivate }: PortButtonOptions,
  {
    iconSizePx = BOTTOM_PORTS__ROW_ACTION_ICON_SIZE_PX,
    buttonSizePx = BOTTOM_PORTS__ROW_ACTION_BUTTON_SIZE_PX,
  }: PortButtonSizes = {},
) {
  return hoverTooltip(
    <OButton
      shape="icon"
      id={id}
      label={label}
      icon={<svg path={`${ICON}${icon}.svg`} size={iconSizePx} flex_none />}
      boxSizePx={buttonSizePx}
      boxRadiusPx={BOTTOM_PORTS__ROW_ACTION_BUTTON_BORDER_RADIUS_PX}
      onClick={onActivate}
    />,
    label,
    { offset: 4 },
  );
}

type PanelHeaderSizes = { heightPx?: number; titleIconSizePx?: number };

export function panelHeader(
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

export function panelHeaderActions(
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
        <OButton
          shape="icon"
          id={BOTTOM_PORTS__CLOSE_BUTTON_ID}
          label={COPY.close}
          icon="×"
          boxSizePx={closeButtonSizePx}
          boxRadiusPx={BOTTOM_PORTS__PANEL_CLOSE_BUTTON_RADIUS_PX}
          boxBorderColor={$theme.border}
          boxBackground={$theme.raised}
          boxColor={$theme.foreground}
          boxFontSizePx={BOTTOM_PORTS__PANEL_CLOSE_BUTTON_TEXT_SIZE_PX}
          onClick={onClose}
        />,
        COPY.close,
        { offset: 4 },
      )}
    </h_flex>
  );
}

type GroupHeaderOptions = { first: boolean; goToWorktreeButton: NativeElement; monoFont: string };

export function groupHeader(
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

export function externalPortsTrigger(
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

export function portNumberCell(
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

export function portDetails(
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
