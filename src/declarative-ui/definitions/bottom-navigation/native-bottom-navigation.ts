import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__BOTTOM_NAVIGATION,
} from "../../../config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { View, div, svg, type AsyncContext, type Color, type NativeElement } from "gpui-kit";
import { h_flex } from "gpui-base";
import { theme, run, layout } from "herdr";
import { startTaskRunner } from "../../../composables/bottom-navigation/scheduler.js";
import { IconButton } from "../../extensions/icon-button.js";
import { themeColor } from "../../extensions/theme-color.js";
import {
  BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
  BOTTOM_NAVIGATION__HELP_BUTTON_ID,
  BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID,
  BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
} from "../../../config/definitions/ui-ids/bottom-navigation-ids.js";
import {
  LAYOUT__AGENT_SETTINGS_PAGE_ID,
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__TASKS_PAGE_ID,
} from "../../../config/definitions/layout-ids.js";
import {
  BOTTOM_NAVIGATION__BUTTON_PX,
  BOTTOM_NAVIGATION__DIVIDER_PX,
  BOTTOM_NAVIGATION__ICON_PX,
  BOTTOM_NAVIGATION__RADIUS_PX,
  BOTTOM_NAVIGATION__SPACE_PX,
  BOTTOM_NAVIGATION__TEXT_PX,
} from "../../../config/ui-settings/bottom-navigation-layout.js";
import { MOD__ORCA_HEADER_ID } from "../../../config/definitions/mod-ids.js";

type LayoutNode = {
  id?: unknown;
  active?: unknown;
  children?: readonly (LayoutNode | null | undefined)[] | null;
};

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
  agentSettings: `${MOD__ORCA_HEADER_ID}.agent-settings`,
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

function tint(hex: Color, alpha: number): Color {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}

function sharedAsset(path: string): SharedAssetPath {
  return SHARED_ASSET_PATHS[path] ?? `${SHARED_ASSET_DIR}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export default class BottomNavigation extends View {
  private stopTaskRunner: (() => void) | undefined;

  init(_props: unknown, cx: AsyncContext): void {
    this.stopTaskRunner = startTaskRunner(cx);
  }

  close(): void {
    this.stopTaskRunner?.();
    this.stopTaskRunner = undefined;
  }

  private divider(t: BottomNavigationTheme): NativeElement {
    return div()
      .w(1)
      .h(BOTTOM_NAVIGATION__DIVIDER_PX)
      .flex_none()
      .bg(tint(themeColor(t.muted), 0.5));
  }

  private navigationButtons(t: BottomNavigationTheme, agentsActive: boolean): NativeElement {
    const row = (
      id: string,
      icon: string,
      label: string,
      action: () => void,
      active = false,
    ): NativeElement =>
      IconButton(
        id,
        label,
        svg(sharedAsset(`${BOTTOM_NAVIGATION_ICON_DIR}${icon}.svg`)).size(
          BOTTOM_NAVIGATION__ICON_PX,
        ),
        {
          t,
          size: BOTTOM_NAVIGATION__BUTTON_PX,
          radius: BOTTOM_NAVIGATION__RADIUS_PX,
          tooltip: label,
          active,
          onActivate: action,
        },
      );
    return h_flex()
      .flex_1()
      .items_center()
      .justify_end()
      .gap(BOTTOM_NAVIGATION__SPACE_PX)
      .child(
        row(
          BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
          "bot",
          "Agents",
          () => run(COMMAND.agentSettings),
          agentsActive,
        ),
      )
      .child(
        row(BOTTOM_NAVIGATION__TASKS_BUTTON_ID, "clock", "Tasks", () =>
          run(COMMAND.selectLayout, {
            stack: LAYOUT__MAIN_CONTENT_ID,
            child: LAYOUT__TASKS_PAGE_ID,
          }),
        ),
      )
      .child(
        row(BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID, "settings", "Settings", () =>
          run(COMMAND.settings),
        ),
      )
      .child(
        row(BOTTOM_NAVIGATION__HELP_BUTTON_ID, "circle-help", "Help", () => run(COMMAND.palette)),
      )
      .child(this.divider(t));
  }

  bottomNavigation(t: BottomNavigationTheme): NativeElement {
    const agentsActive =
      find(layout() as LayoutNode | undefined, LAYOUT__MAIN_CONTENT_ID)?.active ===
      LAYOUT__AGENT_SETTINGS_PAGE_ID;

    return h_flex()
      .size_full()
      .items_center()
      .bg(themeColor(t.surface))
      .border_t(1)
      .border_color(themeColor(t.border))
      .pl(BOTTOM_NAVIGATION__SPACE_PX)
      .pr(BOTTOM_NAVIGATION__SPACE_PX)
      .text_size(BOTTOM_NAVIGATION__TEXT_PX)
      .child(this.navigationButtons(t, agentsActive));
  }

  render(): NativeElement {
    return this.bottomNavigation(theme() as BottomNavigationTheme);
  }
}
