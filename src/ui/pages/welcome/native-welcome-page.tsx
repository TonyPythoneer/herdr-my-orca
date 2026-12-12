import { shortcutMatchesAction } from "@/config/definitions/core-mod-command";
import { APP_NAME } from "@/config/definitions/app";
import { WELCOME_PAGE__SHARED_ASSET_PATHS } from "@/config/definitions/welcome-page-assets";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__WELCOME_PAGE,
} from "@/config/definitions/product-assets";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { MOD__NEW_TAB_MENU_ID, MOD__WORKSPACE_SETTINGS_ID } from "@/config/definitions/mod-ids";
import { type Color, type NativeElement } from "gpui-kit";
import { keys } from "herdr";
import { openOverlay } from "@/apis/native/herdr/core-routing";
import { OButton } from "@/ui/components/button";
import { readTheme, type ThemeColors } from "@/ui/runtime/theme-color";
import {
  WELCOME_PAGE__ADD_PROJECT_BUTTON_ID,
  WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID,
} from "@/config/definitions/ui-ids/welcome-page-ids";
import { readUserProjects } from "@/stores/workspace/project-catalog";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_WIDTH_PX,
} from "@/config/ui-settings/workspace-settings-layout";
import {
  WELCOME_PAGE__TEXT_SMALL_PX,
  WELCOME_PAGE__TEXT_BODY_PX,
  WELCOME_PAGE__ICON_SIZE_PX,
  WELCOME_PAGE__KEYCAP_HEIGHT_PX,
  WELCOME_PAGE__KEYCAP_MIN_WIDTH_PX,
  WELCOME_PAGE__KEYCAP_PADDING_X_PX,
  WELCOME_PAGE__KEYCAP_PADDING_Y_PX,
  WELCOME_PAGE__KEYCAP_ROW_GAP_PX,
  WELCOME_PAGE__KEYCAP_RADIUS_PX,
  WELCOME_PAGE__BRAND_LOGO_ICON_SIZE_PX,
  WELCOME_PAGE__BRAND_LOGO_ICON_RADIUS_PX,
  WELCOME_PAGE__BRAND_LOGO_ICON_TEXT_SIZE_PX,
  WELCOME_PAGE__ACTION_BUTTON_HEIGHT_PX,
  WELCOME_PAGE__ACTION_BUTTON_PADDING_X_PX,
  WELCOME_PAGE__ACTION_BUTTON_GAP_PX,
  WELCOME_PAGE__ACTION_BUTTON_RADIUS_PX,
  WELCOME_PAGE__ACTION_ROW_GAP_PX,
  WELCOME_PAGE__CREATE_MENU_WIDTH_PX,
  WELCOME_PAGE__SHORTCUT_ROW_WIDTH_PX,
  WELCOME_PAGE__SHORTCUT_ROW_GAP_PX,
  WELCOME_PAGE__SHORTCUT_LIST_MARGIN_TOP_PX,
  WELCOME_PAGE__SHORTCUT_LIST_GAP_PX,
  WELCOME_PAGE__COLUMN_GAP_PX,
  WELCOME_PAGE__COLUMN_PADDING_Y_PX,
  WELCOME_PAGE__HEADING_TEXT_SIZE_PX,
  WELCOME_PAGE__COLUMN_WIDTH_PX,
  WELCOME_PAGE__COLUMN_PADDING_X_PX,
} from "@/config/ui-settings/welcome-page-layout";

type WelcomePageTheme = { border: Color; muted: Color; foreground: Color; appBackground: Color };

const WELCOME_PAGE_ASSET_DIR = PRODUCT_ASSET_PREFIX__WELCOME_PAGE;
const SHARED_ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;

const ACTION = {
  newSpace: HERDR__COMMAND_ID.spaceNew,
  previousSpace: "space.prev",
  nextSpace: "space.next",
} as const;
const CREATE_WORKSPACE = "Create workspace";
const KEY_SEPARATOR = "+";

const BRAND_FOREGROUND: Color = "#f0f0f0";
const BRAND_BACKGROUND: Color = "#12181e";
const BRAND_BORDER: Color = "#f0f0f033";
const KEYCAP_BACKGROUND: Color = "#f0f0f00f";
const BUTTON_BACKGROUND: Color = "#f0f0f012";
const BUTTON_HOVER_BACKGROUND: Color = "#f0f0f01f";

function sharedAsset(path: string): string {
  return (
    WELCOME_PAGE__SHARED_ASSET_PATHS[path] ??
    `${SHARED_ASSET_DIR}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

function welcomePageTheme(raw: ThemeColors): WelcomePageTheme {
  return {
    border: raw.border,
    muted: raw.muted,
    foreground: raw.foreground,
    appBackground: raw.canvas,
  };
}

type KeycapSizes = { heightPx?: number; minWidthPx?: number };

function keyboardShortcutKey(
  label: string,
  t: WelcomePageTheme,
  {
    heightPx = WELCOME_PAGE__KEYCAP_HEIGHT_PX,
    minWidthPx = WELCOME_PAGE__KEYCAP_MIN_WIDTH_PX,
  }: KeycapSizes = {},
) {
  return (
    <div
      flex_none
      h={heightPx}
      min_w={minWidthPx}
      px={WELCOME_PAGE__KEYCAP_PADDING_X_PX}
      py={WELCOME_PAGE__KEYCAP_PADDING_Y_PX}
      flex
      items_center
      justify_center
      rounded={WELCOME_PAGE__KEYCAP_RADIUS_PX}
      border_1
      border_color={t.border}
      bg={KEYCAP_BACKGROUND}
      text_size={WELCOME_PAGE__TEXT_SMALL_PX}
      font_medium
      text_color={t.muted}
    >
      {label}
    </div>
  );
}

function combo(caps: string[], t: WelcomePageTheme) {
  return (
    <h_flex items_center gap={WELCOME_PAGE__KEYCAP_ROW_GAP_PX}>
      {caps.flatMap((key, i) => [
        ...(i
          ? [
              <div text_size={WELCOME_PAGE__TEXT_SMALL_PX} text_color={t.muted}>
                {KEY_SEPARATOR}
              </div>,
            ]
          : []),
        keyboardShortcutKey(key, t),
      ])}
    </h_flex>
  );
}

function keysFor(action: string): string[] {
  const found = (keys() ?? []).find((b) => shortcutMatchesAction(b.action, action));
  return found
    ? String(found.keys)
        .replace(/\s*\+\s*/g, KEY_SEPARATOR)
        .split(KEY_SEPARATOR)
    : [];
}

function welcomePageLogoIcon({
  iconSizePx = WELCOME_PAGE__BRAND_LOGO_ICON_SIZE_PX,
}: { iconSizePx?: number } = {}) {
  return (
    <div
      size={iconSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={WELCOME_PAGE__BRAND_LOGO_ICON_RADIUS_PX}
      border_1
      border_color={BRAND_BORDER}
      bg={BRAND_BACKGROUND}
      text_size={WELCOME_PAGE__BRAND_LOGO_ICON_TEXT_SIZE_PX}
      font_bold
      text_color={BRAND_FOREGROUND}
    >
      HERDR
    </div>
  );
}

type WelcomeActionButton = {
  id: string;
  icon: string;
  label: string;
  onActivate: () => void;
};

type ActionButtonSizes = { heightPx?: number; textBodyPx?: number; iconSizePx?: number };

export function actionButton(
  { id, icon, label, onActivate }: WelcomeActionButton,
  t: WelcomePageTheme,
  {
    heightPx = WELCOME_PAGE__ACTION_BUTTON_HEIGHT_PX,
    textBodyPx = WELCOME_PAGE__TEXT_BODY_PX,
    iconSizePx = WELCOME_PAGE__ICON_SIZE_PX,
  }: ActionButtonSizes = {},
) {
  return (
    <OButton
      shape="dialog"
      id={id}
      label={label}
      boxHeightPx={heightPx}
      boxPaddingXPx={WELCOME_PAGE__ACTION_BUTTON_PADDING_X_PX}
      iconGapPx={WELCOME_PAGE__ACTION_BUTTON_GAP_PX}
      boxRadiusPx={WELCOME_PAGE__ACTION_BUTTON_RADIUS_PX}
      boxFontSizePx={textBodyPx}
      boxMedium
      boxBorderColor={t.border}
      boxBackground={BUTTON_BACKGROUND}
      boxColor={t.foreground}
      boxHoverBackground={BUTTON_HOVER_BACKGROUND}
      icon={
        <svg
          path={sharedAsset(`${WELCOME_PAGE_ASSET_DIR}${icon}.svg`)}
          size={iconSizePx}
          flex_none
        />
      }
      onClick={onActivate}
    />
  );
}

function actionRow(t: WelcomePageTheme) {
  return (
    <h_flex items_center justify_center gap={WELCOME_PAGE__ACTION_ROW_GAP_PX}>
      {actionButton(
        {
          id: WELCOME_PAGE__ADD_PROJECT_BUTTON_ID,
          icon: "folder-plus",
          label: "Add project",
          onActivate: () =>
            openOverlay({
              mod: MOD__WORKSPACE_SETTINGS_ID,
              kind: "popup",
              width: WORKSPACE_SETTINGS__ADD_PROJECT_MENU_WIDTH_PX,
              height: WORKSPACE_SETTINGS__ADD_PROJECT_MENU_HEIGHT_PX,
              at: "pointer",
              props: { addProjectMenu: true },
            }),
        },
        t,
      )}
      {actionButton(
        {
          id: WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID,
          icon: "git-branch-plus",
          label: CREATE_WORKSPACE,
          onActivate: () =>
            openOverlay({
              mod: MOD__NEW_TAB_MENU_ID,
              kind: "window",
              frame: "none",
              width: WELCOME_PAGE__CREATE_MENU_WIDTH_PX,
            }),
        },
        t,
      )}
    </h_flex>
  );
}

function shortcutRow(
  label: string,
  action: string,
  t: WelcomePageTheme,
  { widthPx = WELCOME_PAGE__SHORTCUT_ROW_WIDTH_PX }: { widthPx?: number } = {},
) {
  const ks = keysFor(action);
  return (
    <h_flex w={widthPx} items_center justify_between gap={WELCOME_PAGE__SHORTCUT_ROW_GAP_PX}>
      <div text_size={WELCOME_PAGE__TEXT_BODY_PX} text_color={t.muted}>
        {label}
      </div>
      {ks.length ? combo(ks, t) : <div />}
    </h_flex>
  );
}

function shortcutList(t: WelcomePageTheme) {
  return (
    <v_flex
      mt={WELCOME_PAGE__SHORTCUT_LIST_MARGIN_TOP_PX}
      gap={WELCOME_PAGE__SHORTCUT_LIST_GAP_PX}
      items_center
    >
      {shortcutRow(CREATE_WORKSPACE, ACTION.newSpace, t)}
      {shortcutRow("Move up workspace", ACTION.previousSpace, t)}
      {shortcutRow("Move down workspace", ACTION.nextSpace, t)}
    </v_flex>
  );
}

function column(t: WelcomePageTheme, hasProjects: boolean) {
  return (
    <v_flex items_center gap={WELCOME_PAGE__COLUMN_GAP_PX} py={WELCOME_PAGE__COLUMN_PADDING_Y_PX}>
      {welcomePageLogoIcon()}
      <div text_size={WELCOME_PAGE__HEADING_TEXT_SIZE_PX} font_bold text_color={t.foreground}>
        {`Herdr ${APP_NAME}`}
      </div>
      <div text_size={WELCOME_PAGE__TEXT_BODY_PX} text_center text_color={t.muted}>
        {hasProjects
          ? "Select a project from the sidebar to begin."
          : "Add a project to get started."}
      </div>
      {actionRow(t)}
      {shortcutList(t)}
    </v_flex>
  );
}

type WelcomePageModel = { t: WelcomePageTheme; hasProjects: boolean };

export function welcomePageModel(): WelcomePageModel {
  return { t: welcomePageTheme(readTheme()), hasProjects: readUserProjects().length > 0 };
}

export function welcomePageView(
  { t, hasProjects }: WelcomePageModel,
  { columnWidthPx = WELCOME_PAGE__COLUMN_WIDTH_PX }: { columnWidthPx?: number } = {},
): NativeElement {
  return (
    <v_flex size_full min_h={0} items_center justify_center bg={t.appBackground}>
      <v_flex w={columnWidthPx} px={WELCOME_PAGE__COLUMN_PADDING_X_PX} items_center>
        {column(t, hasProjects)}
      </v_flex>
    </v_flex>
  );
}

export default class WelcomePage {
  render() {
    return welcomePageView(welcomePageModel());
  }
}
