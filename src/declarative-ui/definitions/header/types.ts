import type { Color, Context, MouseMoveEvent } from "gpui-kit";
import type { PaneInfo, SpaceInfo, TabInfo } from "herdr";
import type { TabArrows, TabSlot } from "../../../composables/tab-bar/tab-bar-scroll.js";
import type { UnofficialApp } from "../../../config/definitions/unofficial-apps.js";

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
  t: HeaderTheme;
  shown: TabInfo[];
  space: SpaceInfo;
  tabPanes: Map<string, PaneInfo>;
  unofficialPanes: Map<unknown, UnofficialApp>;
  gapToCard: number;
  flushable: (tab: TabInfo, index: number) => boolean;
  geometry: TabGeometry;
};

export type Tabs = {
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
