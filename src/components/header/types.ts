import type { Color, Context, MouseMoveEvent } from "gpui-kit";
import type { PaneInfo, SpaceInfo, TabInfo } from "herdr";
import type { TabArrows, TabSlot } from "../../composables/tab-strip/tab-strip-scroll.js";
import type { UnofficialApp } from "../../config/definitions/unofficial-apps.js";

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

export type LayoutNode = {
  id?: string;
  hidden?: boolean;
  size?: { px?: number };
  active?: string;
  children?: LayoutNode[];
  traffic_lights?: number[];
};

export type WindowState = {
  platform?: string;
  titlebar?: string;
  fullscreen?: boolean;
  maximized?: boolean;
};

export type ConfirmClose = {
  kind?: string;
  tabId?: string;
  tabLabel?: string;
  scope?: string;
  tabIds?: string[];
  detail?: string;
};

export type HeaderProps = {
  confirmClose?: ConfirmClose;
  drop?: boolean;
  overlay?: string;
  motion?: string;
  pinSidebarTerminal?: boolean;
  zoom?: number;
  measureSidebar?: boolean;
  measurePanel?: boolean;
};

export type Flag = { px?: number | null; hidden?: boolean };

export type Point = { x: number; y: number };

export type TabGeometry = {
  arrows: TabArrows;
  slot: TabSlot;
  activeTab: TabInfo | null;
  activeIndex: number;
  activeWidth: number;
  docked: boolean;
};

export type StripFrame = {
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
  wantPanelToggle?: number;
  hoveredTab?: string | null;
  pressed?: number | null;
  overTab?: string | null;
  overSide?: "left" | "right" | null;
  scrollX: number;
  viewportWidth: number;
  plusBounds?: { x: number; y: number; width: number; height: number };
  stripBounds?: { x: number; y: number; width: number; height: number };
  pressAt?: { x: number; y: number };
  dragTab?: string;
  dragTerminal?: string | null;
  dragPane?: string | null;
  newMenuAt(): "pointer" | { x: number; y: number };
  scrollTabStrip(direction: "start" | "end", cx: Context): void;
  sliding(): boolean;
  wheelTabStrip(e: { delta?: { x?: number; y?: number } }, cx: Context): void;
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
