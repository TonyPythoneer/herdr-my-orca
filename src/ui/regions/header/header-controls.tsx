import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__HEADER,
  PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG,
  PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG,
  PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG,
  PRODUCT_ASSET__PLUS_HEADER_SVG,
  PRODUCT_ASSET__WIN_CLOSE_SVG,
  PRODUCT_ASSET__WIN_MIN_SVG,
} from "@/config/definitions/product-assets";
import { HEADER_CONTROLS__SHARED_ASSET_PATHS } from "@/config/definitions/header-controls-assets";
import { PANE__COMMAND_ID } from "@/config/definitions/pane-commands";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { MOD__NEW_TAB_MENU_ID } from "@/config/definitions/mod-ids";
import { LAYOUT__RIGHT_SIDEBAR_ID } from "@/config/definitions/layout-ids";
import {
  HEADER__CLOSE_WINDOW_BUTTON_ID,
  HEADER__ACTIVE_TAB_BOTTOM_CURVE_ID_PREFIX,
  HEADER__LEFT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID,
  HEADER__MAXIMIZE_WINDOW_BUTTON_ID,
  HEADER__MINIMIZE_WINDOW_BUTTON_ID,
  HEADER__NEW_TAB_MENU_TRIGGER_ID,
  HEADER__PANE_DROP_TAB_BAR_INDICATOR_ID,
  HEADER__RIGHT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID,
  HEADER__TAB_BAR_LIST_ID,
  HEADER__TAB_BAR_VIEWPORT_ID,
  HEADER__TITLEBAR_COLLAPSE_BUTTON_ID_PREFIX,
  HEADER__TAB_SCROLL_END_BUTTON_ID,
  HEADER__TAB_SCROLL_START_BUTTON_ID,
  HEADER__UNIFIED_GAP_ID,
} from "@/config/definitions/ui-ids/header-ids";
import type { ClickEvent, Context, NativeElement } from "gpui-kit";
import { panes, type TabInfo } from "herdr";
import { openOverlay, run } from "@/apis/native/herdr/core-routing";
import { OButton } from "@/ui/components/button";
import { find, layoutTree, toggleLeft, zoomOf } from "@/ui/regions/header/header-layout";
import { TAB_BAR__SLIDE_MS } from "@/config/ui-settings/header/tab-bar";
import {
  handleMouseDown,
  renderTabItem,
  tint,
  type TabBarFrame,
} from "@/ui/regions/header/tab-item";
import type { HeaderTheme, Tabs } from "@/ui/regions/header/types";
import { headerControlsStyles } from "@/ui/regions/header/header-controls.styles";
import type { LayoutNode, WindowState } from "@/models/layout";

function sharedAsset(path: string): string {
  return (
    HEADER_CONTROLS__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

export type SidebarFrame = {
  t: HeaderTheme;
  sidebar: LayoutNode | null | undefined;
  w: WindowState;
  leftPad: number;
};

type SidebarToggleSizes = {
  iconSizePx?: number;
  buttonWidthPx?: number;
  buttonHeightPx?: number;
  gapHeightPx?: number;
};

export function addSidebarToggle(
  row: NativeElement,
  view: Tabs,
  { t, sidebar, w, leftPad }: SidebarFrame,
  {
    iconSizePx = 16,
    buttonWidthPx = 32,
    buttonHeightPx = 24,
    gapHeightPx = 1,
  }: SidebarToggleSizes = {},
): NativeElement {
  const label = sidebar?.hidden ? "Expand sidebar" : "Collapse sidebar";
  const icon = (
    <svg
      path={sharedAsset(
        `${PRODUCT_ASSET_PREFIX__HEADER}panel-left-${sidebar?.hidden ? "open" : "close"}.svg`,
      )}
      size={iconSizePx}
    />
  );
  const toggle = (
    <OButton
      shape="icon"
      id={HEADER__LEFT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID}
      label={label}
      icon={icon}
      boxWidthPx={buttonWidthPx}
      boxHeightPx={buttonHeightPx}
      boxRadiusPx={8}
      tooltip={label}
      boxHoverBackground={tint(t.foreground, 0.1)}
      onClick={(_e: ClickEvent, ecx: Context) => {
        view.wantToggle = (view.wantToggle ?? 0) + 1;
        ecx.notify();
      }}
    />
  )
    .ml(toggleLeft(w, leftPad))
    .mr(4)
    .on_mouse_down("left", handleMouseDown);
  return row.child(toggle).when(!sidebar?.hidden, (el) => {
    const zoom = zoomOf();
    const toggleRight = toggleLeft(w) + 36;
    const gapWidth = Math.max(0, (sidebar?.size?.px ?? 0) / zoom - toggleRight);
    return el.child(<div id={HEADER__UNIFIED_GAP_ID} w={gapWidth} h={gapHeightPx} flex_none />);
  });
}

type ScrollButtonSizes = { iconSizePx?: number; widthPx?: number; heightPx?: number };

function tabScrollButton(
  view: Tabs,
  t: HeaderTheme,
  direction: "start" | "end",
  disabled: boolean,
  { iconSizePx = 14, widthPx = 20, heightPx = 24 }: ScrollButtonSizes = {},
): NativeElement {
  const label = direction === "start" ? "Scroll tabs left" : "Scroll tabs right";
  const icon = sharedAsset(
    `${PRODUCT_ASSET_PREFIX__HEADER}chevron-${direction === "start" ? "left" : "right"}.svg`,
  );
  return (
    <OButton
      shape="icon"
      id={
        direction === "start"
          ? HEADER__TAB_SCROLL_START_BUTTON_ID
          : HEADER__TAB_SCROLL_END_BUTTON_ID
      }
      label={label}
      icon={<svg path={icon} size={iconSizePx} flex_none />}
      boxWidthPx={widthPx}
      boxHeightPx={heightPx}
      boxRadiusPx={8}
      tooltip={label}
      disabled={disabled}
      boxHoverBackground={tint(t.foreground, 0.1)}
      onClick={(_e, cx) => {
        if (!disabled) view.scrollTabBar(direction, cx);
      }}
    />
  )
    .when(direction === "start", (el) => el.ml(2).mr(16))
    .when(direction === "end", (el) => el.ml(16).mr(2))
    .when(!disabled, (el) => el.on_mouse_down("left", handleMouseDown));
}

function tabBarList(view: Tabs, frame: TabTrackFrame): NativeElement {
  const { geometry, shown } = frame;
  return (
    <h_flex
      id={HEADER__TAB_BAR_LIST_ID}
      relative
      left={-view.scrollX}
      h_full
      items_center
      gap={0}
      flex_none
    >
      {shown.map((tab, index) =>
        renderTabItem(view, frame, tab, index, {
          hidden: geometry.stickyActiveTab && index === geometry.activeIndex,
        }),
      )}
    </h_flex>
  ).when(view.sliding(), (el) =>
    el.transition("left", { duration: TAB_BAR__SLIDE_MS, easing: "ease-out" as const }),
  );
}

function tabBarViewport(view: Tabs, frame: TabTrackFrame): NativeElement {
  const { geometry } = frame;
  const item = (
    tab: TabInfo,
    index: number,
    mode: { hidden?: boolean; overlay?: { visualLeft: number; width: number }; sliding?: boolean },
  ) => renderTabItem(view, frame, tab, index, mode);
  return (
    <div
      id={HEADER__TAB_BAR_VIEWPORT_ID}
      relative
      flex_shrink={1}
      min_w={0}
      h_full
      overflow_hidden
      on_size_change={(size, cx) => {
        if (Math.abs(size.width - view.viewportWidth) < 0.5) return;
        view.viewportWidth = size.width;
        cx.notify();
      }}
      on_scroll_wheel={(e, cx) => view.wheelTabBar(e, cx)}
    >
      {tabBarList(view, frame)}
      {geometry.stickyActiveTab
        ? item(geometry.activeTab as TabInfo, geometry.activeIndex, {
            overlay: { ...geometry.slot, width: geometry.activeWidth },
            sliding: view.sliding(),
          })
        : null}
    </div>
  );
}

type BottomCurveSizes = { curveSizePx?: number; circleTopPx?: number; circleSizePx?: number };

function activeTabBottomCurve(
  side: "left" | "right",
  tab: TabInfo,
  t: HeaderTheme,
  { curveSizePx = 14, circleTopPx = -28, circleSizePx = 56 }: BottomCurveSizes = {},
): NativeElement {
  return (
    <div
      id={`${HEADER__ACTIVE_TAB_BOTTOM_CURVE_ID_PREFIX}${side}-${tab.id}`}
      w={curveSizePx}
      h_full
      flex_none
      relative
      ml={side === "left" ? -14 : undefined}
      mr={side === "right" ? -14 : undefined}
    >
      <div absolute bottom={0} size={curveSizePx} overflow_hidden>
        <div
          absolute
          top={circleTopPx}
          left={side === "left" ? -28 : -14}
          size={circleSizePx}
          rounded_full
          border={14}
          border_color={t.background}
        />
      </div>
    </div>
  );
}

export type TabTrackFrame = TabBarFrame;

export function addTabTrack(row: NativeElement, view: Tabs, frame: TabTrackFrame): NativeElement {
  const { t, geometry } = frame;
  const hasLeftActiveTabBottomCurve =
    geometry.arrows.hasOverflow && Boolean(geometry.activeTab) && geometry.slot.visualLeft <= 1;
  const hasRightActiveTabBottomCurve =
    Boolean(geometry.activeTab) &&
    geometry.slot.visualLeft + geometry.activeWidth >= geometry.slot.viewportWidth - 1;
  return row
    .when(geometry.arrows.hasOverflow, (el) =>
      el.child(
        tabScrollButton(view, t, "start", geometry.arrows.leftDisabled)
          .id(HEADER__TAB_SCROLL_START_BUTTON_ID)
          .relative(),
      ),
    )
    .when(hasLeftActiveTabBottomCurve, (el) =>
      el.child(activeTabBottomCurve("left", geometry.activeTab as TabInfo, t)),
    )
    .child(tabBarViewport(view, frame))
    .when(hasRightActiveTabBottomCurve, (el) =>
      el.child(activeTabBottomCurve("right", geometry.activeTab as TabInfo, t)),
    )
    .when(geometry.arrows.hasOverflow, (el) =>
      el.child(
        tabScrollButton(view, t, "end", geometry.arrows.rightDisabled)
          .id(HEADER__TAB_SCROLL_END_BUTTON_ID)
          .relative(),
      ),
    );
}

export type EndFrame = {
  t: HeaderTheme;
  paneDrag: { inTabBar?: boolean } | undefined;
  shown: TabInfo[];
  w: WindowState;
};

type EndControlSizes = { newTabIconSizePx?: number; newTabButtonSizePx?: number };

export function addEndControls(
  row: NativeElement,
  view: Tabs,
  { t, paneDrag, shown, w }: EndFrame,
  { newTabIconSizePx = 14, newTabButtonSizePx = 28 }: EndControlSizes = {},
): NativeElement {
  const tabNew = (action: () => void) =>
    (
      <OButton
        shape="icon"
        id={HEADER__NEW_TAB_MENU_TRIGGER_ID}
        label="New tab"
        icon={<svg path={PRODUCT_ASSET__PLUS_HEADER_SVG} size={newTabIconSizePx} flex_none />}
        boxSizePx={newTabButtonSizePx}
        boxRadiusPx="full"
        tooltip="New tab"
        boxHoverBackground={tint(t.foreground, 0.1)}
        onClick={action}
      />
    )
      .ml(8)
      .on_mouse_down("left", (e, cx) => {
        view.plusBounds = e.bounds;
        handleMouseDown(e, cx);
      });
  return row
    .when(Boolean(paneDrag?.inTabBar), (el) => el.child(dropIndicator(t)))
    .child(
      tabNew(() =>
        openOverlay({
          mod: MOD__NEW_TAB_MENU_ID,
          kind: "window",
          frame: "none",
          width: 288,
          at: view.newTabMenuAt(),
        }),
      ).relative(),
    )
    .child(<div flex_1 />)
    .when(shown.length === 1 && shown[0].zoomed, (el) => el.child(collapseButton(t, shown[0])))
    .child(rightSidebarToggle(view, t))
    .when(w.platform !== "macos", (el) => el.child(windowControls(t, w)));
}

function dropIndicator(
  t: HeaderTheme,
  { heightPx = 28 }: { heightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      id={HEADER__PANE_DROP_TAB_BAR_INDICATOR_ID}
      h={heightPx}
      px={8}
      ml={4}
      items_center
      justify_center
      rounded={6}
      border_2
      style={headerControlsStyles.slots.dropIndicator}
    >
      <div text_color={t.foreground} style={headerControlsStyles.slots.dropIndicatorLabel}>
        + Move to Tab
      </div>
    </h_flex>
  );
}

type CollapseButtonSizes = { iconSizePx?: number; buttonSizePx?: number };

function collapseButton(
  t: HeaderTheme,
  tab: TabInfo,
  { iconSizePx = 14, buttonSizePx = 22 }: CollapseButtonSizes = {},
): NativeElement {
  return (
    <OButton
      shape="icon"
      id={`${HEADER__TITLEBAR_COLLAPSE_BUTTON_ID_PREFIX}${tab.id}`}
      label="Collapse pane"
      icon={<svg path={PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG} size={iconSizePx} />}
      boxSizePx={buttonSizePx}
      boxRadiusPx="full"
      tooltip="Collapse pane"
      boxHoverBackground={tint(t.foreground, 0.1)}
      onClick={() => {
        const z = (panes() ?? []).find((p) => p.tab === tab.id && p.zoomed);
        if (z) run(PANE__COMMAND_ID.zoom, { pane: z.pane });
      }}
    />
  )
    .mr(8)
    .on_mouse_down("left", handleMouseDown);
}

type RightSidebarToggleSizes = { iconSizePx?: number; widthPx?: number; heightPx?: number };

function rightSidebarToggle(
  view: Tabs,
  t: HeaderTheme,
  { iconSizePx = 16, widthPx = 32, heightPx = 24 }: RightSidebarToggleSizes = {},
): NativeElement {
  const rightSidebarHidden = Boolean(find(layoutTree(), LAYOUT__RIGHT_SIDEBAR_ID)?.hidden);
  const rightSidebarLabel = rightSidebarHidden ? "Expand right sidebar" : "Collapse right sidebar";
  return (
    <OButton
      shape="icon"
      id={HEADER__RIGHT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID}
      label={rightSidebarLabel}
      icon={
        <svg
          path={
            rightSidebarHidden
              ? PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG
              : PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG
          }
          size={iconSizePx}
        />
      }
      boxWidthPx={widthPx}
      boxHeightPx={heightPx}
      boxRadiusPx={8}
      tooltip={rightSidebarLabel}
      boxHoverBackground={tint(t.foreground, 0.1)}
      onClick={(_e, cx) => {
        view.wantRightSidebarToggle = (view.wantRightSidebarToggle ?? 0) + 1;
        cx.notify();
      }}
    />
  )
    .mr(8)
    .on_mouse_down("left", handleMouseDown);
}

type WindowControl = {
  id: string;
  label: string;
  icon: NativeElement;
  action: () => void;
  close: boolean;
};

type WindowControlSizes = { iconSizePx?: number; buttonWidthPx?: number };

function windowControls(
  t: HeaderTheme,
  w: WindowState,
  { iconSizePx = 10, buttonWidthPx = 46 }: WindowControlSizes = {},
): NativeElement {
  const controls: WindowControl[] = [
    {
      id: HEADER__MINIMIZE_WINDOW_BUTTON_ID,
      label: "Minimize",
      icon: <svg path={PRODUCT_ASSET__WIN_MIN_SVG} size={iconSizePx} />,
      action: () => run(HERDR__COMMAND_ID.windowMinimize),
      close: false,
    },
    {
      id: HEADER__MAXIMIZE_WINDOW_BUTTON_ID,
      label: "Maximize",
      icon: (
        <svg
          path={sharedAsset(
            `${PRODUCT_ASSET_PREFIX__HEADER}${w.maximized ? "win-restore" : "win-max"}.svg`,
          )}
          size={iconSizePx}
        />
      ),
      action: () => run(HERDR__COMMAND_ID.windowMaximize),
      close: false,
    },
    {
      id: HEADER__CLOSE_WINDOW_BUTTON_ID,
      label: "Close window",
      icon: <svg path={PRODUCT_ASSET__WIN_CLOSE_SVG} size={iconSizePx} />,
      action: () => run(HERDR__COMMAND_ID.windowClose),
      close: true,
    },
  ];
  return controls.reduce(
    (row, { id, label, icon, action, close }) =>
      row.child(
        (
          <OButton
            shape="icon"
            id={id}
            label={label}
            icon={icon}
            boxWidthPx={buttonWidthPx}
            boxHeightPx="full"
            boxRadiusPx={null}
            tooltip={label}
            boxHoverBackground={close ? "#c42b1c" : tint(t.foreground, 0.1)}
            boxHoverColor={close ? "#ffffff" : t.foreground}
            onClick={action}
          />
        ).on_mouse_down("left", handleMouseDown),
      ),
    <h_flex h_full items_center />,
  );
}
