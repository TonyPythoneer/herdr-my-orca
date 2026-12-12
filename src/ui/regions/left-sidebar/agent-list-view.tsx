import {
  PRODUCT_ASSET__BOT_SVG,
  PRODUCT_ASSET__DOWNLOAD_SVG,
  PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG,
  PRODUCT_ASSET__HARD_DRIVE_SVG,
  PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG,
  PRODUCT_ASSET__SETTINGS_SVG,
} from "@/config/definitions/product-assets";
import {
  ADD_PROVIDER_SELECTION_KEY,
  PROVIDER_SELECTION_KEY_PREFIX,
} from "@/config/definitions/agent-settings-selection";
import {
  AGENT_SETTINGS__ADD_MORE_SELECTION_PROVIDER_ID,
  AGENT_SETTINGS__ADD_PROVIDER_ROW_ID,
  AGENT_SETTINGS__AGENT_ENABLE_SWITCH_ID_PREFIX,
  AGENT_SETTINGS__AGENT_ROW_ID_PREFIX,
  AGENT_SETTINGS__AGENT_SELECTION_INDICATOR_ID_PREFIX,
  AGENT_SETTINGS__AVATAR_HIGHLIGHT_ID_PREFIX,
  AGENT_SETTINGS__GLOBAL_AVATAR_HIGHLIGHT_ID,
  AGENT_SETTINGS__GLOBAL_ROW_ID,
  AGENT_SETTINGS__GLOBAL_SELECTION_INDICATOR_ID,
  AGENT_SETTINGS__GROUP_PANEL_ID_PREFIX,
  AGENT_SETTINGS__GROUP_PANEL_MODEL_PROVIDERS_ID,
  AGENT_SETTINGS__GROUP_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_ROW_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_SELECTION_INDICATOR_ID_PREFIX,
  AGENT_SETTINGS__SELECT_AGENT_ID_PREFIX,
  AGENT_SETTINGS__OPEN_GLOBAL_SETTINGS_BUTTON_ID,
  AGENT_SETTINGS__SELECT_GLOBAL_ID,
  AGENT_SETTINGS__SELECT_PROVIDER_ID_PREFIX,
  AGENT_SETTINGS__SIDEBAR_ID,
  AGENT_SETTINGS__SIDEBAR_INSTALL_AGENT_ID_PREFIX,
} from "@/config/definitions/ui-ids/agent-settings-ids";
import { div, type Color, type Context, type MouseMoveEvent, type NativeElement } from "gpui-kit";
import type { ScrollHandle } from "gpui-base";
import { appHome } from "herdr";
import { logoIcon } from "@/ui/components/logo-icon";
import {
  agentListGeometry,
  agentListViewport,
  agentListRows,
  agentListControl,
  type AgentListControl,
  type AgentListGeometry,
  type AgentListRow,
} from "@/ui/regions/left-sidebar/agent-list";
import * as SidebarUI from "@/config/ui-settings/agent-settings/sidebar";
import { hoverHighlight } from "@/ui/components/selection-ui";
import { OSwitch } from "@/ui/components/switch";
import { TOGGLE_SWITCH__WIDTH_PX } from "@/config/ui-settings/primitives/toggle-switch-geometry";
import {
  applyAgentListOrder,
  dragSlot,
  moveInOrder,
  persistAgentListOrder,
  readAgentListOrder,
} from "@/stores/agent/sidebar-order";

export type AgentListTheme = {
  accent: Color;
  blocked: Color;
  border: Color;
  dim: Color;
  done: Color;
  foreground: Color;
  hover: Color;
  muted: Color;
  raised: Color;
  ring: Color;
  surface: Color;
};

export type ProviderRow = {
  id: string;
  name?: string;
  health?: string | null;
  iconPath?: string | null;
};

export type AgentListOwner = {
  hoveredAgentId: string | null;
  agentListControlHover?: string | null;
  agentListDrag?: {
    group: "unofficial" | "providers";
    key: string;
    base: string[];
    pressOffset: number;
    pointerY: number;
  } | null;
  agentListDisplayed?: { unofficial?: string[]; providers?: string[] };
  agentListSelection: string;
  readonly litellmEnabled: boolean;
  officialAgentListOpen?: boolean;
  unofficialAgentListOpen?: boolean;
  providerAgentListOpen?: boolean;
  officialAgentListScroll: ScrollHandle;
  unofficialAgentListScroll: ScrollHandle;
  providerAgentListScroll: ScrollHandle;
  selectAgentList(key: string, cx: Context): void;
  toggleEnabled(row: AgentListRow, cx: Context): void;
};

type AgentListState = {
  global: boolean;
  selected: boolean;
  hovered: boolean;
  logoButtonHovered: boolean;
  geometry: AgentListGeometry;
  label: string;
};

type ProviderState = {
  id: string;
  key: string;
  label: string;
  healthColor: Color;
  src: string;
  geometry: AgentListGeometry;
  selected: boolean;
  hovered: boolean;
};

type RowSizes = { rowWidthPx?: number; rowHeightPx?: number };

type SidebarWidthSizes = { sidebarWidthPx?: number };

type IndicatorSizes = { indicatorWidthPx?: number };

const MOTION = { duration: 200, easing: "ease-out" } as const;
const LITELLM_ICON = PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG;
const LOGO_BUTTON_RIGHT =
  (SidebarUI.SIDEBAR__WIDTH_PX + SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX) / 2;
const HEALTH_LABEL: Record<string, string | undefined> = {
  healthy: "Healthy",
  checking: "Checking",
  unhealthy: "Unhealthy",
  unknown: "Not checked",
};

function litellmBadge(
  t: AgentListTheme,
  size = 14,
  { insetPx = 1 }: { insetPx?: number } = {},
): NativeElement {
  return (
    <div
      absolute
      right={insetPx}
      bottom={insetPx}
      size={size}
      rounded_full
      bg={t.surface}
      border_2
      border_color={t.surface}
      flex
      items_center
      justify_center
      tooltip="LiteLLM enabled"
    >
      <img path={LITELLM_ICON} w={size - 4} h={size - 4} rounded_full />
    </div>
  );
}

function hoverTracker(owner: AgentListOwner, key: string) {
  return (inside: boolean, cx: Context) => {
    if (!inside && owner.hoveredAgentId !== key) return;
    const next = inside ? key : null;
    if (next === owner.hoveredAgentId) return;
    owner.hoveredAgentId = next;
    cx.notify();
  };
}

function getAgentSelectionState(owner: AgentListOwner, row: AgentListRow): AgentListState {
  const global = row.key === "global";
  const selected = owner.agentListSelection === row.key;
  const hovered = owner.hoveredAgentId === row.key;
  return {
    global,
    selected,
    hovered,
    logoButtonHovered: hovered && owner.agentListControlHover !== row.key,
    geometry: agentListGeometry(selected, hovered),
    label: global ? "Global Agent Settings" : (row.name ?? ""),
  };
}

function indicator(
  id: string,
  g: AgentListGeometry,
  t: AgentListTheme,
  { indicatorWidthPx = SidebarUI.SELECTION_INDICATOR__WIDTH_PX }: IndicatorSizes = {},
): NativeElement {
  return (
    <div absolute left={g.indicatorLeft} top={0} bottom={0} w={indicatorWidthPx} flex items_center>
      <div
        id={id}
        w_full
        h={g.indicatorHeight}
        rounded_r={indicatorWidthPx}
        bg={t.foreground}
        transition={["height", MOTION]}
      />
    </div>
  );
}

type SelectableAvatarOptions = {
  id: string;
  geometry: Pick<AgentListGeometry, "logoButtonLeft" | "logoButtonTop">;
  label: string;
  fill: Color;
  radius: number;
  onSelect: (cx: Context) => void;
};

function selectableAvatar(
  options: SelectableAvatarOptions,
  { sizePx = SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX }: { sizePx?: number } = {},
): NativeElement {
  return (
    <div
      id={options.id}
      absolute
      left={options.geometry.logoButtonLeft}
      top={options.geometry.logoButtonTop}
      size={sizePx}
      rounded={options.radius}
      bg={options.fill}
      flex
      items_center
      justify_center
      cursor_pointer
      role="button"
      accessibility_label={options.label}
      tooltip={options.label}
      on_click={(_e, cx) => options.onSelect(cx)}
    />
  );
}

function agentLogoButton(
  owner: AgentListOwner,
  row: AgentListRow,
  t: AgentListTheme,
  logoButtonFill: Color,
  s: AgentListState,
): NativeElement {
  const selectId = s.global
    ? AGENT_SETTINGS__SELECT_GLOBAL_ID
    : `${AGENT_SETTINGS__SELECT_AGENT_ID_PREFIX}${row.key}`;
  const highlightId = s.global
    ? AGENT_SETTINGS__GLOBAL_AVATAR_HIGHLIGHT_ID
    : `${AGENT_SETTINGS__AVATAR_HIGHLIGHT_ID_PREFIX}${row.key}`;
  return selectableAvatar({
    id: selectId,
    geometry: s.geometry,
    label: s.label,
    fill: logoButtonFill,
    radius: SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX,
    onSelect: (cx) => owner.selectAgentList(row.key, cx),
  })
    .child(
      <div
        id={highlightId}
        absolute
        inset_0
        rounded={SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX}
        bg={t.hover}
        opacity={s.selected || s.logoButtonHovered ? 1 : 0}
        transition={["opacity", MOTION]}
      />,
    )
    .child(agentLogoGlyph(owner, row, t, s));
}

function agentLogoGlyph(
  owner: AgentListOwner,
  row: AgentListRow,
  t: AgentListTheme,
  s: AgentListState,
  { globalIconSizePx = SidebarUI.GLOBAL_LOGO__ICON_SIZE_PX }: { globalIconSizePx?: number } = {},
): NativeElement {
  const logoOpacity = row.installed ? undefined : SidebarUI.AGENT_LOGO__MISSING_OPACITY;
  return (
    <div size_full relative flex items_center justify_center>
      {s.global ? (
        <svg path={PRODUCT_ASSET__BOT_SVG} size={globalIconSizePx} text_color={t.foreground} />
      ) : (
        <div opacity={logoOpacity}>{logoIcon(row, SidebarUI.AGENT_LOGO__SIZE_PX, t)}</div>
      )}
      {!s.global && owner.litellmEnabled && litellmBadge(t)}
    </div>
  );
}

export function agentListItem(
  owner: AgentListOwner,
  row: AgentListRow,
  t: AgentListTheme,
  logoButtonFill: Color = t.raised,
  {
    rowWidthPx = SidebarUI.SIDEBAR__WIDTH_PX,
    rowHeightPx = SidebarUI.ROW__HEIGHT_PX,
  }: RowSizes = {},
): NativeElement {
  const s = getAgentSelectionState(owner, row);
  const control = s.global || row.installed === undefined ? null : agentListControl(row);
  return (
    <div
      id={
        s.global
          ? AGENT_SETTINGS__GLOBAL_ROW_ID
          : `${AGENT_SETTINGS__AGENT_ROW_ID_PREFIX}${row.key}`
      }
      relative
      w={rowWidthPx}
      h={rowHeightPx}
      flex_none
      on_hover={hoverTracker(owner, row.key)}
    >
      {indicator(
        s.global
          ? AGENT_SETTINGS__GLOBAL_SELECTION_INDICATOR_ID
          : `${AGENT_SETTINGS__AGENT_SELECTION_INDICATOR_ID_PREFIX}${row.key}`,
        s.geometry,
        t,
      )}
      {agentLogoButton(owner, row, t, logoButtonFill, s)}
      {agentAvailabilityAction(owner, row, t, control, s.label)}
    </div>
  );
}

function getProviderHealthStatusColor(health: string, t: AgentListTheme): Color {
  const tones: Record<string, Color | undefined> = {
    healthy: t.done,
    checking: t.accent,
    unhealthy: t.blocked,
    unknown: t.dim,
  };
  return tones[health] ?? t.dim;
}

function providerState(
  owner: AgentListOwner,
  provider: ProviderRow,
  t: AgentListTheme,
): ProviderState {
  const key = `${PROVIDER_SELECTION_KEY_PREFIX}${provider.id}`;
  const selected = owner.agentListSelection === key;
  const hovered = owner.hoveredAgentId === key;
  const health = provider.health ?? "unknown";
  const home = `${appHome()}/`;
  const iconPath = provider.iconPath ?? "";
  return {
    id: provider.id,
    key,
    selected,
    hovered,
    geometry: agentListGeometry(selected, hovered),
    label: `${provider.name || "Model provider"} · ${HEALTH_LABEL[health] ?? "Not checked"}`,
    healthColor: getProviderHealthStatusColor(health, t),
    src: iconPath.startsWith(home) ? iconPath.slice(home.length) : iconPath,
  };
}

type ProviderLogoSizes = {
  avatarImageSizePx?: number;
  healthDotSizePx?: number;
  healthDotInsetPx?: number;
};

function providerLogo(
  owner: AgentListOwner,
  s: ProviderState,
  t: AgentListTheme,
  { avatarImageSizePx = 28, healthDotSizePx = 11, healthDotInsetPx = 2 }: ProviderLogoSizes = {},
): NativeElement {
  return selectableAvatar({
    id: `${AGENT_SETTINGS__SELECT_PROVIDER_ID_PREFIX}${s.id}`,
    geometry: s.geometry,
    label: s.label,
    fill: t.surface,
    radius: SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX,
    onSelect: (cx) => owner.selectAgentList(s.key, cx),
  }).child(
    <div size_full relative flex items_center justify_center>
      {hoverHighlight(
        s.hovered && !s.selected,
        t,
        SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX,
      )}
      {s.src ? (
        <img path={s.src} w={avatarImageSizePx} h={avatarImageSizePx} rounded={6} />
      ) : (
        <svg path={PRODUCT_ASSET__HARD_DRIVE_SVG} size={avatarImageSizePx} text_color={t.muted} />
      )}
      <div
        absolute
        right={healthDotInsetPx}
        bottom={healthDotInsetPx}
        size={healthDotSizePx}
        rounded_full
        bg={s.healthColor}
        border_2
        border_color={t.raised}
        tooltip={s.label}
      />
    </div>,
  );
}

function providerItem(
  owner: AgentListOwner,
  provider: ProviderRow,
  t: AgentListTheme,
  {
    rowWidthPx = SidebarUI.SIDEBAR__WIDTH_PX,
    rowHeightPx = SidebarUI.ROW__HEIGHT_PX,
  }: RowSizes = {},
): NativeElement {
  const s = providerState(owner, provider, t);
  return (
    <div
      id={`${AGENT_SETTINGS__PROVIDER_ROW_ID_PREFIX}${provider.id}`}
      relative
      w={rowWidthPx}
      h={rowHeightPx}
      flex_none
      on_hover={hoverTracker(owner, s.key)}
    >
      {indicator(
        `${AGENT_SETTINGS__PROVIDER_SELECTION_INDICATOR_ID_PREFIX}${provider.id}`,
        s.geometry,
        t,
      )}
      {providerLogo(owner, s, t)}
    </div>
  );
}

function providerAddItem(
  owner: AgentListOwner,
  t: AgentListTheme,
  {
    rowWidthPx = SidebarUI.SIDEBAR__WIDTH_PX,
    rowHeightPx = SidebarUI.ROW__HEIGHT_PX,
    indicatorWidthPx = SidebarUI.SELECTION_INDICATOR__WIDTH_PX,
  }: RowSizes & IndicatorSizes = {},
): NativeElement {
  const key = ADD_PROVIDER_SELECTION_KEY;
  const selected = owner.agentListSelection === key;
  const hovered = owner.hoveredAgentId === key;
  const g = agentListGeometry(selected, hovered);
  return (
    <div
      id={AGENT_SETTINGS__ADD_PROVIDER_ROW_ID}
      relative
      w={rowWidthPx}
      h={rowHeightPx}
      flex_none
      on_hover={hoverTracker(owner, key)}
    >
      <div
        absolute
        left={g.indicatorLeft}
        top={0}
        bottom={0}
        w={indicatorWidthPx}
        flex
        items_center
      >
        <div
          w_full
          h={g.indicatorHeight}
          rounded_r={indicatorWidthPx}
          bg={t.foreground}
          transition={["height", MOTION]}
        />
      </div>
      {selectableAvatar({
        id: AGENT_SETTINGS__ADD_MORE_SELECTION_PROVIDER_ID,
        geometry: g,
        label: "Add model provider",
        fill: t.surface,
        radius: SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX,
        onSelect: (cx) => owner.selectAgentList(key, cx),
      })
        .rounded_full()
        .border_1()
        .border_dashed()
        .border_color(t.border)
        .hover((s) => s.bg(t.hover).border_color(t.accent))
        .text_size(23)
        .line_height("23px")
        .text_color(selected || hovered ? t.accent : t.muted)
        .child("+")}
    </div>
  );
}

function controlHover(owner: AgentListOwner, key: string, hovered: boolean, cx: Context): void {
  const next = hovered ? key : null;
  if (next === (owner.agentListControlHover ?? null)) return;
  owner.agentListControlHover = next;
  cx.notify();
}

type GlobalActionSizes = { topPx?: number; buttonSizePx?: number; iconSizePx?: number };

function globalAction(
  owner: AgentListOwner,
  t: AgentListTheme,
  label: string,
  { topPx = 39, buttonSizePx = 20, iconSizePx = 12 }: GlobalActionSizes = {},
): NativeElement {
  return (
    <div
      id={AGENT_SETTINGS__OPEN_GLOBAL_SETTINGS_BUTTON_ID}
      role="button"
      accessibility_label={label}
      absolute
      left={LOGO_BUTTON_RIGHT - 20}
      top={topPx}
      size={buttonSizePx}
      rounded_full
      bg={t.raised}
      border_1
      border_color={t.border}
      flex
      items_center
      justify_center
      cursor_pointer
      tooltip={label}
      on_click={(_e, cx) => owner.selectAgentList("global", cx)}
    >
      <svg path={PRODUCT_ASSET__SETTINGS_SVG} size={iconSizePx} text_color={t.muted} />
    </div>
  );
}

function AgentAvailabilitySwitch(
  owner: AgentListOwner,
  row: AgentListRow,
  t: AgentListTheme,
  checked: boolean,
): NativeElement {
  return (
    <OSwitch
      size="sm"
      id={`${AGENT_SETTINGS__AGENT_ENABLE_SWITCH_ID_PREFIX}${row.key}`}
      label={"Enable " + row.name}
      checked={checked}
      onHoverChange={(hovered, cx) => controlHover(owner, row.key, hovered, cx)}
      onUpdateChecked={() => undefined}
      onClick={(_e, cx) => {
        cx.stop_propagation();
        owner.toggleEnabled(row, cx);
      }}
    />
  )
    .absolute()
    .left(LOGO_BUTTON_RIGHT - TOGGLE_SWITCH__WIDTH_PX)
    .top(SidebarUI.ENABLE_SWITCH__TOP_OFFSET_PX);
}

type InstallSlotSizes = {
  slotWidthPx?: number;
  slotHeightPx?: number;
  buttonSizePx?: number;
  iconSizePx?: number;
};

function installHit(
  t: AgentListTheme,
  {
    slotWidthPx = 30,
    slotHeightPx = 27,
    buttonSizePx = 22,
    iconSizePx = 14,
  }: InstallSlotSizes = {},
): NativeElement {
  return (
    <h_flex w={slotWidthPx} h={slotHeightPx} items_center justify_center>
      <div
        size={buttonSizePx}
        rounded_full
        bg={t.raised}
        border_1
        border_color={t.border}
        hover={(s) => s.border_color(t.foreground)}
        flex
        items_center
        justify_center
        text_color={t.accent}
      >
        <svg path={PRODUCT_ASSET__DOWNLOAD_SVG} size={iconSizePx} />
      </div>
    </h_flex>
  );
}

type InstallActionSizes = { topPx?: number; widthPx?: number; heightPx?: number };

function installAction(
  owner: AgentListOwner,
  row: AgentListRow,
  t: AgentListTheme,
  { topPx = 33, widthPx = 30, heightPx = 27 }: InstallActionSizes = {},
): NativeElement {
  const hit = installHit(t);
  const action = row.homepage ? (
    <Link
      id={`${AGENT_SETTINGS__SIDEBAR_INSTALL_AGENT_ID_PREFIX}${row.key}`}
      href={row.homepage}
      tooltip={"Install " + row.name}
    >
      {hit}
    </Link>
  ) : (
    <div
      id={`${AGENT_SETTINGS__SIDEBAR_INSTALL_AGENT_ID_PREFIX}${row.key}`}
      role="button"
      accessibility_label={"Install " + row.name}
      tooltip={"Install " + row.name}
      cursor_pointer
      on_click={(_e, cx) => {
        cx.stop_propagation();
        owner.selectAgentList(row.key, cx);
      }}
    >
      {hit}
    </div>
  );
  return (
    <div
      absolute
      left={LOGO_BUTTON_RIGHT - 26}
      top={topPx}
      w={widthPx}
      h={heightPx}
      flex
      items_center
      justify_center
      on_hover={(hovered, cx) => controlHover(owner, row.key, hovered, cx)}
    >
      {action}
    </div>
  );
}

function agentAvailabilityAction(
  owner: AgentListOwner,
  row: AgentListRow,
  t: AgentListTheme,
  control: AgentListControl | null,
  label: string,
): NativeElement {
  if (row.key === "global") return globalAction(owner, t, label);
  if (control?.kind === "switch") return AgentAvailabilitySwitch(owner, row, t, control.checked);
  if (control?.kind === "install") return installAction(owner, row, t);
  return <div size={0} />;
}

type CollapsibleTriggerOptions = {
  t: AgentListTheme;
  folderBoxSizePx?: number;
  folderIconSizePx?: number;
  rowWidthPx?: number;
  rowHeightPx?: number;
};

function agentGroupCollapsibleTrigger(
  id: string,
  action: string,
  toggle: (cx: Context) => void,
  badge: NativeElement,
  {
    t,
    folderBoxSizePx = 32,
    folderIconSizePx = 25,
    rowWidthPx = SidebarUI.SIDEBAR__WIDTH_PX,
    rowHeightPx = SidebarUI.ROW__HEIGHT_PX,
  }: CollapsibleTriggerOptions,
): NativeElement {
  return (
    <div
      id={id}
      relative
      w={rowWidthPx}
      h={rowHeightPx}
      flex_none
      flex
      items_center
      justify_center
      cursor_pointer
      role="button"
      accessibility_label={action}
      tooltip={action}
      on_click={(_e, cx) => toggle(cx)}
    >
      <div relative size={folderBoxSizePx} flex items_center justify_center>
        <svg
          path={PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG}
          size={folderIconSizePx}
          text_color={t.accent}
        />
        {badge}
      </div>
    </div>
  );
}

function agentGroupCollapsiblePanel(
  list: NativeElement,
  open: boolean,
  height: number,
  { sidebarWidthPx = SidebarUI.SIDEBAR__WIDTH_PX }: SidebarWidthSizes = {},
): NativeElement {
  return div()
    .relative()
    .w(sidebarWidthPx)
    .h(open ? height : 0)
    .overflow_hidden()
    .transition("height", MOTION)
    .opacity(open ? 1 : 0)
    .transition("opacity", MOTION)
    .child(
      <div relative w={sidebarWidthPx} h={height} overflow_hidden>
        {list}
      </div>,
    );
}

type CollapsibleGroupOptions = {
  open: boolean;
  height: number;
  t: AgentListTheme;
  sidebarWidthPx?: number;
  groupLeftOffsetPx?: number;
  groupWidthPx?: number;
};

function agentGroupCollapsible(
  folder: NativeElement,
  list: NativeElement,
  {
    open,
    height,
    t,
    sidebarWidthPx = SidebarUI.SIDEBAR__WIDTH_PX,
    groupLeftOffsetPx = SidebarUI.GROUP__LEFT_OFFSET_PX,
    groupWidthPx = SidebarUI.GROUP__WIDTH_PX,
  }: CollapsibleGroupOptions,
): NativeElement {
  return (
    <div relative w={sidebarWidthPx} flex_none mb={SidebarUI.GROUP__GAP_PX}>
      <div
        absolute
        left={groupLeftOffsetPx}
        w={groupWidthPx}
        top={0}
        bottom={0}
        rounded={SidebarUI.GROUP__RADIUS_PX}
        bg={t.raised}
      />
      <v_flex w={sidebarWidthPx}>
        {folder}
        {agentGroupCollapsiblePanel(list, open, height)}
      </v_flex>
    </div>
  );
}

type AgentListSwapGroup = "unofficial" | "providers";

// Drag to reorder (like a todo list): grab a row, it follows the pointer, and the other rows slide
// to make room. Release commits the order on screen to the saved "rail.order".
function handleSidebarDragStart(
  owner: AgentListOwner,
  group: AgentListSwapGroup,
  key: string,
  pressOffset: number,
  cx: Context,
): void {
  const base = owner.agentListDisplayed?.[group] ?? [];
  const index = base.indexOf(key);
  if (index < 0) return;
  owner.agentListDrag = {
    group,
    key,
    base,
    pressOffset,
    pointerY: index * SidebarUI.ROW__HEIGHT_PX + pressOffset,
  };
  cx.notify();
}

function handleSidebarDragMove(
  owner: AgentListOwner,
  group: AgentListSwapGroup,
  e: MouseMoveEvent,
  cx: Context,
): void {
  const drag = owner.agentListDrag;
  if (!drag || drag.group !== group) return;
  drag.pointerY = e.local_position?.y ?? drag.pointerY;
  cx.notify();
}

function handleSidebarDragEnd(owner: AgentListOwner, cx: Context): void {
  const drag = owner.agentListDrag;
  owner.agentListDrag = null;
  if (drag) {
    const target = dragSlot(
      drag.pointerY,
      drag.pressOffset,
      SidebarUI.ROW__HEIGHT_PX,
      drag.base.length,
    );
    const next = moveInOrder(drag.base, drag.key, target);
    if (next.some((key, i) => key !== drag.base[i])) {
      persistAgentListOrder({ ...readAgentListOrder(), [drag.group]: next });
    }
  }
  cx.notify();
}

// The rows of a draggable group. Each row sits in its slot; the dragged row sits under the pointer
// and is lifted with a shadow, while the others move to the slots the drag order gives them.
function draggableRowsFrame(
  rowCount: number,
  rows: NativeElement[],
  {
    sidebarWidthPx = SidebarUI.SIDEBAR__WIDTH_PX,
    rowHeightPx = SidebarUI.ROW__HEIGHT_PX,
  }: RowSizes & SidebarWidthSizes = {},
): NativeElement {
  return (
    <div relative w={sidebarWidthPx} h={rowCount * rowHeightPx}>
      {rows}
    </div>
  );
}

function DraggableAgentGroupRows<T>(
  owner: AgentListOwner,
  group: AgentListSwapGroup,
  items: readonly T[],
  keyOf: (item: T) => string,
  render: (item: T) => NativeElement,
): NativeElement {
  const drag =
    owner.agentListDrag && owner.agentListDrag.group === group ? owner.agentListDrag : null;
  const byKey = new Map(items.map((item) => [keyOf(item), item]));
  const keys = drag
    ? moveInOrder(
        drag.base,
        drag.key,
        dragSlot(drag.pointerY, drag.pressOffset, SidebarUI.ROW__HEIGHT_PX, drag.base.length),
      )
    : items.map(keyOf);
  return draggableRowsFrame(
    keys.length,
    keys.map((key, slot) => {
      const dragged = drag?.key === key;
      const top =
        drag && dragged ? drag.pointerY - drag.pressOffset : slot * SidebarUI.ROW__HEIGHT_PX;
      const item = byKey.get(key);
      return div()
        .absolute()
        .left(0)
        .top(top)
        .w(SidebarUI.SIDEBAR__WIDTH_PX)
        .h(SidebarUI.ROW__HEIGHT_PX)
        .when(!dragged, (el) => el.transition("top", MOTION))
        .when(dragged, (el) => el.shadow_lg())
        .on_mouse_down("left", (e, cx) =>
          handleSidebarDragStart(owner, group, key, e.local_position?.y ?? 0, cx),
        )
        .when(item !== undefined, (el) => el.child(render(item!)));
    }),
  );
}

function agentGroupPanel({
  owner,
  category,
  scroll,
  overflow,
  rowElements,
  draggable,
  widthPx = SidebarUI.SIDEBAR__WIDTH_PX,
}: {
  owner: AgentListOwner;
  category: string;
  scroll: ScrollHandle;
  overflow: boolean;
  rowElements: NativeElement[];
  draggable: boolean;
  widthPx?: number;
}): NativeElement {
  if (!draggable)
    return (
      <v_flex
        id={`${AGENT_SETTINGS__GROUP_PANEL_ID_PREFIX}${category}`}
        w={widthPx}
        track_scroll={scroll}
        absolute={overflow}
        inset_0={overflow}
        overflow_y_scroll={overflow}
      >
        {rowElements}
      </v_flex>
    );
  return (
    <v_flex
      id={`${AGENT_SETTINGS__GROUP_PANEL_ID_PREFIX}${category}`}
      on_mouse_move={(e, cx) => handleSidebarDragMove(owner, "unofficial", e, cx)}
      on_mouse_up={["left", (_e, cx) => handleSidebarDragEnd(owner, cx)]}
      w={widthPx}
      track_scroll={scroll}
      absolute={overflow}
      inset_0={overflow}
      overflow_y_scroll={overflow}
    >
      {rowElements}
    </v_flex>
  );
}

function agentCategoryGroup(
  owner: AgentListOwner,
  category: "official" | "unofficial",
  rows: AgentListRow[],
  scroll: ScrollHandle,
  t: AgentListTheme,
): NativeElement {
  const title = category === "official" ? "Official" : "Unofficial";
  const key = category === "official" ? "officialAgentListOpen" : "unofficialAgentListOpen";
  const open = owner[key] !== false;
  const action = `${open ? "Collapse" : "Expand"} ${title}`;
  const medal = category === "official" ? "🏅" : "🥉";
  const isUnofficial = category === "unofficial";
  const rowsInGroup = agentListRows(rows);
  const displayed = isUnofficial
    ? applyAgentListOrder(rowsInGroup, readAgentListOrder().unofficial, (row) => row.key)
    : rowsInGroup;
  if (isUnofficial)
    owner.agentListDisplayed = {
      ...owner.agentListDisplayed,
      unofficial: displayed.map((row) => row.key),
    };
  const { height, scroll: overflow } = agentListViewport(displayed.length);
  const folder = agentGroupCollapsibleTrigger(
    `${AGENT_SETTINGS__GROUP_TRIGGER_ID_PREFIX}${category}`,
    action,
    (cx) => {
      owner[key] = !open;
      cx.notify();
    },
    categoryMedalBadge(medal),
    { t },
  );
  const rowElements: NativeElement[] = isUnofficial
    ? [
        DraggableAgentGroupRows(
          owner,
          "unofficial",
          displayed,
          (row) => row.key,
          (row) => agentListItem(owner, row, t, t.surface),
        ),
      ]
    : displayed.map((row) => agentListItem(owner, row, t, t.surface));
  const list = agentGroupPanel({
    owner,
    category,
    scroll,
    overflow,
    rowElements,
    draggable: isUnofficial,
  });
  return agentGroupCollapsible(folder, list, { open, height, t });
}

function categoryMedalBadge(
  medal: string,
  { rightPx = -7, bottomPx = -6 }: { rightPx?: number; bottomPx?: number } = {},
): NativeElement {
  return (
    <div absolute right={rightPx} bottom={bottomPx} text_size={20}>
      {medal}
    </div>
  );
}

type ProvidersBadgeSizes = {
  rightPx?: number;
  bottomPx?: number;
  badgeSizePx?: number;
  iconSizePx?: number;
};

function providersBadge(
  t: AgentListTheme,
  { rightPx = -7, bottomPx = -6, badgeSizePx = 20, iconSizePx = 12 }: ProvidersBadgeSizes = {},
): NativeElement {
  return (
    <div
      absolute
      right={rightPx}
      bottom={bottomPx}
      size={badgeSizePx}
      rounded_full
      bg={t.raised}
      border_1
      border_color={t.border}
      flex
      items_center
      justify_center
    >
      <svg path={PRODUCT_ASSET__HARD_DRIVE_SVG} size={iconSizePx} text_color={t.muted} />
    </div>
  );
}

function modelProviderGroup(
  owner: AgentListOwner,
  providers: ProviderRow[],
  t: AgentListTheme,
  { sidebarWidthPx = SidebarUI.SIDEBAR__WIDTH_PX }: SidebarWidthSizes = {},
): NativeElement {
  const open = owner.providerAgentListOpen !== false;
  const action = `${open ? "Collapse" : "Expand"} Model providers`;
  const displayed = applyAgentListOrder(
    providers,
    readAgentListOrder().providers,
    (provider) => provider.id,
  );
  owner.agentListDisplayed = {
    ...owner.agentListDisplayed,
    providers: displayed.map((provider) => provider.id),
  };
  const { height, scroll: overflow } = agentListViewport(displayed.length + 1);
  const folder = agentGroupCollapsibleTrigger(
    `${AGENT_SETTINGS__GROUP_TRIGGER_ID_PREFIX}model-providers`,
    action,
    (cx) => {
      owner.providerAgentListOpen = !open;
      cx.notify();
    },
    providersBadge(t),
    { t },
  );
  const list = (
    <v_flex
      id={AGENT_SETTINGS__GROUP_PANEL_MODEL_PROVIDERS_ID}
      on_mouse_move={(e, cx) => handleSidebarDragMove(owner, "providers", e, cx)}
      on_mouse_up={["left", (_e, cx) => handleSidebarDragEnd(owner, cx)]}
      w={sidebarWidthPx}
      track_scroll={owner.providerAgentListScroll}
      absolute={overflow}
      inset_0={overflow}
      overflow_y_scroll={overflow}
    >
      {DraggableAgentGroupRows(
        owner,
        "providers",
        displayed,
        (provider) => provider.id,
        (provider) => providerItem(owner, provider, t),
      )}
      {providerAddItem(owner, t)}
    </v_flex>
  );
  return agentGroupCollapsible(folder, list, { open, height, t });
}

function agentListDivider(
  t: AgentListTheme,
  { widthPx = 32, thicknessPx = 2 }: { widthPx?: number; thicknessPx?: number } = {},
): NativeElement {
  return <div w={widthPx} h={thicknessPx} my={5} mx_auto rounded_full bg={t.border} />;
}

function agentListFrame(
  t: AgentListTheme,
  children: NativeElement[],
  { sidebarWidthPx = SidebarUI.SIDEBAR__WIDTH_PX }: SidebarWidthSizes = {},
): NativeElement {
  return (
    <v_flex
      id={AGENT_SETTINGS__SIDEBAR_ID}
      w={sidebarWidthPx}
      flex_none
      min_h={0}
      bg={t.surface}
      overflow_y_scrollbar
    >
      {children}
    </v_flex>
  );
}

export function agentListView(
  owner: AgentListOwner,
  official: AgentListRow[],
  unofficial: AgentListRow[],
  providers: ProviderRow[],
  t: AgentListTheme,
): NativeElement {
  const agentKeys = new Set(["global"]);
  const uniqueAgents = (rows: AgentListRow[]) =>
    rows.filter((row) => {
      if (agentKeys.has(row.key)) return false;
      agentKeys.add(row.key);
      return true;
    });
  const officialRows = uniqueAgents(official);
  const unofficialRows = uniqueAgents(unofficial);
  const providerIds = new Set<string>();
  const providerRows = providers.filter((provider) => {
    if (providerIds.has(provider.id)) return false;
    providerIds.add(provider.id);
    return true;
  });
  return agentListFrame(t, [
    agentListItem(owner, { key: "global" }, t),
    agentListDivider(t),
    agentCategoryGroup(owner, "official", officialRows, owner.officialAgentListScroll, t),
    agentCategoryGroup(owner, "unofficial", unofficialRows, owner.unofficialAgentListScroll, t),
    agentListDivider(t),
    modelProviderGroup(owner, providerRows, t),
  ]);
}
