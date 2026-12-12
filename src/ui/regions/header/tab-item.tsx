import {
  PRODUCT_ASSET__AIDER_SVG,
  PRODUCT_ASSET__CIRCLE_CHECK_SVG,
  PRODUCT_ASSET__CLOSE_HEADER_SVG,
  PRODUCT_ASSET__CODEX_HEADER_SVG,
  PRODUCT_ASSET__CURSOR_SVG,
  PRODUCT_ASSET__DROID_SVG,
  PRODUCT_ASSET__DSH_SVG,
  PRODUCT_ASSET__FREEBUFF_HEADER_SVG,
  PRODUCT_ASSET__GEMINI_SVG,
  PRODUCT_ASSET__GROK_SVG,
  PRODUCT_ASSET__HERMES_SVG,
  PRODUCT_ASSET__KILO_SVG,
  PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG,
  PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG,
  PRODUCT_ASSET__OMP_SVG,
  PRODUCT_ASSET__PIN_SVG,
  PRODUCT_ASSET__QODER_SVG,
  PRODUCT_ASSET__SPINNER_SVG,
} from "@/config/definitions/product-assets";
import { PANE__COMMAND_ID } from "@/config/definitions/pane-commands";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { MOD__CONTEXT_MENU_ID } from "@/config/definitions/mod-ids";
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
} from "@/config/definitions/ui-ids/header-ids";
import type { ClickEvent, Color, Context, NativeElement } from "gpui-kit";
import {
  panes,
  type PaneInfo,
  type Program,
  type SpaceInfo,
  type Status,
  type TabInfo,
} from "herdr";
import { openOverlay, run } from "@/apis/native/herdr/core-routing";
import { OButton } from "@/ui/components/button";
import { AGENT, AGENTS_WITH_ORIGINAL_LOGO_COLORS } from "@/config/definitions/agent-catalog";
import type { UnofficialApp } from "@/config/definitions/unofficial-apps";
import type { TabArrows, TabSlot } from "@/ui/regions/header/tab-bar-scroll";
import {
  TAB_BAR__DIVIDER_HEIGHT_PX,
  TAB_BAR__DIVIDER_WIDTH_PX,
  TAB_BAR__DRAGGING_TAB_OPACITY,
  TAB_BAR__DROP_LINE_WIDTH_PX,
  TAB_BAR__HOVER_FADE_MS,
  TAB_BAR__HOVER_LAYER_OFFSET_PX,
  TAB_BAR__IDLE_STATUS_DOT_SIZE_PX,
  TAB_BAR__INACTIVE_TAB_IDENTITY_OPACITY,
  TAB_BAR__PINNED_ICON_MARGIN_RIGHT_PX,
  TAB_BAR__SLIDE_MS,
  TAB_BAR__TAB_BUTTON_SIZE_PX,
  TAB_BAR__TAB_ICON_SIZE_PX,
  TAB_BAR__TAB_MAX_WIDTH_PX,
  TAB_BAR__TAB_MIN_WIDTH_PX,
  TAB_BAR__TAB_ROOT_PADDING_X_PX,
  TAB_BAR__TAB_STATUS_SLOT_SIZE_PX,
} from "@/config/ui-settings/header/tab-bar";
import type { HeaderTheme, Tabs } from "@/ui/regions/header/types";
import {
  TAB_ITEM_BUTTON_RADIUS_PX,
  TAB_ITEM_HOVER_LAYER_RADIUS_PX,
  tabItemStyles,
} from "@/ui/regions/header/tab-item.styles";
import { resolveStyles } from "@/ui/runtime/styles";

export function tint(hex: Color, alpha: number): Color {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}

export const handleMouseDown = (_e: ClickEvent, cx: Context): void => cx.stop_propagation();

const TAB_AGENT_LOGO_ICON_PATHS: Record<string, string> = {
  [AGENT.codex]: PRODUCT_ASSET__CODEX_HEADER_SVG,
  [AGENT.omp]: PRODUCT_ASSET__OMP_SVG,
  [AGENT.gemini]: PRODUCT_ASSET__GEMINI_SVG,
  [AGENT.cursor]: PRODUCT_ASSET__CURSOR_SVG,
  [AGENT.grok]: PRODUCT_ASSET__GROK_SVG,
  [AGENT.qoder]: PRODUCT_ASSET__QODER_SVG,
  [AGENT.hermes]: PRODUCT_ASSET__HERMES_SVG,
  [AGENT["dsh-tui"]]: PRODUCT_ASSET__DSH_SVG,
  droid: PRODUCT_ASSET__DROID_SVG,
  kilo: PRODUCT_ASSET__KILO_SVG,
  aider: PRODUCT_ASSET__AIDER_SVG,
  freebuff: PRODUCT_ASSET__FREEBUFF_HEADER_SVG,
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

export function tabAgentIcon(
  app: string | null | undefined,
  program: Program | undefined,
  t: Pick<HeaderTheme, "muted">,
  { iconSizePx = TAB_BAR__TAB_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement | null {
  const logoIcon = app ? TAB_AGENT_LOGO_ICON_PATHS[app] : undefined;
  if (logoIcon)
    return AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app ?? "") || !logoIcon.endsWith(".svg") ? (
      <img path={logoIcon} size={iconSizePx} />
    ) : (
      <svg path={logoIcon} size={iconSizePx} text_color={t.muted} />
    );
  if (!program?.icon) return null;
  return program.tint ? (
    <svg path={program.icon} size={iconSizePx} text_color={t.muted} />
  ) : (
    <img path={program.icon} size={iconSizePx} />
  );
}

type BottomCurveSizes = { curveSizePx?: number; circleTopPx?: number; circleSizePx?: number };

function ActiveTabBottomCurve(
  side: "left" | "right",
  t: HeaderTheme,
  flare: number,
  { curveSizePx = 14, circleTopPx = -28, circleSizePx = 56 }: BottomCurveSizes = {},
): NativeElement {
  const circleLeft = side === "left" ? -28 : -14;
  const curveLeft = side === "left" ? -14 : undefined;
  const curveRight = side === "right" ? -14 : undefined;
  return (
    <div
      absolute
      bottom={0}
      size={curveSizePx}
      overflow_hidden
      left={curveLeft}
      right={curveRight}
      opacity={side === "left" ? flare : undefined}
    >
      <div
        absolute
        top={circleTopPx}
        left={circleLeft}
        size={circleSizePx}
        rounded_full
        border={14}
        border_color={t.background}
      />
    </div>
  );
}

function activeTabLayer(
  tab: TabInfo,
  t: HeaderTheme,
  sticky: boolean,
  { flush, gapToCard, flare }: { flush: boolean; gapToCard: number; flare: number },
): NativeElement {
  return (
    <div
      id={`${sticky ? HEADER__STICKY_ACTIVE_TAB_ACTIVE_LAYER_ID_PREFIX : HEADER__TAB_ACTIVE_ID_PREFIX}${tab.id}`}
      absolute
      top={0}
      bottom={0}
      right={0}
      left={flush && gapToCard <= 0 ? -2 : 0}
      opacity={tab.active ? 1 : 0}
      rounded_t={14}
      bg={t.background}
    >
      {ActiveTabBottomCurve("left", t, flare)}
      {ActiveTabBottomCurve("right", t, flare)}
    </div>
  );
}

function hoverTabLayer(
  view: Tabs,
  tab: TabInfo,
  t: HeaderTheme,
  sticky: boolean,
  { hoverLayerOffsetPx = TAB_BAR__HOVER_LAYER_OFFSET_PX }: { hoverLayerOffsetPx?: number } = {},
): NativeElement {
  const fade = { duration: TAB_BAR__HOVER_FADE_MS, easing: "ease-out" as const };
  return (
    <div
      id={`${sticky ? HEADER__STICKY_ACTIVE_TAB_HOVER_LAYER_ID_PREFIX : HEADER__TAB_HOVER_ID_PREFIX}${tab.id}`}
      absolute
      top={hoverLayerOffsetPx}
      bottom={hoverLayerOffsetPx}
      left={0}
      right={0}
      opacity={!tab.active && view.hoveredTabId === tab.id ? 1 : 0}
      transition={["opacity", fade]}
      rounded={TAB_ITEM_HOVER_LAYER_RADIUS_PX}
      bg={tint(t.foreground, 0.08)}
    />
  );
}

function tabSurface(
  view: Tabs,
  { t, gapToCard, flushable }: TabBarFrame,
  { tab, index, sticky }: TabItem,
  hoverLayer: NativeElement,
): NativeElement {
  const flush = flushable(tab, index);
  const flare = flush ? Math.min(1, gapToCard / 14) : 1;
  const surface = tab.active ? "active" : "inactive";
  const activeLayer = activeTabLayer(tab, t, sticky, { flush, gapToCard, flare });
  return (
    <h_flex
      w_full
      h_full
      min_w={0}
      relative
      items_center
      style={resolveStyles(tabItemStyles, { surface }).tabSurface}
    >
      {hoverLayer}
      {activeLayer}
    </h_flex>
  );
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
      const replyTerminal = panes().find((candidate) => candidate.focused)?.terminal;
      openOverlay({
        mod: MOD__CONTEXT_MENU_ID,
        kind: "popup",
        width: 272,
        props: {
          tab: "tab",
          target: {
            id: tab.id,
            space: space.id,
            ...(replyTerminal ? { replyTerminal } : {}),
          },
        },
      });
    });
}

function dropLine(
  view: Tabs,
  tab: TabInfo,
  index: number,
  { lineWidthPx = TAB_BAR__DROP_LINE_WIDTH_PX }: { lineWidthPx?: number } = {},
): NativeElement {
  return (
    <div
      absolute
      top={0}
      bottom={0}
      w={lineWidthPx}
      left={view.dropTargetSide === "left" ? 0 : undefined}
      right={view.dropTargetSide === "right" ? 0 : undefined}
      style={tabItemStyles.slots.dropLine}
    />
  );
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
    .when(
      view.pressedTabIndex === index &&
        view.dropTargetTabId !== null &&
        view.dropTargetTabId !== tab.id,
      (el) => el.cursor_grabbing().opacity(TAB_BAR__DRAGGING_TAB_OPACITY),
    );
  const middle = hovered.on_mouse_down("middle", (_e, cx) => {
    cx.stop_propagation();
    view.requestCloseTab(tab);
  });
  const withLine = middle.when(
    view.pressedTabIndex !== null &&
      view.dropTargetTabId === tab.id &&
      view.pressedTabIndex !== index,
    (el) => el.child(dropLine(view, tab, index)),
  );
  return tabPressEvents(withLine, view, item, frame.shown, frame.space);
}

type StatusMarkSizes = { iconSizePx?: number; slotSizePx?: number; dotSizePx?: number };

function statusMark(
  status: Status,
  {
    iconSizePx = TAB_BAR__TAB_ICON_SIZE_PX,
    slotSizePx = TAB_BAR__TAB_STATUS_SLOT_SIZE_PX,
    dotSizePx = TAB_BAR__IDLE_STATUS_DOT_SIZE_PX,
  }: StatusMarkSizes = {},
): NativeElement {
  switch (status) {
    case "working":
      return (
        <svg
          path={PRODUCT_ASSET__SPINNER_SVG}
          size={iconSizePx}
          flex_none
          spin={1000}
          style={resolveStyles(tabItemStyles, { status: "working" }).statusSpinner}
        />
      );
    case "done":
      return (
        <svg
          path={PRODUCT_ASSET__CIRCLE_CHECK_SVG}
          size={iconSizePx}
          flex_none
          style={resolveStyles(tabItemStyles, { status: "done" }).statusCheck}
        />
      );
    case "blocked":
      return (
        <svg
          path={PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG}
          size={iconSizePx}
          flex_none
          style={resolveStyles(tabItemStyles, { status: "blocked" }).statusQuestion}
        />
      );
    case "idle":
      return (
        <div size={slotSizePx} flex_none flex items_center justify_center>
          <div
            size={dotSizePx}
            style={resolveStyles(tabItemStyles, { status: "idle" }).statusDot}
          />
        </div>
      );
  }
}

function tabContent(
  tabRoot: NativeElement,
  view: Tabs,
  t: HeaderTheme,
  item: TabItem,
  { iconSizePx = TAB_BAR__TAB_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  const { tab, sticky, identity, label } = item;
  const statused = tab.status === null ? tabRoot : tabRoot.child(statusMark(tab.status));
  const withIdentity = identity
    ? statused.child(
        tab.active ? identity : identity.opacity(TAB_BAR__INACTIVE_TAB_IDENTITY_OPACITY),
      )
    : statused;
  return withIdentity
    .when(Boolean(tab.settled), (el) =>
      el.child(
        <svg
          path={PRODUCT_ASSET__PIN_SVG}
          size={iconSizePx}
          flex_none
          mr={TAB_BAR__PINNED_ICON_MARGIN_RIGHT_PX}
          text_color={t.muted}
        />,
      ),
    )
    .child(
      <div flex_1 min_w={0} truncate>
        {label}
      </div>,
    )
    .when(tab.zoomed, (el) => el.child(collapseButton(view, t, tab, sticky)))
    .when(!tab.settled, (el) => el.child(closeButton(view, t, tab, sticky)));
}

type TabButtonSizes = { buttonSizePx?: number; iconSizePx?: number };

function collapseButton(
  view: Tabs,
  t: HeaderTheme,
  tab: TabInfo,
  sticky: boolean,
  {
    buttonSizePx = TAB_BAR__TAB_BUTTON_SIZE_PX,
    iconSizePx = TAB_BAR__TAB_ICON_SIZE_PX,
  }: TabButtonSizes = {},
): NativeElement {
  return (
    <OButton
      shape="icon"
      id={`${sticky ? HEADER__STICKY_ACTIVE_TAB_COLLAPSE_PANE_ID_PREFIX : HEADER__TAB_COLLAPSE_BUTTON_ID_PREFIX}${tab.id}`}
      label="Collapse pane"
      icon={<svg path={PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG} size={iconSizePx} />}
      boxSizePx={buttonSizePx}
      boxRadiusPx={TAB_ITEM_BUTTON_RADIUS_PX}
      tooltip="Collapse pane"
      boxColor={tab.active || view.hoveredTabId === tab.id ? t.muted : t.dim}
      boxHoverBackground={tint(t.foreground, 0.14)}
      onClick={(_e, cx) => {
        cx.stop_propagation();
        const z = (panes() ?? []).find((p) => p.tab === tab.id && p.zoomed);
        if (z) run(PANE__COMMAND_ID.zoom, { pane: z.pane });
      }}
    />
  ).on_mouse_down("left", handleMouseDown);
}

function closeButton(
  view: Tabs,
  t: HeaderTheme,
  tab: TabInfo,
  sticky: boolean,
  {
    buttonSizePx = TAB_BAR__TAB_BUTTON_SIZE_PX,
    iconSizePx = TAB_BAR__TAB_ICON_SIZE_PX,
  }: TabButtonSizes = {},
): NativeElement {
  const color = tab.active || view.hoveredTabId === tab.id ? t.muted : t.dim;
  return (
    <div
      id={`${sticky ? HEADER__STICKY_ACTIVE_TAB_CLOSE_TAB_ID_PREFIX : HEADER__CLOSE_TAB_ID_PREFIX}${tab.id}`}
      size={buttonSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={TAB_ITEM_BUTTON_RADIUS_PX}
      text_color={color}
      hover={(s) => s.text_color(t.foreground).bg(tint(t.foreground, 0.14))}
      on_mouse_down={["left", handleMouseDown]}
      accessibility_label="Close"
      tooltip="Close"
      on_click={(_e, cx) => {
        cx.stop_propagation();
        view.requestCloseTab(tab);
      }}
    >
      <svg path={PRODUCT_ASSET__CLOSE_HEADER_SVG} size={iconSizePx} />
    </div>
  );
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

type DividerSizes = { widthPx?: number; heightPx?: number };

function divider(
  t: HeaderTheme,
  { widthPx = TAB_BAR__DIVIDER_WIDTH_PX, heightPx = TAB_BAR__DIVIDER_HEIGHT_PX }: DividerSizes = {},
): NativeElement {
  return (
    <div absolute right={0} top={0} bottom={0} flex items_center>
      <div w={widthPx} h={heightPx} bg={tint(t.foreground, 0.14)} />
    </div>
  );
}

type TabRootOptions = {
  sticky: boolean;
  tabId: string;
  mode: TabMode;
  onMeasure: (size: { width: number }, cx: Context) => void;
  children: NativeElement[];
  minWidthPx?: number;
  maxWidthPx?: number;
};

function tabRootElement({
  sticky,
  tabId,
  mode,
  onMeasure,
  children,
  minWidthPx = TAB_BAR__TAB_MIN_WIDTH_PX,
  maxWidthPx = TAB_BAR__TAB_MAX_WIDTH_PX,
}: TabRootOptions): NativeElement {
  const overlay = mode.overlay;
  return (
    <h_flex
      id={`${sticky ? HEADER__STICKY_ACTIVE_TAB_ROOT_ID_PREFIX : HEADER__TAB_ID_PREFIX}${tabId}`}
      h_full
      px={TAB_BAR__TAB_ROOT_PADDING_X_PX}
      relative
      items_center
      flex_none
      min_w={minWidthPx}
      max_w={maxWidthPx}
      on_size_change={overlay === undefined ? onMeasure : undefined}
      absolute={overlay !== undefined}
      top={overlay !== undefined ? 0 : undefined}
      left={overlay?.visualLeft}
      w={overlay?.width}
      opacity={mode.hidden ? 0 : undefined}
    >
      {children}
    </h_flex>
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
  const identity = tabAgentIcon(unofficial?.key ?? pane?.app, program, t);
  const item: TabItem = { tab, index, pane, sticky, identity, label };
  const surface = tabSurface(view, tabBar, item, hoverTabLayer(view, tab, t, sticky));
  const interactive = tabEvents(surface, view, tabBar, item);
  const tabRoot = tabContent(interactive, view, t, item);
  const dividerChild = showsDivider(view, shown, tab, index, mode) ? divider(t) : null;
  const overlay = mode.overlay;
  return tabRootElement({
    sticky,
    tabId: tab.id,
    mode,
    onMeasure: (size, cx) => view.measureTabWidth(tab.id, size.width, cx),
    children: dividerChild ? [tabRoot, dividerChild] : [tabRoot],
  }).when(overlay !== undefined && mode.sliding, (el) =>
    el.transition("left", { duration: TAB_BAR__SLIDE_MS, easing: "ease-out" as const }),
  );
}
