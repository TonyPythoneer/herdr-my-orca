import type { AsyncContext, Color, Context, FocusHandle, MouseMoveEvent } from "gpui-kit";
import type { PaneInfo, SpaceInfo, TabInfo } from "herdr";
import type { TabArrows, TabSlot } from "@/app/components/header/tab-bar-scroll";
import type { UnofficialApp } from "@/settings/definitions/unofficial-apps";
import type { LayoutNode, Point, WindowState } from "@/app/models/layout";
import type {
  SidebarVisibilityController,
  SidebarVisibilityEnv,
} from "@/app/services/workspace/sidebar-visibility-controller";

export type HeaderTheme = {
  surface: Color;
  background: Color;
  foreground: Color;
  muted: Color;
  dim: Color;
  popover: Color;
  border: Color;
  solid: Color;
  solid_foreground: Color;
  input: Color;
  raised: Color;
  hover: Color;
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
  shown: TabInfo[];
  space: SpaceInfo;
  tabPanes: Map<string, PaneInfo>;
  unofficialPanes: Map<unknown, UnofficialApp>;
  gapToCard: number;
  flushable: (tab: TabInfo, index: number) => boolean;
  geometry: TabGeometry;
};

export type DropBox = { left: number; top: number; width: number; height: number };

export type DropModel = {
  id: string;
  bodyWidth: number;
  bodyHeight: number;
  tabBarBox: DropBox;
  tabBarHeight: number;
  half: DropBox | null | undefined;
};

export type TabBarState = { bar: Color; leftPad: number };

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

export type Tabs = {
  visibilityControllers: {
    sidebar: SidebarVisibilityController;
    rightSidebar: SidebarVisibilityController;
  };
  sidebarVisibilityEnv(): SidebarVisibilityEnv;
  nativeHeaderWidth: number;
  windowState?: WindowState | null;
  handle?: FocusHandle;
  isDialog?: boolean;
  isDropOverlay?: boolean;
  settingsButtonPosition(): number | null;
  returnToApp(cx: Context): void;
  overlayKind(): "confirm" | "drop" | null;
  headerFrame(cx: AsyncContext): Frame | undefined;
  dropModel(): DropModel | null;
  moveDrop(tabBarBox: DropBox, tabBarHeight: number, at: Point, cx: Context): void;
  drop(): void;
  escapeDrop(key: string, cx: Context): void;
  triggerSplit(box: DropBox | null | undefined, at: Point, cx: AsyncContext): boolean;
  releaseTabBar(cx: AsyncContext): void;
  wantToggle?: number;
  wantRightSidebarToggle?: number;
  hoveredTabId?: string | null;
  pressedTabIndex?: number | null;
  dropTargetTabId?: string | null;
  dropTargetSide?: "left" | "right" | null;
  scrollX: number;
  viewportWidth: number;
  plusBounds?: { x: number; y: number; width: number; height: number };
  tabBarBounds?: { x: number; y: number; width: number; height: number };
  pressAt?: { x: number; y: number };
  draggedTabId?: string;
  dragTerminal?: string | null;
  dragPane?: string | null;
  newTabMenuAt(): "pointer" | { x: number; y: number };
  scrollTabBar(direction: "start" | "end", cx: Context): void;
  sliding(): boolean;
  wheelTabBar(e: { delta?: { x?: number; y?: number } }, cx: Context): void;
  moveOverTab(tab: TabInfo, i: number, e: MouseMoveEvent, cx: Context): void;
  releaseTab(tab: TabInfo, i: number, shown: TabInfo[], cx: Context): void;
  measureTabWidth(id: string, width: number, cx: Context): void;
  unofficialApp(
    pane: PaneInfo | null | undefined,
    byTerminal?: Map<unknown, UnofficialApp>,
  ): UnofficialApp | null;
  getTabLabel(
    c: { id: string; name: string; named?: boolean },
    pane?: PaneInfo | null,
    unofficial?: UnofficialApp | null,
  ): string;
  requestCloseTab(tab: TabInfo): void;
};
