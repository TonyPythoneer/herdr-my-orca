import {
  ADD_PROVIDER_SELECTION_KEY,
  PROVIDER_SELECTION_KEY_PREFIX,
} from "../../config/definitions/agent-settings-selection.js";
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
  AGENT_SETTINGS__SELECT_GLOBAL_ID,
  AGENT_SETTINGS__SELECT_PROVIDER_ID_PREFIX,
  AGENT_SETTINGS__SIDEBAR_ID,
  AGENT_SETTINGS__SIDEBAR_INSTALL_AGENT_ID_PREFIX,
} from "../../config/definitions/ui-ids/agent-settings-ids.js";
import {
  div,
  svg,
  image,
  type Color,
  type Context,
  type MouseMoveEvent,
  type NativeElement,
} from "gpui-kit";
import { h_flex, v_flex, Link, type ScrollHandle } from "gpui-base";
import { appHome } from "herdr";
import {
  agentListGeometry,
  agentListViewport,
  agentListRows,
  agentListControl,
  type AgentListControl,
  type AgentListGeometry,
  type AgentListRow,
} from "./agent-rail.js";
import * as SidebarUI from "../../config/ui-settings/agent-settings/sidebar.js";
import { hoverHighlight } from "../../primitives/selection-ui.js";
import {
  applyAgentListOrder,
  dragSlot,
  moveInOrder,
  persistAgentListOrder,
  readAgentListOrder,
} from "../../services/agent-settings/sidebar-order.js";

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
  agentListHover: string | null;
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

const MOTION = { duration: 200, easing: "ease-out" } as const;
const LITELLM_ICON = "mods/orca-assets/litellm_favicon_light_32.png";
const LOGO_BUTTON_RIGHT =
  (SidebarUI.SIDEBAR__WIDTH_PX + SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX) / 2;
const HEALTH_LABEL: Record<string, string | undefined> = {
  healthy: "Healthy",
  checking: "Checking",
  unhealthy: "Unhealthy",
  unknown: "Not checked",
};

function litellmBadge(t: AgentListTheme, size = 14): NativeElement {
  return div()
    .absolute()
    .right(1)
    .bottom(1)
    .size(size)
    .rounded_full()
    .bg(t.surface)
    .border_2()
    .border_color(t.surface)
    .flex()
    .items_center()
    .justify_center()
    .tooltip("LiteLLM enabled")
    .child(
      image(LITELLM_ICON)
        .w(size - 4)
        .h(size - 4)
        .rounded_full(),
    );
}

function icon(row: AgentListRow, size: number, t: AgentListTheme): NativeElement {
  if (row.icon)
    return row.tint
      ? svg(row.icon).size(size).flex_none().text_color(t.muted)
      : image(row.icon).w(size).h(size).flex_none().rounded(3);
  return div()
    .size(size)
    .flex_none()
    .rounded(3)
    .bg(t.raised)
    .flex()
    .items_center()
    .justify_center()
    .text_size(Math.round(size * 0.55))
    .text_color(t.muted)
    .child((row.name ?? "?").slice(0, 1).toUpperCase());
}

function hoverTracker(owner: AgentListOwner, key: string) {
  return (inside: boolean, cx: Context) => {
    if (!inside && owner.agentListHover !== key) return;
    const next = inside ? key : null;
    if (next === owner.agentListHover) return;
    owner.agentListHover = next;
    cx.notify();
  };
}

function getAgentSelectionState(owner: AgentListOwner, row: AgentListRow): AgentListState {
  const global = row.key === "global";
  const selected = owner.agentListSelection === row.key;
  const hovered = owner.agentListHover === row.key;
  return {
    global,
    selected,
    hovered,
    logoButtonHovered: hovered && owner.agentListControlHover !== row.key,
    geometry: agentListGeometry(selected, hovered),
    label: global ? "Global Agent Settings" : (row.name ?? ""),
  };
}

function indicator(id: string, g: AgentListGeometry, t: AgentListTheme): NativeElement {
  return div()
    .absolute()
    .left(g.indicatorLeft)
    .top(0)
    .bottom(0)
    .w(SidebarUI.SELECTION_INDICATOR__WIDTH_PX)
    .flex()
    .items_center()
    .child(
      div()
        .id(id)
        .w_full()
        .h(g.indicatorHeight)
        .rounded_r(SidebarUI.SELECTION_INDICATOR__WIDTH_PX)
        .bg(t.foreground)
        .transition("height", MOTION),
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
  return div()
    .id(selectId)
    .absolute()
    .left(s.geometry.logoButtonLeft)
    .top(s.geometry.logoButtonTop)
    .size(SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX)
    .rounded(SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX)
    .bg(logoButtonFill)
    .flex()
    .items_center()
    .justify_center()
    .cursor_pointer()
    .role("button")
    .accessibility_label(s.label)
    .tooltip(s.label)
    .on_click((_e, cx) => owner.selectAgentList(row.key, cx))
    .child(
      div()
        .id(
          s.global
            ? AGENT_SETTINGS__GLOBAL_AVATAR_HIGHLIGHT_ID
            : `${AGENT_SETTINGS__AVATAR_HIGHLIGHT_ID_PREFIX}${row.key}`,
        )
        .absolute()
        .inset_0()
        .rounded(SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX)
        .bg(t.hover)
        .opacity(s.selected || s.logoButtonHovered ? 1 : 0)
        .transition("opacity", MOTION),
    )
    .child(
      div()
        .size_full()
        .relative()
        .flex()
        .items_center()
        .justify_center()
        .child(
          s.global
            ? svg("mods/orca-assets/bot.svg").size(25).text_color(t.foreground)
            : div()
                .when(!row.installed, (el) => el.opacity(0.45))
                .child(icon(row, 28, t)),
        )
        .when(!s.global && owner.litellmEnabled, (el) => el.child(litellmBadge(t))),
    );
}

export function agentListItem(
  owner: AgentListOwner,
  row: AgentListRow,
  t: AgentListTheme,
  logoButtonFill: Color = t.raised,
): NativeElement {
  const s = getAgentSelectionState(owner, row);
  const control = s.global || row.installed === undefined ? null : agentListControl(row);
  return div()
    .id(
      s.global ? AGENT_SETTINGS__GLOBAL_ROW_ID : `${AGENT_SETTINGS__AGENT_ROW_ID_PREFIX}${row.key}`,
    )
    .relative()
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .h(SidebarUI.ROW__HEIGHT_PX)
    .flex_none()
    .on_hover(hoverTracker(owner, row.key))
    .child(
      indicator(
        s.global
          ? AGENT_SETTINGS__GLOBAL_SELECTION_INDICATOR_ID
          : `${AGENT_SETTINGS__AGENT_SELECTION_INDICATOR_ID_PREFIX}${row.key}`,
        s.geometry,
        t,
      ),
    )
    .child(agentLogoButton(owner, row, t, logoButtonFill, s))
    .child(agentAvailabilityAction(owner, row, t, control, s.label));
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
  const hovered = owner.agentListHover === key;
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

function providerLogo(owner: AgentListOwner, s: ProviderState, t: AgentListTheme): NativeElement {
  return div()
    .id(`${AGENT_SETTINGS__SELECT_PROVIDER_ID_PREFIX}${s.id}`)
    .absolute()
    .left(s.geometry.logoButtonLeft)
    .top(s.geometry.logoButtonTop)
    .size(SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX)
    .rounded(SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX)
    .bg(t.surface)
    .flex()
    .items_center()
    .justify_center()
    .cursor_pointer()
    .role("button")
    .accessibility_label(s.label)
    .tooltip(s.label)
    .on_click((_e, cx) => owner.selectAgentList(s.key, cx))
    .child(
      div()
        .size_full()
        .relative()
        .flex()
        .items_center()
        .justify_center()
        .child(
          hoverHighlight(
            s.hovered && !s.selected,
            t,
            SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX,
          ),
        )
        .child(
          s.src
            ? image(s.src).w(28).h(28).rounded(6)
            : svg("mods/orca-assets/hard-drive.svg").size(28).text_color(t.muted),
        )
        .child(
          div()
            .absolute()
            .right(2)
            .bottom(2)
            .size(11)
            .rounded_full()
            .bg(s.healthColor)
            .border_2()
            .border_color(t.raised)
            .tooltip(s.label),
        ),
    );
}

function providerItem(
  owner: AgentListOwner,
  provider: ProviderRow,
  t: AgentListTheme,
): NativeElement {
  const s = providerState(owner, provider, t);
  return div()
    .id(`${AGENT_SETTINGS__PROVIDER_ROW_ID_PREFIX}${provider.id}`)
    .relative()
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .h(SidebarUI.ROW__HEIGHT_PX)
    .flex_none()
    .on_hover(hoverTracker(owner, s.key))
    .child(
      indicator(
        `${AGENT_SETTINGS__PROVIDER_SELECTION_INDICATOR_ID_PREFIX}${provider.id}`,
        s.geometry,
        t,
      ),
    )
    .child(providerLogo(owner, s, t));
}

function providerAddItem(owner: AgentListOwner, t: AgentListTheme): NativeElement {
  const key = ADD_PROVIDER_SELECTION_KEY;
  const selected = owner.agentListSelection === key;
  const hovered = owner.agentListHover === key;
  const g = agentListGeometry(selected, hovered);
  return div()
    .id(AGENT_SETTINGS__ADD_PROVIDER_ROW_ID)
    .relative()
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .h(SidebarUI.ROW__HEIGHT_PX)
    .flex_none()
    .on_hover(hoverTracker(owner, key))
    .child(
      div()
        .absolute()
        .left(g.indicatorLeft)
        .top(0)
        .bottom(0)
        .w(SidebarUI.SELECTION_INDICATOR__WIDTH_PX)
        .flex()
        .items_center()
        .child(
          div()
            .w_full()
            .h(g.indicatorHeight)
            .rounded_r(SidebarUI.SELECTION_INDICATOR__WIDTH_PX)
            .bg(t.foreground)
            .transition("height", MOTION),
        ),
    )
    .child(
      div()
        .id(AGENT_SETTINGS__ADD_MORE_SELECTION_PROVIDER_ID)
        .absolute()
        .left(g.logoButtonLeft)
        .top(g.logoButtonTop)
        .size(SidebarUI.AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX)
        .rounded_full()
        .border_1()
        .border_dashed()
        .border_color(t.border)
        .bg(t.surface)
        .flex()
        .items_center()
        .justify_center()
        .cursor_pointer()
        .role("button")
        .accessibility_label("Add model provider")
        .tooltip("Add model provider")
        .on_click((_e, cx) => owner.selectAgentList(key, cx))
        .hover((s) => s.bg(t.hover).border_color(t.accent))
        .text_size(23)
        .line_height("23px")
        .text_color(selected || hovered ? t.accent : t.muted)
        .child("+"),
    );
}

function controlHover(owner: AgentListOwner, key: string, hovered: boolean, cx: Context): void {
  const next = hovered ? key : null;
  if (next === (owner.agentListControlHover ?? null)) return;
  owner.agentListControlHover = next;
  cx.notify();
}

function globalAction(owner: AgentListOwner, t: AgentListTheme, label: string): NativeElement {
  return div()
    .absolute()
    .left(LOGO_BUTTON_RIGHT - 20)
    .top(39)
    .size(20)
    .rounded_full()
    .bg(t.raised)
    .border_1()
    .border_color(t.border)
    .flex()
    .items_center()
    .justify_center()
    .cursor_pointer()
    .tooltip(label)
    .on_click((_e, cx) => owner.selectAgentList("global", cx))
    .child(svg("mods/orca-assets/settings.svg").size(12).text_color(t.muted));
}

function AgentAvailabilitySwitch(
  owner: AgentListOwner,
  row: AgentListRow,
  t: AgentListTheme,
  checked: boolean,
): NativeElement {
  const switchLeft = LOGO_BUTTON_RIGHT - SidebarUI.ENABLE_SWITCH__WIDTH_PX;
  return div()
    .id(`${AGENT_SETTINGS__AGENT_ENABLE_SWITCH_ID_PREFIX}${row.key}`)
    .absolute()
    .left(switchLeft)
    .top(SidebarUI.ENABLE_SWITCH__TOP_OFFSET_PX)
    .w(SidebarUI.ENABLE_SWITCH__WIDTH_PX)
    .h(SidebarUI.ENABLE_SWITCH__HEIGHT_PX)
    .flex()
    .items_center()
    .justify_center()
    .role("switch")
    .checked(checked)
    .accessibility_label("Enable " + row.name)
    .on_hover((hovered, cx) => controlHover(owner, row.key, hovered, cx))
    .cursor_pointer()
    .on_click((_e, cx) => {
      cx.stop_propagation();
      owner.toggleEnabled(row, cx);
    })
    .child(
      div()
        .relative()
        .w(SidebarUI.ENABLE_SWITCH__WIDTH_PX)
        .h(SidebarUI.ENABLE_SWITCH__HEIGHT_PX)
        .rounded_full()
        .bg(checked ? t.accent : t.ring)
        .border_1()
        .border_color(checked ? t.accent : t.ring)
        .hover((s) => s.border_color(t.foreground))
        .child(
          div()
            .absolute()
            .top(SidebarUI.ENABLE_SWITCH_THUMB__INSET_PX)
            .left(
              checked
                ? SidebarUI.ENABLE_SWITCH__WIDTH_PX -
                    SidebarUI.ENABLE_SWITCH_THUMB__SIZE_PX -
                    SidebarUI.ENABLE_SWITCH_THUMB__CHECKED_RIGHT_OFFSET_PX
                : SidebarUI.ENABLE_SWITCH_THUMB__INSET_PX,
            )
            .size(SidebarUI.ENABLE_SWITCH_THUMB__SIZE_PX)
            .rounded_full()
            .bg(t.foreground)
            .transition("left", MOTION),
        ),
    );
}

function installAction(owner: AgentListOwner, row: AgentListRow, t: AgentListTheme): NativeElement {
  const glyph = div()
    .size(22)
    .rounded_full()
    .bg(t.raised)
    .border_1()
    .border_color(t.border)
    .hover((s) => s.border_color(t.foreground))
    .flex()
    .items_center()
    .justify_center()
    .text_color(t.accent)
    .child(svg("mods/orca-assets/download.svg").size(14));
  const hit = h_flex().w(30).h(27).items_center().justify_center().child(glyph);
  const action = row.homepage
    ? Link.new(`${AGENT_SETTINGS__SIDEBAR_INSTALL_AGENT_ID_PREFIX}${row.key}`)
        .href(row.homepage)
        .tooltip("Install " + row.name)
        .child(hit)
    : div()
        .id(`${AGENT_SETTINGS__SIDEBAR_INSTALL_AGENT_ID_PREFIX}${row.key}`)
        .role("button")
        .accessibility_label("Install " + row.name)
        .tooltip("Install " + row.name)
        .cursor_pointer()
        .on_click((_e, cx) => {
          cx.stop_propagation();
          owner.selectAgentList(row.key, cx);
        })
        .child(hit);
  return div()
    .absolute()
    .left(LOGO_BUTTON_RIGHT - 26)
    .top(33)
    .w(30)
    .h(27)
    .flex()
    .items_center()
    .justify_center()
    .on_hover((hovered, cx) => controlHover(owner, row.key, hovered, cx))
    .child(action);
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
  return div().size(0);
}

function agentGroupCollapsibleTrigger(
  id: string,
  action: string,
  toggle: (cx: Context) => void,
  badge: NativeElement,
  t: AgentListTheme,
): NativeElement {
  return div()
    .id(id)
    .relative()
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .h(SidebarUI.ROW__HEIGHT_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .cursor_pointer()
    .role("button")
    .accessibility_label(action)
    .tooltip(action)
    .on_click((_e, cx) => toggle(cx))
    .child(
      div()
        .relative()
        .size(32)
        .flex()
        .items_center()
        .justify_center()
        .child(
          svg("mods/orca-assets/folder--orca-sidebar-projects.svg").size(25).text_color(t.accent),
        )
        .child(badge),
    );
}

function agentGroupCollapsiblePanel(
  list: NativeElement,
  open: boolean,
  height: number,
): NativeElement {
  return div()
    .relative()
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .h(open ? height : 0)
    .overflow_hidden()
    .transition("height", MOTION)
    .opacity(open ? 1 : 0)
    .transition("opacity", MOTION)
    .child(div().relative().w(SidebarUI.SIDEBAR__WIDTH_PX).h(height).overflow_hidden().child(list));
}

function agentGroupCollapsible(
  folder: NativeElement,
  list: NativeElement,
  open: boolean,
  height: number,
  t: AgentListTheme,
): NativeElement {
  return div()
    .relative()
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .flex_none()
    .mb(SidebarUI.GROUP__GAP_PX)
    .child(
      div()
        .absolute()
        .left(SidebarUI.GROUP__LEFT_OFFSET_PX)
        .w(SidebarUI.GROUP__WIDTH_PX)
        .top(0)
        .bottom(0)
        .rounded(SidebarUI.GROUP__RADIUS_PX)
        .bg(t.raised),
    )
    .child(
      v_flex()
        .w(SidebarUI.SIDEBAR__WIDTH_PX)
        .child(folder)
        .child(agentGroupCollapsiblePanel(list, open, height)),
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
  return div()
    .relative()
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .h(keys.length * SidebarUI.ROW__HEIGHT_PX)
    .children(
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
    div().absolute().right(-7).bottom(-6).text_size(20).child(medal),
    t,
  );
  const list = v_flex()
    .id(`${AGENT_SETTINGS__GROUP_PANEL_ID_PREFIX}${category}`)
    .when(isUnofficial, (el) =>
      el
        .on_mouse_move((e, cx) => handleSidebarDragMove(owner, "unofficial", e, cx))
        .on_mouse_up("left", (_e, cx) => handleSidebarDragEnd(owner, cx)),
    )
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .track_scroll(scroll)
    .when(overflow, (inner) => inner.absolute().inset_0().overflow_y_scroll())
    .children(
      isUnofficial
        ? [
            DraggableAgentGroupRows(
              owner,
              "unofficial",
              displayed,
              (row) => row.key,
              (row) => agentListItem(owner, row, t, t.surface),
            ),
          ]
        : displayed.map((row) => agentListItem(owner, row, t, t.surface)),
    );
  return agentGroupCollapsible(folder, list, open, height, t);
}

function modelProviderGroup(
  owner: AgentListOwner,
  providers: ProviderRow[],
  t: AgentListTheme,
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
    div()
      .absolute()
      .right(-7)
      .bottom(-6)
      .size(20)
      .rounded_full()
      .bg(t.raised)
      .border_1()
      .border_color(t.border)
      .flex()
      .items_center()
      .justify_center()
      .child(svg("mods/orca-assets/hard-drive.svg").size(12).text_color(t.muted)),
    t,
  );
  const list = v_flex()
    .id(AGENT_SETTINGS__GROUP_PANEL_MODEL_PROVIDERS_ID)
    .on_mouse_move((e, cx) => handleSidebarDragMove(owner, "providers", e, cx))
    .on_mouse_up("left", (_e, cx) => handleSidebarDragEnd(owner, cx))
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .track_scroll(owner.providerAgentListScroll)
    .when(overflow, (inner) => inner.absolute().inset_0().overflow_y_scroll())
    .children([
      DraggableAgentGroupRows(
        owner,
        "providers",
        displayed,
        (provider) => provider.id,
        (provider) => providerItem(owner, provider, t),
      ),
    ])
    .child(providerAddItem(owner, t));
  return agentGroupCollapsible(folder, list, open, height, t);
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
  return v_flex()
    .id(AGENT_SETTINGS__SIDEBAR_ID)
    .w(SidebarUI.SIDEBAR__WIDTH_PX)
    .flex_none()
    .min_h(0)
    .bg(t.surface)
    .overflow_y_scrollbar()
    .child(agentListItem(owner, { key: "global" }, t))
    .child(
      div()
        .w_full()
        .h(12)
        .flex()
        .items_center()
        .justify_center()
        .child(div().w(32).h(2).rounded_full().bg(t.border)),
    )
    .child(agentCategoryGroup(owner, "official", officialRows, owner.officialAgentListScroll, t))
    .child(
      agentCategoryGroup(owner, "unofficial", unofficialRows, owner.unofficialAgentListScroll, t),
    )
    .child(
      div()
        .w_full()
        .h(12)
        .flex()
        .items_center()
        .justify_center()
        .child(div().w(32).h(2).rounded_full().bg(t.border)),
    )
    .child(modelProviderGroup(owner, providerRows, t));
}
