import {
  PRODUCT_ASSET__CHEVRON_LEFT_ORCA_HEADER_SVG,
  PRODUCT_ASSET__WIN_CLOSE_SVG,
  PRODUCT_ASSET__WIN_MAX_SVG,
  PRODUCT_ASSET__WIN_MIN_SVG,
  PRODUCT_ASSET__WIN_RESTORE_SVG,
} from "../../../config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { KEYBOARD__ESCAPE_KEY } from "../../../config/system-settings/keyboard.js";
import {
  HEADER__SETTINGS_MINIMIZE_WINDOW_BUTTON_ID,
  HEADER__SETTINGS_MAXIMIZE_WINDOW_BUTTON_ID,
  HEADER__SETTINGS_CLOSE_WINDOW_BUTTON_ID,
  HEADER__TAB_DRAG_DROP_TARGET_ID_PREFIX,
} from "../../../config/definitions/ui-ids/header-ids.js";
import { LEFT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID } from "../../../config/definitions/ui-ids/left-sidebar-ids.js";
import { RIGHT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID } from "../../../config/definitions/ui-ids/right-sidebar-ids.js";
import { AGENT_SETTINGS__EXIT_AGENT_SETTINGS_BUTTON_ID } from "../../../config/definitions/ui-ids/agent-settings-ids.js";
import {
  LAYOUT__AGENT_SETTINGS_PAGE_ID,
  LAYOUT__HEADER_TAB_BAR_ID,
  LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID,
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__RIGHT_SIDEBAR_CONTENT_ID,
  LAYOUT__RIGHT_SIDEBAR_ID,
  LAYOUT__TERMINAL_PAGE_ID,
  LAYOUT__WELCOME_PAGE_ID,
} from "../../../config/definitions/layout-ids.js";
import {
  View,
  div,
  svg,
  type AsyncContext,
  type Color,
  type Context,
  type FocusHandle,
  type MouseMoveEvent,
  type NativeElement,
  type Task,
} from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  closeOverlay,
  panes,
  props,
  run,
  setShared,
  shared,
  spaces,
  terminals,
  window as herdrWindow,
  writeTextFile,
  type PaneInfo,
  type SpaceInfo,
  type TabInfo,
} from "herdr";
import { selectTabPanes } from "../../../services/tabs/tab-panes.js";
import { edgeZone, type Box, type Zone } from "../../../composables/tab-drag/drop-zone.js";
import {
  planRightSidebarRestore,
  storedRightSidebarTools,
} from "../../../composables/sidebar-visibility/right-sidebar-restore.js";
import { viewForLayoutChild } from "../../../composables/right-sidebar/right-sidebar-tool-views.js";
import {
  paneForLabel,
  tabLabel,
  unofficialAppOf,
  type TabLabelSource,
} from "../../../services/tabs/tab-label.js";
import { insertionSide, reorderedTabPosition } from "../../../composables/tab-drag/tab-reorder.js";
import { listenForHeaderCommands } from "../../../composables/header-commands/header-commands.js";
import {
  SidebarVisibilityController,
  type SidebarVisibilityEnv,
} from "../../../composables/sidebar-visibility/sidebar-visibility-controller.js";
import {
  isCollapsed,
  settingsHoldPx,
  settingsButtonLeft,
  settingsReturnPage,
  settingsSidebarPlan,
  type SidebarPlan,
} from "../../../composables/agent-settings/agent-settings-route.js";
import { addEndControls, addSidebarToggle, addTabTrack } from "./header-controls.js";
import {
  find,
  layoutTree,
  scaledWidth,
  toggleLeft,
  visibleSize,
  zoomOf,
} from "../../../composables/tab-bar/header-layout.js";
import { renderCloseDialog, type DialogView } from "./close-dialog.js";
import { seedWindowState } from "../../../services/desktop/window-state.js";
import { migrateLayoutClickState } from "../../../services/desktop/layout-click-state-migration.js";
import { requestTabClose } from "../../../services/tabs/close-request.js";
import {
  unofficialByTerminal,
  type UnofficialApp,
} from "../../../config/definitions/unofficial-apps.js";
import {
  clampTabBarScroll,
  revealTabBarSlot,
  tabBarActiveSlot,
  tabBarArrowState,
  tabBarContentWidth,
  tabBarOffset,
  tabBarScrollTarget,
} from "../../../composables/tab-bar/tab-bar-scroll.js";
import { headerTheme } from "./theme.js";
import {
  dragRecord,
  dropHalf,
  globalWindow,
  moveTabToSplit,
  rightSidebarRect,
  handOffToDropOverlay,
  setDragRecord,
  unsplitPaneToTab,
  DROP_KEY,
  type DropRecord,
} from "../../../composables/tab-drag/tab-drop.js";
import type { HeaderTheme, TabBarFrame, TabGeometry } from "./types.js";
import type {
  Flag,
  HeaderProps,
  LayoutNode,
  Point,
  WindowState,
} from "../../../services/desktop/layout-types.js";
import {
  TAB_BAR__SLIDE_MS,
  TAB_BAR__HEIGHT_PX,
  TAB_BAR__SIDEBAR_MIN_OPEN_PX,
  TAB_BAR__TAB_DEFAULT_WIDTH_PX,
  TAB_BAR__SIDEBAR_DEFAULT_OPEN_PX,
  TAB_BAR__RIGHT_SIDEBAR_DEFAULT_OPEN_PX,
  TAB_BAR__SETTINGS_BUTTON_OFFSET_PX,
  TAB_BAR__SETTINGS_BUTTON_HEIGHT_PX,
  TAB_BAR__SETTINGS_BUTTON_WIDTH_PX,
  TAB_BAR__SETTINGS_BACK_ICON_SIZE_PX,
  TAB_BAR__SETTINGS_BACK_TEXT_SIZE_PX,
  TAB_BAR__SETTINGS_BACK_GAP_PX,
  TAB_BAR__WINDOW_CONTROL_WIDTH_PX,
  TAB_BAR__WINDOW_CONTROL_ICON_SIZE_PX,
  TAB_BAR__TAB_DRAG_DISTANCE_PX,
  TAB_BAR__RIGHT_SIDEBAR_RESTORE_TIMEOUT_MS,
  TAB_BAR__OVERLAY_CHECK_DELAY_MS,
  TAB_BAR__SLIDE_GRACE_MS,
  TAB_BAR__DRAG_POLL_MS,
  TAB_BAR__NEW_SPLIT_OVERLAY_RADIUS_PX,
  TAB_BAR__NEW_SPLIT_LABEL_OFFSET_PX,
  TAB_BAR__NEW_SPLIT_LABEL_PADDING_X_PX,
  TAB_BAR__NEW_SPLIT_LABEL_PADDING_Y_PX,
  TAB_BAR__NEW_SPLIT_LABEL_RADIUS_PX,
  TAB_BAR__NEW_SPLIT_LABEL_TEXT_SIZE_PX,
  TAB_BAR__TRAFFIC_LIGHT_RESERVED_WIDTH_PX,
} from "../../../config/ui-settings/header/tab-bar.js";
import { SIDEBAR_ANIMATION__DURATION_MS } from "../../../config/ui-settings/sidebar-animation.js";
import {
  settingsFrom,
  settingsStabilized,
  sidebarPlan,
} from "../../../composables/sidebar-visibility/sidebar-plan.js";
import { MOD__ORCA_HEADER_ID } from "../../../config/definitions/mod-ids.js";

type SidebarVisibilityControllers = {
  sidebar: SidebarVisibilityController;
  rightSidebar: SidebarVisibilityController;
};
type TabBarState = { t: HeaderTheme; bar: Color; leftPad: number };
export type Frame = TabBarState &
  TabBarFrame & {
    sidebar: LayoutNode | null | undefined;
    rightSidebar: LayoutNode | null | undefined;
    zoomK: number;
    w: WindowState;
    paneDrag:
      | { inTabBar?: boolean; active?: boolean; terminal?: string | null; pane?: string | null }
      | undefined;
  };

function takeToggle(view: Tabs, field: "wantToggle" | "wantRightSidebarToggle"): boolean {
  const count = view[field];
  if (!count) return false;
  view[field] = 0;
  return count % 2 === 1;
}

function lightsOverlap(w: WindowState, lights: number[] | undefined): boolean {
  return (
    w.platform === "macos" && w.titlebar === "none" && !w.fullscreen && Boolean(lights?.length)
  );
}

function trafficLightPadding(root: LayoutNode | null | undefined, w: WindowState): number {
  const lights = root?.traffic_lights;
  return lightsOverlap(w, lights) && lights
    ? Math.max(0, (lights[0] + TAB_BAR__TRAFFIC_LIGHT_RESERVED_WIDTH_PX) / zoomOf())
    : 0;
}

function newSplitOverlay(
  half: { left: number; top: number; width: number; height: number },
  t: HeaderTheme,
): NativeElement {
  return div()
    .absolute()
    .left(half.left)
    .top(half.top)
    .w(half.width)
    .h(half.height)
    .bg("#3b82f633")
    .border_2()
    .border_color("#3b82f680")
    .rounded(TAB_BAR__NEW_SPLIT_OVERLAY_RADIUS_PX)
    .child(
      div()
        .absolute()
        .bottom(TAB_BAR__NEW_SPLIT_LABEL_OFFSET_PX)
        .left(TAB_BAR__NEW_SPLIT_LABEL_OFFSET_PX)
        .px(TAB_BAR__NEW_SPLIT_LABEL_PADDING_X_PX)
        .py(TAB_BAR__NEW_SPLIT_LABEL_PADDING_Y_PX)
        .rounded(TAB_BAR__NEW_SPLIT_LABEL_RADIUS_PX)
        .text_size(TAB_BAR__NEW_SPLIT_LABEL_TEXT_SIZE_PX)
        .font_medium()
        .text_color(t.solid_foreground)
        .bg("#5b8def33")
        .child("New split"),
    );
}

export default class Tabs extends View {
  private closed = false;
  private timers: Task[] = [];
  private stopHeaderCommands: (() => void) | undefined;
  nativePinned!: boolean;
  nativeHeaderWidth!: number;
  visibilityControllers!: SidebarVisibilityControllers;
  pressedTabIndex?: number | null;
  dropTargetTabId?: string | null;
  dropTargetSide?: "left" | "right" | null;
  hoveredTabId?: string | null;
  scrollX!: number;
  viewportWidth!: number;
  contentWidth!: number;
  tabWidths!: Map<string, number>;
  activeTabId?: string | null;
  revealPending!: boolean;
  animatedUntil!: number;
  rightSidebarTools!: Record<string, string | null>;
  pending?: { want: string | null; until: number } | null;
  space?: string;
  welcomePage?: string | null;
  navAsked?: boolean;
  lastAppPage?: string;
  settingsPageRequest?: { page: string; sent: boolean } | null;
  nativeRecovering?: boolean;
  windowState?: WindowState | null;
  wantToggle?: number;
  wantRightSidebarToggle?: number;
  dontAskAgain?: boolean;
  handle!: FocusHandle;
  isDialog?: boolean;
  isDropOverlay?: boolean;
  zone?: Zone | null;
  drag?: DropRecord;
  plusBounds?: { x: number; y: number; width: number; height: number };
  tabBarBounds?: { x: number; y: number; width: number; height: number };
  pressAt?: { x: number; y: number };
  draggedTabId?: string;
  dragTerminal?: string | null;
  dragPane?: string | null;

  constructor(...args: ConstructorParameters<typeof View>) {
    super(...args);
    this.initSidebarVisibilityControllers();
  }

  initSidebarVisibilityControllers(): void {
    this.nativePinned = false;
    this.nativeHeaderWidth = 0;
    this.visibilityControllers = {
      sidebar: new SidebarVisibilityController({
        id: "left-sidebar",
        defaultOpen: TAB_BAR__SIDEBAR_DEFAULT_OPEN_PX,
        measure: "measureSidebar",
        pin: () =>
          props()?.pinSidebarTerminal && !this.nativePinned && this.nativeHeaderWidth > 0
            ? this.nativeHeaderWidth / zoomOf()
            : null,
        after: (target) => setShared("left-sidebar.collapsed", target === 0),
      }),
      rightSidebar: new SidebarVisibilityController({
        id: LAYOUT__RIGHT_SIDEBAR_ID,
        defaultOpen: TAB_BAR__RIGHT_SIDEBAR_DEFAULT_OPEN_PX,
        measure: "measurePanel",
        pin: (open) => {
          if (!(this.nativeHeaderWidth > 0)) return null;
          const root = layoutTree();
          const sidebarWidth = visibleSize(find(root, "left-sidebar"), 0);
          const rightSidebarWidthPx = visibleSize(find(root, LAYOUT__RIGHT_SIDEBAR_ID), 0);
          return Math.max(
            1,
            this.nativeHeaderWidth / zoomOf() + rightSidebarWidthPx - open - sidebarWidth,
          );
        },
      }),
    };
  }

  init(_props: unknown, cx: AsyncContext): void {
    this.closed = false;
    this.timers = [];
    const p = (_props as HeaderProps | undefined)?.confirmClose ? (_props as HeaderProps) : props();
    if (p?.confirmClose) {
      this.isDialog = true;
      this.dontAskAgain = false;
      this.handle = cx.focus_handle();
      this.handle.focus();
      return;
    }
    if (p?.drop) {
      this.initDropOverlay(cx);
      return;
    }
    this.pressedTabIndex = null;
    this.dropTargetTabId = null;
    this.dropTargetSide = null;
    this.hoveredTabId = null;
    this.scrollX = 0;
    this.viewportWidth = 0;
    this.contentWidth = 0;
    this.tabWidths = new Map();
    this.activeTabId = undefined;
    this.revealPending = false;
    this.animatedUntil = 0;
    this.rightSidebarTools = storedRightSidebarTools();
    void migrateLayoutClickState();
    this.seedWindow(cx);
    this.listenForCommands(cx);
  }

  initDropOverlay(cx: AsyncContext): void {
    this.isDropOverlay = true;
    this.zone = null;
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.timers.push(
      cx.timer.after(TAB_BAR__OVERLAY_CHECK_DELAY_MS, (overlayCx) => {
        if (!this.closed) overlayCx.notify();
      }),
    );
    this.timers.push(
      cx.timer.every(TAB_BAR__DRAG_POLL_MS, (tickCx) => {
        if (this.closed) return;
        const drag = dragRecord();
        if (!drag) {
          if (this.zone !== null) {
            this.zone = null;
            tickCx.notify();
          }
          return;
        }
        if (drag.zone === this.zone) return;
        this.zone = drag.zone;
        tickCx.notify();
      }),
    );
  }

  seedWindow(cx: AsyncContext): void {
    this.windowState = herdrWindow();
    this.timers.push(
      seedWindowState(cx, this.windowState, (state, seedCx) => {
        this.windowState = state;
        seedCx.notify();
      }),
    );
  }

  listenForCommands(cx: AsyncContext): void {
    this.stopHeaderCommands = listenForHeaderCommands(cx, {
      toggleAgentSettings: (taskCx) => {
        if (find(layoutTree(), LAYOUT__MAIN_CONTENT_ID)?.active === LAYOUT__AGENT_SETTINGS_PAGE_ID)
          this.returnToApp(taskCx);
        else this.requestSettingsPage(LAYOUT__AGENT_SETTINGS_PAGE_ID, taskCx);
      },
      requestSidebarToggle: () => {
        this.wantToggle = (this.wantToggle ?? 0) + 1;
      },
      requestRightSidebarToggle: () => {
        this.wantRightSidebarToggle = (this.wantRightSidebarToggle ?? 0) + 1;
      },
    });
  }

  close(): void {
    this.closed = true;
    this.stopHeaderCommands?.();
    this.stopHeaderCommands = undefined;
    for (const timer of this.timers) timer.cancel();
    this.timers = [];
  }

  triggerSplit(
    box: { width: number; height: number; y: number } | null | undefined,
    at: { x: number; y: number },
    cx: AsyncContext,
  ): boolean {
    if (this.pressedTabIndex === null || dragRecord() || !this.pressAt) return false;
    const space = (spaces() ?? []).find((s) => s.active);
    const shown = space?.tabs ?? [];
    if (shown.length <= 1) return false;
    const rect = box?.width ? rightSidebarRect(box.y, box.height) : null;
    if (!rect || at.y - this.pressAt.y < TAB_BAR__TAB_DRAG_DISTANCE_PX) return false;
    this.pressedTabIndex = null;
    this.dropTargetTabId = null;
    this.dropTargetSide = null;
    handOffToDropOverlay(
      {
        rect,
        tab: this.draggedTabId,
        terminal: this.dragTerminal,
        pane: this.dragPane,
      },
      cx,
    );
    cx.notify();
    return true;
  }

  newTabMenuAt(): "pointer" | { x: number; y: number } {
    const b = this.plusBounds;
    const vp = globalWindow()?.viewport_size();
    if (!b || !vp) return "pointer";
    // The menu window is a fixed 288px and its panel sits at the window's left edge, so 24 = MENU_PAD (6)
    // + half the 36px first button (18): the New Terminal button lands under the +.
    const x = b.x + b.width / 2 - 24;
    return { x: Math.max(8, Math.min(x, vp.width - 288 - 8)), y: b.y + b.height + 4 };
  }

  syncWelcomePage(_cx: AsyncContext): void {
    if (find(layoutTree(), LAYOUT__MAIN_CONTENT_ID)?.active === LAYOUT__AGENT_SETTINGS_PAGE_ID)
      return;
    const active = (spaces() ?? []).find((s) => s.active);
    const want =
      (active?.tabs?.length ?? 0) > 0 ? LAYOUT__TERMINAL_PAGE_ID : LAYOUT__WELCOME_PAGE_ID;
    if (this.welcomePage === undefined) {
      const stack = find(layoutTree(), LAYOUT__MAIN_CONTENT_ID);
      this.welcomePage = stack && "active" in stack ? stack.active : null;
    }
    if (this.welcomePage === want) return;
    this.welcomePage = want;
    run(HERDR__COMMAND_ID.layoutSelect, { stack: LAYOUT__MAIN_CONTENT_ID, child: want });
  }

  syncRightSidebar(
    space: Pick<SpaceInfo, "id"> | null | undefined,
    rightSidebar: LayoutNode | null | undefined,
    body: LayoutNode | null | undefined,
    enabled: readonly (string | null)[],
  ): void {
    if (!space || !rightSidebar) return;
    const now = rightSidebar.hidden ? null : viewForLayoutChild(body?.active);
    if (space.id !== this.space) this.restoreRightSidebar(space, rightSidebar, now, enabled);
    if (this.pending) {
      if (this.pending.want !== now && Date.now() < this.pending.until) return;
      this.pending = null;
    }
    if (this.rightSidebarTools[space.id] === now) return;
    this.rightSidebarTools[space.id] = now;
    localStorage.setItem("panels", JSON.stringify(this.rightSidebarTools));
  }

  restoreRightSidebar(
    space: Pick<SpaceInfo, "id">,
    rightSidebar: LayoutNode,
    now: string | null,
    enabled: readonly (string | null)[],
  ): void {
    this.space = space.id;
    this.pending = null;
    const plan = planRightSidebarRestore({
      stored: this.rightSidebarTools[space.id],
      known: space.id in this.rightSidebarTools,
      enabled,
      current: now,
      hidden: Boolean(rightSidebar.hidden),
      bodyId: LAYOUT__RIGHT_SIDEBAR_CONTENT_ID,
      rightSidebarId: LAYOUT__RIGHT_SIDEBAR_ID,
    });
    if (plan.pendingWant !== undefined)
      this.pending = {
        want: plan.pendingWant,
        until: Date.now() + TAB_BAR__RIGHT_SIDEBAR_RESTORE_TIMEOUT_MS,
      };
    for (const [name, args] of plan.commands) run(name, args);
  }

  measureTabWidth(id: string, width: number, cx: Context): void {
    const known = this.tabWidths.get(id);
    if (known !== undefined && Math.abs(known - width) < 0.5) return;
    this.tabWidths.set(id, width);
    cx.notify();
  }

  stopSlide(): void {
    this.animatedUntil = 0;
  }

  setTabBarScroll(x: number, cx: Context): void {
    const next = clampTabBarScroll(x, this.viewportWidth, this.contentWidth);
    if (next === this.scrollX) return;
    this.scrollX = next;
    cx.notify();
  }

  toggleSidebar(cx: AsyncContext): void {
    if (props()?.motion === "native") return this.toggleSidebarNative(cx);
    this.visibilityControllers.sidebar.moveStepped(
      cx,
      this.sidebarVisibilityEnv(),
      sidebarPlan(this.visibilityControllers.sidebar, find(layoutTree(), "left-sidebar")),
    );
  }

  sidebarVisibilityEnv(): SidebarVisibilityEnv {
    return {
      run,
      find,
      layout: layoutTree,
      props,
      zoom: () => zoomOf(),
      write: (path, text) => writeTextFile(path, text, null),
      pin: (px) => {
        this.nativePinned = true;
        run(HERDR__COMMAND_ID.layoutResize, { id: LAYOUT__MAIN_CONTENT_ID, px });
      },
      release: () => this.releaseNativePin(),
    };
  }

  toggleSidebarNative(cx: AsyncContext): void {
    this.visibilityControllers.sidebar.toggle(cx, this.sidebarVisibilityEnv());
  }

  toggleRightSidebar(cx: AsyncContext): void {
    this.toggleRightSidebarNative(cx);
  }

  toggleRightSidebarNative(cx: AsyncContext): void {
    this.visibilityControllers.rightSidebar.toggle(cx, this.sidebarVisibilityEnv());
  }

  releaseNativePin(): void {
    if (
      this.nativePinned &&
      !this.visibilityControllers.sidebar.busy &&
      !this.visibilityControllers.rightSidebar.busy
    ) {
      run(HERDR__COMMAND_ID.layoutResize, { id: LAYOUT__MAIN_CONTENT_ID, weight: 1 });
      this.nativePinned = false;
    }
  }

  scrollTabBar(direction: "start" | "end", cx: Context): void {
    const to = tabBarScrollTarget(this.scrollX, this.viewportWidth, this.contentWidth, direction);
    if (to === this.scrollX) return;
    this.animatedUntil = Date.now() + TAB_BAR__SLIDE_MS + TAB_BAR__SLIDE_GRACE_MS;
    this.setTabBarScroll(to, cx);
  }

  sliding(): boolean {
    return Boolean(this.animatedUntil) && Date.now() < this.animatedUntil;
  }

  wheelTabBar(e: { delta?: { x?: number; y?: number } }, cx: Context): void {
    const dx =
      Math.abs(e.delta?.x ?? 0) >= Math.abs(e.delta?.y ?? 0)
        ? (e.delta?.x ?? 0)
        : (e.delta?.y ?? 0);
    if (!dx) return;
    this.stopSlide();
    this.setTabBarScroll(this.scrollX + dx, cx);
  }

  measuredWidths(ids: string[]): number[] {
    for (const id of [...this.tabWidths.keys()]) {
      if (!ids.includes(id)) this.tabWidths.delete(id);
    }
    return ids.map((id) => this.tabWidths.get(id) ?? 0);
  }

  tabBarGeometry(shown: TabInfo[]): TabGeometry {
    const ids = shown.map((tab) => tab.id);
    const widths = this.measuredWidths(ids);
    const contentWidth = tabBarContentWidth(widths);
    this.contentWidth = contentWidth;
    const activeIndex = shown.findIndex((c) => c.active);
    const activeId = activeIndex >= 0 ? ids[activeIndex] : null;
    if (activeId !== this.activeTabId) {
      this.activeTabId = activeId;
      this.revealPending = activeId !== null;
    }
    const measured = this.viewportWidth > 0 && widths.every((w) => w > 0);
    if (this.revealPending && activeIndex >= 0 && measured) {
      this.scrollX = revealTabBarSlot(
        this.scrollX,
        this.viewportWidth,
        contentWidth,
        tabBarOffset(widths, activeIndex),
        widths[activeIndex],
      );
      this.revealPending = false;
    }
    this.scrollX = clampTabBarScroll(this.scrollX, this.viewportWidth, contentWidth);
    const activeWidth = activeIndex >= 0 ? widths[activeIndex] : 0;
    const slot = tabBarActiveSlot({
      scrollLeft: this.scrollX,
      viewportWidth: this.viewportWidth,
      contentWidth,
      activeOffset: activeIndex >= 0 ? tabBarOffset(widths, activeIndex) : 0,
      activeWidth,
    });
    return {
      arrows: tabBarArrowState(this.scrollX, this.viewportWidth, contentWidth),
      slot,
      activeTab: activeIndex >= 0 ? shown[activeIndex] : null,
      activeIndex,
      activeWidth,
      stickyActiveTab: slot.stickyActiveTab && activeWidth > 0,
    };
  }

  unofficialApp(
    pane: PaneInfo | null | undefined,
    byTerminal?: Map<unknown, UnofficialApp>,
  ): UnofficialApp | null {
    return unofficialAppOf(pane, byTerminal);
  }

  getTabLabel(
    c: TabLabelSource,
    pane: PaneInfo | null | undefined = undefined,
    unofficial: UnofficialApp | null | undefined = undefined,
  ): string {
    const resolvedPane = pane === undefined ? paneForLabel(c.id) : pane;
    const resolvedUnofficial =
      unofficial === undefined ? this.unofficialApp(resolvedPane) : unofficial;
    return tabLabel(c, resolvedPane, resolvedUnofficial);
  }

  requestCloseTab(c: TabInfo): void {
    requestTabClose(c, this.getTabLabel(c));
  }

  renderConfirmDialog(cx: AsyncContext): NativeElement {
    return renderCloseDialog(this as DialogView, cx);
  }

  renderDrop(): NativeElement {
    const t = headerTheme();
    const drag = dragRecord() ?? this.drag;
    if (drag && this.zone !== drag.zone) this.zone = drag.zone;
    const box = drag?.tabBar;
    if (!box || !drag?.tab) return div().size_full();
    const bodyWidth = box.width;
    const bodyHeight = Math.max(1, box.height - box.tabBarHeight);
    const tabBarBox = { left: box.x, top: box.y, width: box.width, height: box.height };
    const half = dropHalf(this.zone, bodyWidth, bodyHeight);
    return div()
      .id(`${HEADER__TAB_DRAG_DROP_TARGET_ID_PREFIX}${drag.tab}`)
      .track_focus(this.handle)
      .w(bodyWidth)
      .h(bodyHeight)
      .relative()
      .overflow_hidden()
      .on_mouse_down("left", (_e, downCx) => downCx.stop_propagation())
      .on_mouse_move((e, moveCx) => this.moveDrop(tabBarBox, box.tabBarHeight, e.position, moveCx))
      .on_mouse_up("left", (e) => {
        this.drop();
      })
      .on_key_down((e, keyCx) => this.escapeDrop(e.key, keyCx))
      .when(Boolean(half), (el) => (half ? el.child(newSplitOverlay(half, t)) : el));
  }

  moveDrop(tabBarBox: Box, tabBarHeight: number, at: Point, moveCx: Context): void {
    const next = edgeZone(
      tabBarBox,
      at,
      tabBarHeight || find(layoutTree(), LAYOUT__HEADER_TAB_BAR_ID)?.size?.px || TAB_BAR__HEIGHT_PX,
    );
    if (next === this.zone) return;
    this.zone = next;
    moveCx.notify();
  }

  escapeDrop(key: string, keyCx: Context): void {
    if (key !== KEYBOARD__ESCAPE_KEY) return;
    setDragRecord(null);
    closeOverlay(props()?.overlay as string);
    keyCx.notify();
  }

  drop(): void {
    const zone = this.zone;
    const drag = dragRecord();
    if (drag && zone) {
      drag.released = zone;
      setShared(DROP_KEY, { ...drag });
    } else {
      setDragRecord(null);
      closeOverlay(props()?.overlay);
    }
  }

  moveOverTab(tab: TabInfo, i: number, e: MouseMoveEvent, cx: Context): void {
    if (this.triggerSplit(e.bounds ?? this.tabBarBounds, e.position, cx)) return;
    if (this.pressedTabIndex === null) return;
    const side = insertionSide(e, TAB_BAR__TAB_DEFAULT_WIDTH_PX);
    if (this.dropTargetTabId === tab.id && this.dropTargetSide === side) return;
    this.dropTargetTabId = tab.id;
    this.dropTargetSide = side;
    cx.notify();
  }

  releaseTab(tab: TabInfo, i: number, shown: TabInfo[], cx: Context): void {
    const from = this.pressedTabIndex as number | null;
    const dropTargetSide = this.dropTargetSide;
    this.pressedTabIndex = null;
    this.dropTargetTabId = null;
    this.dropTargetSide = null;
    if (from === null) return;
    const position = reorderedTabPosition(from, i, dropTargetSide);
    if (position !== null) {
      run("tab.move", { id: shown[from].id, index: position });
      cx.notify();
      return;
    }
    run("tab.select", { id: tab.id });
    run(HERDR__COMMAND_ID.layoutSelect, {
      stack: LAYOUT__MAIN_CONTENT_ID,
      child: LAYOUT__TERMINAL_PAGE_ID,
    });
    cx.notify();
  }

  applyTabAction(cx: AsyncContext): void {
    const action = shared(`${MOD__ORCA_HEADER_ID}.action`) as
      | {
          kind?: string;
          tab?: string;
          direction?: Zone;
          terminal?: string | null;
          pane?: string | null;
        }
      | null
      | undefined;
    if (action && typeof action === "object") {
      setShared(`${MOD__ORCA_HEADER_ID}.action`, null);
      if (action.kind === "move-tab-split" && action.tab && action.direction) {
        moveTabToSplit(action.tab, action.direction, cx, undefined);
      } else if (action.kind === "unsplit-to-tab" && (action.terminal || action.pane)) {
        unsplitPaneToTab(action.terminal, cx, action.pane);
      }
    }
  }

  recoverMainWidth(root: LayoutNode | null | undefined, cx: AsyncContext): void {
    if (
      !this.visibilityControllers.sidebar.busy &&
      !this.visibilityControllers.rightSidebar.busy &&
      !this.nativeRecovering &&
      find(root, LAYOUT__MAIN_CONTENT_ID)?.size?.px != null
    ) {
      this.nativeRecovering = true;
      cx.spawn(async (taskCx) => {
        await taskCx.sleep(1);
        if (
          !this.visibilityControllers.sidebar.busy &&
          !this.visibilityControllers.rightSidebar.busy &&
          find(layoutTree(), LAYOUT__MAIN_CONTENT_ID)?.size?.px != null
        )
          run(HERDR__COMMAND_ID.layoutResize, { id: LAYOUT__MAIN_CONTENT_ID, weight: 1 });
        this.nativeRecovering = false;
      });
    }
  }

  syncSidebarToggle(cx: AsyncContext, sidebar: LayoutNode | null | undefined): void {
    if (shared("left-sidebar.settingsPrior")) return;
    if (takeToggle(this, "wantToggle")) this.toggleSidebar(cx);
    const px = sidebar?.size?.px;
    const controller = this.visibilityControllers.sidebar;
    if (
      !controller.busy &&
      !sidebar?.hidden &&
      px !== undefined &&
      px >= TAB_BAR__SIDEBAR_MIN_OPEN_PX &&
      controller.openPx !== px
    ) {
      controller.openPx = px;
      setShared("left-sidebar.openPx", controller.openPx);
    }
  }

  syncRightSidebarToggle(
    cx: AsyncContext,
    rightSidebar: LayoutNode | null | undefined,
    zoom: number,
  ): void {
    if (takeToggle(this, "wantRightSidebarToggle")) this.toggleRightSidebar(cx);
    if (this.visibilityControllers.rightSidebar.busy) return;
    if (shared("right-sidebar.openPx") === undefined && shared("panel.openPx") !== undefined)
      setShared("right-sidebar.openPx", shared("panel.openPx") as number);
    this.rememberRightSidebarWidth(rightSidebar);
    this.visibilityControllers.rightSidebar.clockPx =
      (rightSidebar?.hidden
        ? 1
        : (rightSidebar?.size?.px ?? TAB_BAR__RIGHT_SIDEBAR_DEFAULT_OPEN_PX)) / zoom;
  }

  rememberRightSidebarWidth(rightSidebar: LayoutNode | null | undefined): void {
    const px = rightSidebar?.size?.px;
    if (rightSidebar?.hidden || px === undefined || px < TAB_BAR__SIDEBAR_MIN_OPEN_PX) return;
    this.visibilityControllers.rightSidebar.openPx = px;
    setShared("right-sidebar.openPx", this.visibilityControllers.rightSidebar.openPx);
  }

  releaseTabBar(cx: AsyncContext): void {
    const paneDrag = shared(`${MOD__ORCA_HEADER_ID}.pane-drag`) as
      | { active?: boolean; terminal?: string | null; pane?: string | null }
      | undefined;
    if (paneDrag?.active) {
      setShared(`${MOD__ORCA_HEADER_ID}.pane-drag`, null);
      unsplitPaneToTab(paneDrag.terminal, cx, paneDrag.pane);
      cx.notify();
      return;
    }
    const live = dragRecord();
    if (live?.overlay) closeOverlay(live.overlay);
    setDragRecord(null);
    this.pressedTabIndex = null;
    this.dropTargetTabId = null;
    this.dropTargetSide = null;
    cx.notify();
  }

  headerSurface(
    header: NativeElement,
    { rightSidebar, zoomK }: { rightSidebar: LayoutNode | null | undefined; zoomK: number },
  ): NativeElement {
    return header
      .relative()
      .child(
        div()
          .id(RIGHT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID)
          .absolute()
          .left(0)
          .top(0)
          .h(1)
          .w(
            this.visibilityControllers.rightSidebar.clockPx ??
              (rightSidebar?.hidden
                ? 1
                : (rightSidebar?.size?.px ?? TAB_BAR__RIGHT_SIDEBAR_DEFAULT_OPEN_PX)) / zoomK,
          )
          .transition("width", {
            duration: SIDEBAR_ANIMATION__DURATION_MS,
            easing: "ease-in-out" as const,
          })
          .on_size_change((size, cx) =>
            this.visibilityControllers.rightSidebar.size(size, cx, this.sidebarVisibilityEnv()),
          ),
      )
      .on_mouse_move((e, cx) => {
        if (this.pressedTabIndex !== null && this.tabBarBounds)
          this.triggerSplit(this.tabBarBounds, e.position, cx);
      })
      .on_mouse_up("left", (_e, cx) => this.releaseTabBar(cx));
  }

  sidebarClock(header: NativeElement): NativeElement {
    return header
      .when(Boolean(props()?.pinSidebarTerminal), (el) =>
        el.on_size_change((size) => {
          this.nativeHeaderWidth = size.width;
        }),
      )
      .when(props()?.motion === "native", (el) =>
        el.relative().child(
          div()
            .id(LEFT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID)
            .absolute()
            .left(0)
            .top(0)
            .h(1)
            .w(this.visibilityControllers.sidebar.clockPx)
            .transition("width", {
              duration: SIDEBAR_ANIMATION__DURATION_MS,
              easing: "ease-in-out" as const,
            })
            .on_size_change((size, cx) =>
              this.visibilityControllers.sidebar.size(size, cx, this.sidebarVisibilityEnv()),
            ),
        ),
      );
  }

  render(cx: AsyncContext): NativeElement {
    const overlay = this.renderOverlay(cx);
    if (overlay) return overlay;
    const currentPage = find(layoutTree(), LAYOUT__MAIN_CONTENT_ID)?.active;
    const requestedPage = this.stabilizePageRequest(currentPage);
    this.syncTabsHeight();
    this.syncSettingsSidebar(cx, requestedPage === LAYOUT__AGENT_SETTINGS_PAGE_ID);
    if (requestedPage === LAYOUT__AGENT_SETTINGS_PAGE_ID) this.closeRightSidebarForSettings(cx);
    const frame = this.frameForPage(cx, currentPage);
    const base = h_flex().size_full().min_w(0);
    if (frame) base.pl(frame.leftPad).gap(0).items_center().bg(frame.bar);
    const header = this.sidebarClock(base);
    if (!frame) return this.settingsHeader(header);
    const row = addSidebarToggle(this.headerSurface(header, frame), this, frame);
    return addEndControls(addTabTrack(row, this, frame), this, frame);
  }

  renderOverlay(cx: AsyncContext): NativeElement | null {
    const p = props();
    if (this.isDialog || p?.confirmClose) return this.renderConfirmDialog(cx);
    if (this.isDropOverlay || p?.drop) return this.renderDrop();
    return null;
  }

  stabilizePageRequest(currentPage: string | null | undefined): string | null | undefined {
    if (this.settingsPageRequest?.page === currentPage) this.settingsPageRequest = null;
    return this.settingsPageRequest?.page ?? currentPage;
  }

  syncTabsHeight(): void {
    const tabs = find(layoutTree(), LAYOUT__HEADER_TAB_BAR_ID);
    if (tabs && tabs.size?.px !== TAB_BAR__HEIGHT_PX)
      run(HERDR__COMMAND_ID.layoutResize, {
        id: LAYOUT__HEADER_TAB_BAR_ID,
        px: TAB_BAR__HEIGHT_PX,
      });
  }

  frameForPage(cx: AsyncContext, currentPage: string | null | undefined): Frame | undefined {
    if (currentPage === LAYOUT__AGENT_SETTINGS_PAGE_ID) {
      this.wantToggle = 0;
      this.wantRightSidebarToggle = 0;
      return undefined;
    }
    if (currentPage) this.lastAppPage = currentPage;
    this.applyTabAction(cx);
    return this.tabBarFrame(cx);
  }

  requestSettingsPage(page: string, cx: Context): void {
    this.settingsPageRequest = { page, sent: false };
    cx.notify();
  }

  closeRightSidebarForSettings(cx: AsyncContext): void {
    const rightSidebar = find(layoutTree(), LAYOUT__RIGHT_SIDEBAR_ID);
    if (!rightSidebar || rightSidebar.hidden || this.visibilityControllers.rightSidebar.busy)
      return;
    this.toggleRightSidebarNative(cx);
  }

  selectRequestedSettingsPage(): void {
    const request = this.settingsPageRequest;
    if (!request || request.sent) return;
    request.sent = true;
    run(HERDR__COMMAND_ID.layoutSelect, { stack: LAYOUT__MAIN_CONTENT_ID, child: request.page });
  }

  finishSettings(open: boolean): void {
    if (open) this.showSettingsNav(false);
    else setShared("left-sidebar.settingsPrior", null);
    this.selectRequestedSettingsPage();
    if (shared("left-sidebar.settingsAnchor")) setShared("left-sidebar.settingsAnchor", null);
  }

  syncSettingsSidebar(cx: AsyncContext, open: boolean): void {
    const sidebar = find(layoutTree(), "left-sidebar");
    const prior = shared("left-sidebar.settingsPrior") as Flag | null | undefined;
    const controller = this.visibilityControllers.sidebar;
    const wide =
      (shared("left-sidebar.openPx") as number | undefined) ||
      controller.openPx ||
      controller.defaultOpen;
    const plan = settingsSidebarPlan({
      open,
      prior,
      sidebar,
      busy: controller.busy,
      zoom: zoomOf(),
      wide,
    });
    if (!plan) {
      if (!controller.busy) this.idleSettingsSidebar(open, prior, sidebar);
      return;
    }
    if (open && plan.flag !== prior) setShared("left-sidebar.settingsPrior", plan.flag);
    const collapsed = isCollapsed(sidebar);
    if (!open || collapsed) this.showSettingsNav(!open);
    if (plan.resize == null) {
      this.finishSettings(open);
      return;
    }
    this.moveSettingsSidebar(cx, open, plan, plan.resize, { sidebar, prior, wide });
  }

  idleSettingsSidebar(
    open: boolean,
    prior: Flag | null | undefined,
    sidebar: LayoutNode | null | undefined,
  ): void {
    if (open && prior && !sidebar?.hidden) this.showSettingsNav(false);
    this.selectRequestedSettingsPage();
    if (shared("left-sidebar.settingsAnchor")) setShared("left-sidebar.settingsAnchor", null);
  }

  moveSettingsSidebar(
    cx: AsyncContext,
    open: boolean,
    plan: SidebarPlan,
    resize: number,
    {
      sidebar,
      prior,
      wide,
    }: { sidebar: LayoutNode | null | undefined; prior: Flag | null | undefined; wide: number },
  ): void {
    const restore = (open ? plan.flag?.px : prior?.px) ?? wide;
    this.visibilityControllers.sidebar.openPx = restore;
    if (shared("left-sidebar.openPx") !== restore) setShared("left-sidebar.openPx", restore);
    const from = settingsFrom(sidebar, restore);
    if (settingsStabilized(resize, sidebar, from)) return this.finishSettings(open);
    const target = resize / restore;
    if (props()?.motion === "native") {
      this.moveSettingsNative(cx, open, resize, { sidebar, restore, target, from });
      return;
    }
    this.visibilityControllers.sidebar.moveStepped(
      cx,
      this.sidebarVisibilityEnv(),
      { open: restore, target, from: from / restore },
      () => {
        setShared("left-sidebar.collapsed", target === 0);
        this.finishSettings(open);
      },
    );
  }

  moveSettingsNative(
    cx: AsyncContext,
    open: boolean,
    resize: number,
    {
      sidebar,
      restore,
      target,
      from,
    }: { sidebar: LayoutNode | null | undefined; restore: number; target: number; from: number },
  ): void {
    const controller = this.visibilityControllers.sidebar;
    const zoom = zoomOf();
    const full = this.nativeHeaderWidth / zoom;
    const current = visibleSize(sidebar, 0);
    const left = open ? resize : current;
    const width = settingsHoldPx({ full, sidebar: left });
    if (width != null) setShared("left-sidebar.settingsAnchor", { left, width });
    const hold =
      props()?.pinSidebarTerminal && !this.nativePinned
        ? settingsHoldPx({ full, sidebar: open ? left : Math.min(current, resize) })
        : null;
    controller.clockPx = from / zoom;
    controller.move(cx, this.sidebarVisibilityEnv(), {
      node: sidebar,
      open: restore,
      target,
      pin: hold,
      before:
        open && this.settingsPageRequest ? () => this.selectRequestedSettingsPage() : undefined,
      after: () => this.finishSettings(open),
    });
  }

  showSettingsNav(show: boolean): void {
    const nav = find(layoutTree(), LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID);
    if (!nav || Boolean(nav.hidden) !== show || this.navAsked === show) return;
    this.navAsked = show;
    run(show ? HERDR__COMMAND_ID.layoutShow : HERDR__COMMAND_ID.layoutHide, { id: nav.id });
  }

  settingsHeader(header: NativeElement): NativeElement {
    const t = headerTheme();
    const desiredLeft = this.settingsButtonPosition();
    const back = this.settingsBack(t);
    const w: WindowState = herdrWindow() ?? this.windowState ?? {};
    return header
      .relative()
      .items_center()
      .justify_center()
      .bg(t.surface)
      .child(
        desiredLeft == null
          ? back
          : div().absolute().left(desiredLeft).top(TAB_BAR__SETTINGS_BUTTON_OFFSET_PX).child(back),
      )
      .when(Boolean(w.platform && w.platform !== "macos"), (el) =>
        el.child(this.settingsWindowControls(w, t)),
      );
  }

  settingsButtonPosition(): number | null {
    const root = layoutTree();
    const rightSidebar = find(root, LAYOUT__RIGHT_SIDEBAR_ID);
    const zoom = zoomOf();
    const vp = globalWindow()?.viewport_size();
    const left = 0;
    const right = rightSidebar
      ? this.rightSidebarWidth(rightSidebar, TAB_BAR__RIGHT_SIDEBAR_DEFAULT_OPEN_PX, zoom)
      : 0;
    return settingsButtonLeft(vp?.width, left, right, TAB_BAR__SETTINGS_BUTTON_WIDTH_PX);
  }

  rightSidebarWidth(rightSidebar: LayoutNode, defaultPx: number, zoom: number): number {
    if (rightSidebar.hidden) return 0;
    return (rightSidebar.size?.px ?? defaultPx) / zoom;
  }

  settingsBack(t: HeaderTheme): NativeElement {
    return h_flex()
      .id(AGENT_SETTINGS__EXIT_AGENT_SETTINGS_BUTTON_ID)
      .h(TAB_BAR__SETTINGS_BUTTON_HEIGHT_PX)
      .w(TAB_BAR__SETTINGS_BUTTON_WIDTH_PX)
      .flex_none()
      .items_center()
      .justify_center()
      .gap(TAB_BAR__SETTINGS_BACK_GAP_PX)
      .rounded_full()
      .border_1()
      .border_color(t.border)
      .bg(t.raised)
      .text_color(t.foreground)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .role("button")
      .accessibility_label("Back to app")
      .on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation())
      .on_click((_e, eventCx) => {
        this.returnToApp(eventCx);
      })
      .child(
        svg(PRODUCT_ASSET__CHEVRON_LEFT_ORCA_HEADER_SVG).size(TAB_BAR__SETTINGS_BACK_ICON_SIZE_PX),
      )
      .child(div().text_size(TAB_BAR__SETTINGS_BACK_TEXT_SIZE_PX).child("Back to app"));
  }

  returnToApp(cx: Context): void {
    const active = (spaces() ?? []).find((s) => s.active);
    const target = settingsReturnPage(
      this.lastAppPage,
      find(layoutTree(), LAYOUT__MAIN_CONTENT_ID)?.children,
      active,
    );
    this.welcomePage = active?.tabs?.length ? LAYOUT__TERMINAL_PAGE_ID : LAYOUT__WELCOME_PAGE_ID;
    this.requestSettingsPage(target, cx);
  }

  settingsWindowControls(w: WindowState, t: HeaderTheme): NativeElement {
    const winControl = (
      id: string,
      label: string,
      icon: string,
      action: () => unknown,
    ): NativeElement =>
      div()
        .id(id)
        .w(TAB_BAR__WINDOW_CONTROL_WIDTH_PX)
        .h_full()
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .text_color(t.muted)
        .hover((s) => s.bg(t.hover))
        .role("button")
        .accessibility_label(label)
        .tooltip(label)
        .on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation())
        .on_click(() => {
          action();
        })
        .child(svg(icon).size(TAB_BAR__WINDOW_CONTROL_ICON_SIZE_PX));
    return h_flex()
      .absolute()
      .right(0)
      .top(0)
      .bottom(0)
      .items_center()
      .child(
        winControl(
          HEADER__SETTINGS_MINIMIZE_WINDOW_BUTTON_ID,
          "Minimize",
          PRODUCT_ASSET__WIN_MIN_SVG,
          () => run(HERDR__COMMAND_ID.windowMinimize),
        ),
      )
      .child(
        winControl(
          HEADER__SETTINGS_MAXIMIZE_WINDOW_BUTTON_ID,
          "Maximize",
          w.maximized ? PRODUCT_ASSET__WIN_RESTORE_SVG : PRODUCT_ASSET__WIN_MAX_SVG,
          () => run(HERDR__COMMAND_ID.windowMaximize),
        ),
      )
      .child(
        winControl(
          HEADER__SETTINGS_CLOSE_WINDOW_BUTTON_ID,
          "Close window",
          PRODUCT_ASSET__WIN_CLOSE_SVG,
          () => run(HERDR__COMMAND_ID.windowClose),
        ),
      );
  }

  currentWindow(): WindowState {
    const live = herdrWindow();
    if (live) this.windowState = live;
    return live ?? this.windowState ?? {};
  }

  tabBarFrame(cx: AsyncContext): Frame {
    const t = headerTheme();
    const bar = t.surface;
    const space = (spaces() ?? []).find((candidate) => candidate.active);
    const shown = space?.tabs ?? [];
    const tabPanes = selectTabPanes(panes() ?? []);
    const unofficialPanes = unofficialByTerminal(terminals() ?? []);
    const geometry = this.tabBarGeometry(shown);
    const root = layoutTree();
    const sidebar = find(root, "left-sidebar");
    this.recoverMainWidth(root, cx);
    const w = this.currentWindow();
    const leftPad = trafficLightPadding(root, w);
    const zoomK = zoomOf();
    const toggleRightX = toggleLeft(w) + 36;
    const sbPx = scaledWidth(sidebar, 0, zoomK);
    const gapToCard = Math.max(sbPx, toggleRightX) - sbPx;
    const flushable = (c: TabInfo, i: number) =>
      c.active && i === 0 && !geometry.arrows.hasOverflow && this.scrollX <= 0;
    const rightSidebar = find(root, LAYOUT__RIGHT_SIDEBAR_ID);
    this.syncWindowChrome(cx, {
      space,
      sidebar,
      rightSidebar,
      body: find(root, LAYOUT__RIGHT_SIDEBAR_CONTENT_ID),
      zoomK,
    });
    return {
      t,
      bar,
      leftPad,
      sidebar,
      rightSidebar,
      zoomK,
      w,
      paneDrag: shared(`${MOD__ORCA_HEADER_ID}.pane-drag`) as Frame["paneDrag"],
      shown,
      space: space as SpaceInfo,
      geometry,
      tabPanes,
      unofficialPanes,
      gapToCard,
      flushable,
    };
  }

  syncWindowChrome(
    cx: AsyncContext,
    {
      space,
      sidebar,
      rightSidebar,
      body,
      zoomK,
    }: {
      space: SpaceInfo | undefined;
      sidebar: LayoutNode | null | undefined;
      rightSidebar: LayoutNode | null | undefined;
      body: LayoutNode | null | undefined;
      zoomK: number;
    },
  ): void {
    this.syncSidebarToggle(cx, sidebar);
    this.syncRightSidebarToggle(cx, rightSidebar, zoomK);
    const enabled = [
      ...((shared("workspace.panels") as string[] | undefined) ?? ["files", "changes"]),
    ];
    this.syncRightSidebar(space, rightSidebar, body, enabled);
    this.syncWelcomePage(cx);
    if (!this.visibilityControllers.sidebar.busy)
      this.visibilityControllers.sidebar.clockPx =
        (sidebar?.hidden ? 1 : (sidebar?.size?.px ?? TAB_BAR__SIDEBAR_DEFAULT_OPEN_PX)) / zoomK;
  }
}
