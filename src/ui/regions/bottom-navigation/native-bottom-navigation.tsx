import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__BOTTOM_NAVIGATION,
} from "@/config/definitions/product-assets";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { type AsyncContext, type Color, type NativeElement } from "gpui-kit";
import { theme, layout, spaces, closeOverlay, props, setShared, shared, checking } from "herdr";
import { run, openOverlay } from "@/apis/native/herdr/core-routing";
import {
  USAGE_STATS__OVERLAY_KEY,
  USAGE_STATS__ROUTE,
} from "@/config/definitions/usage-stats-storage";
import {
  USAGE_STATS__DIALOG_HEIGHT_SHARE,
  USAGE_STATS__DIALOG_WIDTH_SHARE,
} from "@/config/ui-settings/usage-stats-layout";
import { StatsDialog } from "@/ui/regions/bottom-navigation/usage-stats-dialog";
import { refreshUsage } from "@/ui/regions/bottom-navigation/usage-stats-refresh";
import { startTaskRunner } from "@/ui/regions/bottom-navigation/scheduler";
import { settingsReturnPage } from "@/ui/pages/agent-settings/agent-settings-route";
import { HoverTooltipArrow, hoverTooltip } from "@/ui/components/hover-tooltip";
import { IconButton } from "@/ui/components/icon-button";
import { themeColor } from "@/ui/runtime/theme-color";
import { FooterSegmentFit } from "@/ui/regions/bottom-status-bar/footer-segment-fit";
import {
  BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
  BOTTOM_NAVIGATION__AGENTS_TOOLTIP_ID,
  BOTTOM_NAVIGATION__HELP_BUTTON_ID,
  BOTTOM_NAVIGATION__HELP_TOOLTIP_ID,
  BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID,
  BOTTOM_NAVIGATION__SETTINGS_TOOLTIP_ID,
  BOTTOM_NAVIGATION__STATS_BUTTON_ID,
  BOTTOM_NAVIGATION__STATS_TOOLTIP_ID,
  BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
  BOTTOM_NAVIGATION__TASKS_TOOLTIP_ID,
} from "@/config/definitions/ui-ids/bottom-navigation-ids";
import {
  LAYOUT__BOTTOM_NAVIGATION_ID,
  LAYOUT__AGENT_SETTINGS_PAGE_ID,
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__MODEL_PROVIDERS_PAGE_ID,
  LAYOUT__TASKS_PAGE_ID,
} from "@/config/definitions/layout-ids";
import {
  BOTTOM_NAVIGATION__BUTTON_PX,
  BOTTOM_NAVIGATION__DIVIDER_PX,
  BOTTOM_NAVIGATION__ICON_PX,
  BOTTOM_NAVIGATION__RADIUS_PX,
  BOTTOM_NAVIGATION__SPACE_PX,
  BOTTOM_NAVIGATION__TEXT_PX,
} from "@/config/ui-settings/bottom-navigation-layout";
import { MOD__BOTTOM_NAVIGATION_ID, MOD__HEADER_ID } from "@/config/definitions/mod-ids";
import type { LayoutNode } from "@/models/layout";

type BottomNavigationTheme = {
  surface: Color;
  border: Color;
  muted: Color;
  foreground: Color;
  background: Color;
  hover: Color;
  dim: Color;
};

type SharedAssetPath = `${typeof PRODUCT_ASSET_PREFIX__ASSETS}${string}`;

const BOTTOM_NAVIGATION_ICON_DIR = PRODUCT_ASSET_PREFIX__BOTTOM_NAVIGATION;
const SHARED_ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;
const COMMAND = {
  selectLayout: HERDR__COMMAND_ID.layoutSelect,
  agentSettings: `${MOD__HEADER_ID}.agent-settings`,
  settings: "app.settings",
  palette: "app.palette",
} as const;

const SHARED_ASSET_PATHS: Readonly<Partial<Record<string, SharedAssetPath>>> = Object.freeze({});

function find(node: LayoutNode | null | undefined, id: string): LayoutNode | null {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

function activePage(): string | null {
  const page = find(layout() as LayoutNode | undefined, LAYOUT__MAIN_CONTENT_ID)?.active;
  return typeof page === "string" ? page : null;
}

function appPage(): string {
  const activeSpace = (spaces() ?? []).find((space) => space.active);
  return settingsReturnPage(
    null,
    find(layout() as LayoutNode | undefined, LAYOUT__MAIN_CONTENT_ID)?.children,
    activeSpace,
  );
}

function toggleAgentsPage(): void {
  const page = activePage();
  if (page === LAYOUT__AGENT_SETTINGS_PAGE_ID || page === LAYOUT__MODEL_PROVIDERS_PAGE_ID)
    run(COMMAND.selectLayout, { stack: LAYOUT__MAIN_CONTENT_ID, child: appPage() });
  else run(COMMAND.agentSettings);
}

function toggleTasksPage(): void {
  run(COMMAND.selectLayout, {
    stack: LAYOUT__MAIN_CONTENT_ID,
    child: activePage() === LAYOUT__TASKS_PAGE_ID ? appPage() : LAYOUT__TASKS_PAGE_ID,
  });
}

const overlayRoute = (): string | undefined => (props() as { route?: string } | null)?.route;

const openStatsDialog = (): string | null => {
  const id = shared(USAGE_STATS__OVERLAY_KEY);
  return typeof id === "string" && id ? id : null;
};

function toggleStatsDialog(): void {
  const open = openStatsDialog();
  if (open) {
    closeOverlay(open);
    setShared(USAGE_STATS__OVERLAY_KEY, null);
    return;
  }
  openOverlay({
    mod: MOD__BOTTOM_NAVIGATION_ID,
    kind: "dialog",
    width: USAGE_STATS__DIALOG_WIDTH_SHARE,
    height: USAGE_STATS__DIALOG_HEIGHT_SHARE,
    props: { route: USAGE_STATS__ROUTE },
  });
}

function tint(hex: Color, alpha: number): Color {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}

function sharedAsset(path: string): SharedAssetPath {
  return SHARED_ASSET_PATHS[path] ?? `${SHARED_ASSET_DIR}${path.slice(path.lastIndexOf("/") + 1)}`;
}

type NavButton = {
  id: string;
  tooltipId: string;
  icon: string;
  label: string;
  onActivate: () => void;
  active?: (page: string | null) => boolean;
};

const NAV_BUTTONS: readonly NavButton[] = [
  {
    id: BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
    tooltipId: BOTTOM_NAVIGATION__AGENTS_TOOLTIP_ID,
    icon: "bot",
    label: "Agents",
    onActivate: toggleAgentsPage,
    active: (page) =>
      page === LAYOUT__AGENT_SETTINGS_PAGE_ID || page === LAYOUT__MODEL_PROVIDERS_PAGE_ID,
  },
  {
    id: BOTTOM_NAVIGATION__STATS_BUTTON_ID,
    tooltipId: BOTTOM_NAVIGATION__STATS_TOOLTIP_ID,
    icon: "chart-column",
    label: "Stats",
    onActivate: toggleStatsDialog,
    active: () => openStatsDialog() !== null,
  },
  {
    id: BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
    tooltipId: BOTTOM_NAVIGATION__TASKS_TOOLTIP_ID,
    icon: "clock",
    label: "Tasks",
    onActivate: toggleTasksPage,
    active: (page) => page === LAYOUT__TASKS_PAGE_ID,
  },
  {
    id: BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID,
    tooltipId: BOTTOM_NAVIGATION__SETTINGS_TOOLTIP_ID,
    icon: "settings",
    label: "Settings",
    onActivate: () => run(COMMAND.settings),
  },
  {
    id: BOTTOM_NAVIGATION__HELP_BUTTON_ID,
    tooltipId: BOTTOM_NAVIGATION__HELP_TOOLTIP_ID,
    icon: "circle-help",
    label: "Help",
    onActivate: () => run(COMMAND.palette),
  },
];

function navButton(
  t: BottomNavigationTheme,
  { id, tooltipId, icon, label, onActivate, active: isActive }: NavButton,
  arrow: HoverTooltipArrow,
  page: string | null,
  { iconSizePx = BOTTOM_NAVIGATION__ICON_PX }: { iconSizePx?: number } = {},
): NativeElement {
  const active = isActive?.(page) ?? false;
  return hoverTooltip(
    IconButton({
      id: id,
      label: label,
      icon: (
        <svg path={sharedAsset(`${BOTTOM_NAVIGATION_ICON_DIR}${icon}.svg`)} size={iconSizePx} />
      ),
      ...{
        t,
        size: BOTTOM_NAVIGATION__BUTTON_PX,
        radius: BOTTOM_NAVIGATION__RADIUS_PX,
        active,
        onActivate,
      },
    }),
    label,
    { id: tooltipId, arrow },
  );
}

type DividerSizes = { widthPx?: number; heightPx?: number };

function Divider(
  t: BottomNavigationTheme,
  { widthPx = 1, heightPx = BOTTOM_NAVIGATION__DIVIDER_PX }: DividerSizes = {},
): NativeElement {
  return <div w={widthPx} h={heightPx} flex_none bg={tint(themeColor(t.muted), 0.5)} />;
}

function navItem(index: number): NavButton {
  const button = NAV_BUTTONS[index];
  if (!button) throw new Error(`missing navigation button at index ${index}`);
  return button;
}

export function AgentsSettingsButton(
  t: BottomNavigationTheme,
  arrow: HoverTooltipArrow,
  page: string | null,
): NativeElement {
  return navButton(t, navItem(0), arrow, page);
}

export function StatsButton(
  t: BottomNavigationTheme,
  arrow: HoverTooltipArrow,
  page: string | null,
): NativeElement {
  return navButton(t, navItem(1), arrow, page);
}

export function TasksButton(
  t: BottomNavigationTheme,
  arrow: HoverTooltipArrow,
  page: string | null,
): NativeElement {
  return navButton(t, navItem(2), arrow, page);
}

export function SettingsButton(
  t: BottomNavigationTheme,
  arrow: HoverTooltipArrow,
  page: string | null,
): NativeElement {
  return navButton(t, navItem(3), arrow, page);
}

export function HelpButton(
  t: BottomNavigationTheme,
  arrow: HoverTooltipArrow,
  page: string | null,
): NativeElement {
  return navButton(t, navItem(4), arrow, page);
}

export default class Navigation {
  private stopTaskRunner: (() => void) | undefined;

  private fit = new FooterSegmentFit(LAYOUT__BOTTOM_NAVIGATION_ID);
  private readonly arrows = new Map(NAV_BUTTONS.map(({ id }) => [id, new HoverTooltipArrow()]));

  private stats: StatsDialog | undefined;

  init(_props: unknown, cx: AsyncContext): void {
    if (overlayRoute() === USAGE_STATS__ROUTE) {
      this.stats = new StatsDialog();
      this.stats.init(cx);
      return;
    }

    setShared(USAGE_STATS__OVERLAY_KEY, null);

    if (!checking()) void refreshUsage().catch(() => null);
    this.stopTaskRunner = startTaskRunner(cx);
  }

  close(): void {
    this.stats?.close();
    this.stopTaskRunner?.();
    this.stopTaskRunner = undefined;
  }

  private arrowFor(id: string): HoverTooltipArrow {
    return this.arrows.get(id) ?? new HoverTooltipArrow();
  }

  private navigationButtons(t: BottomNavigationTheme, page: string | null): NativeElement {
    return (
      <h_flex flex_1 items_center justify_end gap={BOTTOM_NAVIGATION__SPACE_PX}>
        {AgentsSettingsButton(t, this.arrowFor(BOTTOM_NAVIGATION__AGENTS_BUTTON_ID), page)}
        {StatsButton(t, this.arrowFor(BOTTOM_NAVIGATION__STATS_BUTTON_ID), page)}
        {TasksButton(t, this.arrowFor(BOTTOM_NAVIGATION__TASKS_BUTTON_ID), page)}
        {SettingsButton(t, this.arrowFor(BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID), page)}
        {HelpButton(t, this.arrowFor(BOTTOM_NAVIGATION__HELP_BUTTON_ID), page)}
        {Divider(t)}
      </h_flex>
    );
  }

  bottomNavigation(t: BottomNavigationTheme): NativeElement {
    return this.fit.render(
      <h_flex
        items_center
        pl={BOTTOM_NAVIGATION__SPACE_PX}
        pr={BOTTOM_NAVIGATION__SPACE_PX}
        text_size={BOTTOM_NAVIGATION__TEXT_PX}
      >
        {this.navigationButtons(t, activePage())}
      </h_flex>,
    );
  }

  render(): NativeElement {
    if (this.stats) return this.stats.render();
    return this.bottomNavigation(theme() as BottomNavigationTheme);
  }
}
