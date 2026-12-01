import { PANE__COMMAND_ID } from "../../config/definitions/pane-commands.js";
import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";
import { MOD__ORCA_CONTEXT_MENU_ID } from "../../config/definitions/mod-ids.js";
import {
  HEADER__CLOSE_TAB_ID_PREFIX,
  HEADER__TAB_ACTIVE_ID_PREFIX,
  HEADER__TAB_COLLAPSE_BUTTON_ID_PREFIX,
  HEADER__TAB_HOVER_ID_PREFIX,
  HEADER__TAB_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_ROOT_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_ACTIVE_LAYER_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_HOVER_LAYER_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_CLOSE_TAB_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_COLLAPSE_PANE_ID_PREFIX,
} from "../../config/definitions/ui-ids/header-ids.js";
import {
  div,
  image,
  svg,
  type ClickEvent,
  type Color,
  type Context,
  type NativeElement,
} from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  openOverlay,
  panes,
  run,
  type PaneInfo,
  type Program,
  type SpaceInfo,
  type TabInfo,
} from "herdr";
import { IconButton } from "../../primitives/icon-button.js";
import { AGENT } from "../../config/definitions/agent-catalog.js";
import type { UnofficialApp } from "../../config/definitions/unofficial-apps.js";
import type { TabArrows, TabSlot } from "../../composables/tab-bar/tab-bar-scroll.js";
import {
  TAB_BAR__DIVIDER_HEIGHT_PX,
  TAB_BAR__DIVIDER_WIDTH_PX,
  TAB_BAR__DRAGGING_TAB_OPACITY,
  TAB_BAR__DROP_LINE_WIDTH_PX,
  TAB_BAR__HOVER_FADE_MS,
  TAB_BAR__HOVER_LAYER_OFFSET_PX,
  TAB_BAR__HOVER_LAYER_RADIUS_PX,
  TAB_BAR__IDLE_STATUS_DOT_SIZE_PX,
  TAB_BAR__INACTIVE_TAB_IDENTITY_OPACITY,
  TAB_BAR__PINNED_ICON_MARGIN_RIGHT_PX,
  TAB_BAR__SLIDE_MS,
  TAB_BAR__TAB_BUTTON_RADIUS_PX,
  TAB_BAR__TAB_BUTTON_SIZE_PX,
  TAB_BAR__TAB_CONTENT_GAP_PX,
  TAB_BAR__TAB_CONTENT_PADDING_X_PX,
  TAB_BAR__TAB_ICON_SIZE_PX,
  TAB_BAR__TAB_MAX_WIDTH_PX,
  TAB_BAR__TAB_MIN_WIDTH_PX,
  TAB_BAR__TAB_ROOT_PADDING_X_PX,
  TAB_BAR__TAB_STATUS_SLOT_SIZE_PX,
  TAB_BAR__TAB_TEXT_SIZE_PX,
} from "../../config/ui-settings/header/tab-bar.js";
import type { HeaderTheme, Tabs } from "./types.js";

export function tint(hex: Color, alpha: number): Color {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}

export const handleMouseDown = (_e: ClickEvent, cx: Context): void => cx.stop_propagation();

const AGENTS_WITH_ORIGINAL_LOGO_COLORS = new Set<string>(["omp", "droid", "kilo"]);
const TAB_AGENT_LOGO_ICON_PATHS: Record<string, string> = {
  [AGENT.codex]: "mods/orca-assets/codex--orca-header.svg",
  [AGENT.omp]: "mods/orca-assets/omp.svg",
  [AGENT.gemini]: "mods/orca-assets/gemini.png",
  [AGENT.cursor]: "mods/orca-assets/cursor.png",
  [AGENT.grok]: "mods/orca-assets/grok.png",
  [AGENT.qoder]: "mods/orca-assets/qoder.png",
  [AGENT.hermes]: "mods/orca-assets/hermes.png",
  [AGENT["dsh-tui"]]: "mods/orca-assets/dsh.png",
  droid: "mods/orca-assets/droid.svg",
  kilo: "mods/orca-assets/kilo.svg",
  aider: "mods/orca-assets/aider.svg",
  freebuff: "mods/orca-assets/freebuff--orca-header.png",
};

export type TabGeometry = {
  arrows: TabArrows;
  slot: TabSlot;
  activeTab: TabInfo | null;
  activeIndex: number;
  activeWidth: number;
  stickyActiveTab: boolean;
};

export type TabBarFrame = {
  t: HeaderTheme;
  shown: TabInfo[];
  space: SpaceInfo;
  tabPanes: Map<string, PaneInfo>;
  unofficialPanes: Map<unknown, UnofficialApp>;
  gapToCard: number;
  flushable: (tab: TabInfo, index: number) => boolean;
  geometry: TabGeometry;
};

export type TabMode = {
  hidden?: boolean;
  overlay?: { visualLeft: number; width: number };
  sliding?: boolean;
};

type TabItem = {
  tab: TabInfo;
  index: number;
  pane: PaneInfo | null;
  sticky: boolean;
  identity: NativeElement | null;
  label: string;
};

function agentIcon(
  app: string | null | undefined,
  program: Program | undefined,
  t: HeaderTheme,
): NativeElement | null {
  const logoIcon = app ? TAB_AGENT_LOGO_ICON_PATHS[app] : undefined;
  if (logoIcon)
    return AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app ?? "") || !logoIcon.endsWith(".svg")
      ? image(logoIcon).size(TAB_BAR__TAB_ICON_SIZE_PX)
      : svg(logoIcon).size(TAB_BAR__TAB_ICON_SIZE_PX).text_color(t.muted);
  if (!program?.icon) return null;
  return program.tint
    ? svg(program.icon).size(TAB_BAR__TAB_ICON_SIZE_PX).text_color(t.muted)
    : image(program.icon).size(TAB_BAR__TAB_ICON_SIZE_PX);
}

function ActiveTabBottomCurve(
  side: "left" | "right",
  t: HeaderTheme,
  flare: number,
): NativeElement {
  return div()
    .absolute()
    .bottom(0)
    .size(14)
    .overflow_hidden()
    .when(side === "left", (el) => el.left(-14).opacity(flare))
    .when(side === "right", (el) => el.right(-14))
    .child(
      div()
        .absolute()
        .top(-28)
        .size(56)
        .rounded_full()
        .border(14)
        .border_color(t.background)
        .when(side === "left", (el) => el.left(-28))
        .when(side === "right", (el) => el.left(-14)),
    );
}

function tabSurface(
  view: Tabs,
  { t, gapToCard, flushable }: TabBarFrame,
  { tab, index, sticky }: TabItem,
): NativeElement {
  const flush = flushable(tab, index);
  const flare = flush ? Math.min(1, gapToCard / 14) : 1;
  const fade = { duration: TAB_BAR__HOVER_FADE_MS, easing: "ease-out" as const };
  const activeLayer = div()
    .id(
      `${sticky ? HEADER__STICKY_ACTIVE_TAB_ACTIVE_LAYER_ID_PREFIX : HEADER__TAB_ACTIVE_ID_PREFIX}${tab.id}`,
    )
    .absolute()
    .top(0)
    .bottom(0)
    .left(flush && gapToCard <= 0 ? -2 : 0)
    .right(0)
    .rounded_t(14)
    .bg(t.background)
    .opacity(tab.active ? 1 : 0)
    .child(ActiveTabBottomCurve("left", t, flare))
    .child(ActiveTabBottomCurve("right", t, flare));
  const hoverLayer = div()
    .id(
      `${sticky ? HEADER__STICKY_ACTIVE_TAB_HOVER_LAYER_ID_PREFIX : HEADER__TAB_HOVER_ID_PREFIX}${tab.id}`,
    )
    .absolute()
    .top(TAB_BAR__HOVER_LAYER_OFFSET_PX)
    .bottom(TAB_BAR__HOVER_LAYER_OFFSET_PX)
    .left(0)
    .right(0)
    .rounded(TAB_BAR__HOVER_LAYER_RADIUS_PX)
    .bg(tint(t.foreground, 0.08))
    .opacity(!tab.active && view.hoveredTabId === tab.id ? 1 : 0)
    .transition("opacity", fade);
  return h_flex()
    .w_full()
    .h_full()
    .min_w(0)
    .px(TAB_BAR__TAB_CONTENT_PADDING_X_PX)
    .gap(TAB_BAR__TAB_CONTENT_GAP_PX)
    .relative()
    .items_center()
    .text_size(TAB_BAR__TAB_TEXT_SIZE_PX)
    .child(hoverLayer)
    .child(activeLayer)
    .text_color(tab.active ? t.foreground : t.muted)
    .when(!tab.active, (el) => el.hover((s) => s.text_color(t.foreground)));
}

function tabPressEvents(
  tabRoot: NativeElement,
  view: Tabs,
  { tab, index, pane }: TabItem,
  shown: TabInfo[],
  space: SpaceInfo,
): NativeElement {
  return tabRoot
    .on_mouse_down("left", (e, cx) => {
      cx.stop_propagation();
      view.pressedTabIndex = index;
      view.dropTargetTabId = tab.id;
      view.dropTargetSide = null;
      view.tabBarBounds = e.bounds;
      view.pressAt = e.position;
      view.draggedTabId = tab.id;
      view.dragTerminal = pane?.terminal ?? null;
      view.dragPane = pane?.pane ?? null;
      if (e.click_count === 2) run(HERDR__COMMAND_ID.tabRename, { id: tab.id });
      cx.notify();
    })
    .on_mouse_move((e, cx) => view.moveOverTab(tab, index, e, cx))
    .on_mouse_up("left", (_e, cx) => view.releaseTab(tab, index, shown, cx))
    .on_mouse_down("right", (_e, cx) => {
      cx.stop_propagation();
      openOverlay({
        mod: MOD__ORCA_CONTEXT_MENU_ID,
        kind: "popup",
        width: 272,
        props: { tab: "tab", target: { id: tab.id, space: space.id } },
      });
    });
}

function dropLine(view: Tabs, tab: TabInfo, index: number): NativeElement {
  return div()
    .absolute()
    .top(0)
    .bottom(0)
    .w(TAB_BAR__DROP_LINE_WIDTH_PX)
    .bg("#3b82f6")
    .when(view.dropTargetSide === "left", (line) => line.left(0))
    .when(view.dropTargetSide === "right", (line) => line.right(0));
}

function tabEvents(
  tabRoot: NativeElement,
  view: Tabs,
  frame: { shown: TabInfo[]; space: SpaceInfo },
  item: TabItem,
): NativeElement {
  const { tab, index } = item;
  const hovered = tabRoot
    .on_hover((hoveredNow, cx) => {
      if (!hoveredNow && view.hoveredTabId !== tab.id) return;
      const next = hoveredNow ? tab.id : null;
      if (next === view.hoveredTabId) return;
      view.hoveredTabId = next;
      cx.notify();
    })
    .cursor_pointer()
    .when(view.pressedTabIndex === index && view.dropTargetTabId !== null && view.dropTargetTabId !== tab.id, (el) =>
      el.cursor_grabbing().opacity(TAB_BAR__DRAGGING_TAB_OPACITY),
    );
  const middle = hovered.on_mouse_down("middle", (_e, cx) => {
    cx.stop_propagation();
    view.requestCloseTab(tab);
  });
  const withLine = middle.when(
    view.pressedTabIndex !== null && view.dropTargetTabId === tab.id && view.pressedTabIndex !== index,
    (el) => el.child(dropLine(view, tab, index)),
  );
  return tabPressEvents(withLine, view, item, frame.shown, frame.space);
}

function tabContent(tabRoot: NativeElement, view: Tabs, t: HeaderTheme, item: TabItem): NativeElement {
  const { tab, sticky, identity, label } = item;
  const statused = tabRoot
    .when(tab.status === "working", (el) =>
      el.child(
        svg("mods/orca-assets/spinner.svg")
          .size(TAB_BAR__TAB_ICON_SIZE_PX)
          .flex_none()
          .text_color("#eab308")
          .spin(1000),
      ),
    )
    .when(tab.status === "done", (el) =>
      el.child(
        svg("mods/orca-assets/circle-check.svg")
          .size(TAB_BAR__TAB_ICON_SIZE_PX)
          .flex_none()
          .text_color("#10b981"),
      ),
    )
    .when(tab.status === "blocked", (el) =>
      el.child(
        svg("mods/orca-assets/message-circle-question.svg")
          .size(TAB_BAR__TAB_ICON_SIZE_PX)
          .flex_none()
          .text_color("#ea580c"),
      ),
    )
    .when(tab.status === "idle", (el) =>
      el.child(
        div()
          .size(TAB_BAR__TAB_STATUS_SLOT_SIZE_PX)
          .flex_none()
          .flex()
          .items_center()
          .justify_center()
          .child(div().size(TAB_BAR__IDLE_STATUS_DOT_SIZE_PX).rounded(4).bg("#73737366")),
      ),
    );
  const withIdentity = identity
    ? statused.child(
        tab.active ? identity : identity.opacity(TAB_BAR__INACTIVE_TAB_IDENTITY_OPACITY),
      )
    : statused;
  return withIdentity
    .when(Boolean(tab.settled), (el) =>
      el.child(
        svg("mods/orca-assets/pin.svg")
          .size(TAB_BAR__TAB_ICON_SIZE_PX)
          .flex_none()
          .mr(TAB_BAR__PINNED_ICON_MARGIN_RIGHT_PX)
          .text_color(t.muted),
      ),
    )
    .child(div().flex_1().min_w(0).truncate().child(label))
    .when(tab.zoomed, (el) => el.child(collapseButton(view, t, tab, sticky)))
    .when(!tab.settled, (el) => el.child(closeButton(view, t, tab, sticky)));
}

function collapseButton(view: Tabs, t: HeaderTheme, tab: TabInfo, sticky: boolean): NativeElement {
  return IconButton(
    `${sticky ? HEADER__STICKY_ACTIVE_TAB_COLLAPSE_PANE_ID_PREFIX : HEADER__TAB_COLLAPSE_BUTTON_ID_PREFIX}${tab.id}`,
    "Collapse pane",
    svg("mods/orca-assets/minimize-2--orca-header.svg").size(TAB_BAR__TAB_ICON_SIZE_PX),
    {
      t,
      size: TAB_BAR__TAB_BUTTON_SIZE_PX,
      radius: TAB_BAR__TAB_BUTTON_RADIUS_PX,
      tooltip: "Collapse pane",
      color: tab.active || view.hoveredTabId === tab.id ? t.muted : t.dim,
      hoverBg: tint(t.foreground, 0.14),
      onActivate: (_e, cx) => {
        cx.stop_propagation();
        const z = (panes() ?? []).find((p) => p.tab === tab.id && p.zoomed);
        if (z) run(PANE__COMMAND_ID.zoom, { pane: z.pane });
      },
    },
  ).on_mouse_down("left", handleMouseDown);
}

function closeButton(view: Tabs, t: HeaderTheme, tab: TabInfo, sticky: boolean): NativeElement {
  return div()
    .id(
      `${sticky ? HEADER__STICKY_ACTIVE_TAB_CLOSE_TAB_ID_PREFIX : HEADER__CLOSE_TAB_ID_PREFIX}${tab.id}`,
    )
    .size(TAB_BAR__TAB_BUTTON_SIZE_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded(TAB_BAR__TAB_BUTTON_RADIUS_PX)
    .text_color(tab.active || view.hoveredTabId === tab.id ? t.muted : t.dim)
    .hover((s) => s.text_color(t.foreground).bg(tint(t.foreground, 0.14)))
    .on_mouse_down("left", handleMouseDown)
    .accessibility_label("Close")
    .tooltip("Close")
    .on_click((_e, cx) => {
      cx.stop_propagation();
      view.requestCloseTab(tab);
    })
    .child(svg("mods/orca-assets/close--orca-header.svg").size(TAB_BAR__TAB_ICON_SIZE_PX));
}

function showsDivider(
  view: Tabs,
  shown: TabInfo[],
  tab: TabInfo,
  index: number,
  mode: TabMode,
): boolean {
  if (tab.active || mode.overlay || index >= shown.length - 1) return false;
  const next = shown[index + 1];
  return !next.active && view.hoveredTabId !== tab.id && view.hoveredTabId !== next.id;
}

function divider(t: HeaderTheme): NativeElement {
  return div()
    .absolute()
    .right(0)
    .top(0)
    .bottom(0)
    .flex()
    .items_center()
    .child(
      div().w(TAB_BAR__DIVIDER_WIDTH_PX).h(TAB_BAR__DIVIDER_HEIGHT_PX).bg(tint(t.foreground, 0.14)),
    );
}

export function renderTabItem(
  view: Tabs,
  tabBar: TabBarFrame,
  tab: TabInfo,
  index: number,
  mode: TabMode,
): NativeElement {
  const { t, shown, tabPanes, unofficialPanes } = tabBar;
  const pane = tabPanes.get(tab.id) ?? null;
  const program = pane?.program;
  const unofficial = view.unofficialApp(pane, unofficialPanes);
  const label = view.getTabLabel(tab, pane, unofficial);
  const sticky = Boolean(mode.overlay);
  const identity = agentIcon(unofficial?.key ?? pane?.app, program, t);
  const item: TabItem = { tab, index, pane, sticky, identity, label };
  const surface = tabSurface(view, tabBar, item);
  const interactive = tabEvents(surface, view, tabBar, item);
  const tabRoot = tabContent(interactive, view, t, item);
  return h_flex()
    .id(`${sticky ? HEADER__STICKY_ACTIVE_TAB_ROOT_ID_PREFIX : HEADER__TAB_ID_PREFIX}${tab.id}`)
    .h_full()
    .px(TAB_BAR__TAB_ROOT_PADDING_X_PX)
    .relative()
    .items_center()
    .flex_none()
    .min_w(TAB_BAR__TAB_MIN_WIDTH_PX)
    .max_w(TAB_BAR__TAB_MAX_WIDTH_PX)
    .when(!mode.overlay, (el) =>
      el.on_size_change((size, cx) => view.measureTabWidth(tab.id, size.width, cx)),
    )
    .when(mode.overlay !== undefined, (el) =>
      mode.overlay ? el.absolute().top(0).left(mode.overlay.visualLeft).w(mode.overlay.width) : el,
    )
    .when(Boolean(mode.overlay) && Boolean(mode.sliding), (el) =>
      el.transition("left", { duration: TAB_BAR__SLIDE_MS, easing: "ease-out" as const }),
    )
    .when(Boolean(mode.hidden), (el) => el.opacity(0))
    .child(tabRoot)
    .when(showsDivider(view, shown, tab, index, mode), (el) => el.child(divider(t)));
}
