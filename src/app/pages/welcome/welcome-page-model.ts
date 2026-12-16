import type { Color } from "gpui-kit";
import { WELCOME_PAGE__SHARED_ASSET_PATHS } from "@/settings/definitions/welcome-page-assets";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__WELCOME_PAGE,
} from "@/settings/definitions/product-assets";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { sharedAsset as sharedAssetPath } from "@/app/runtime/assets";

export const WELCOME_PAGE_ASSET_DIR = PRODUCT_ASSET_PREFIX__WELCOME_PAGE;
export const SHARED_ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;

export const ACTION = {
  newSpace: HERDR__COMMAND_ID.spaceNew,
  previousSpace: "space.prev",
  nextSpace: "space.next",
} as const;
export const CREATE_WORKSPACE = "Create workspace";
export const KEY_SEPARATOR = "+";

export const BRAND_FOREGROUND: Color = "#f0f0f0";
export const BRAND_BACKGROUND: Color = "#12181e";
export const BRAND_BORDER: Color = "#f0f0f033";
export const KEYCAP_BACKGROUND: Color = "#f0f0f00f";
export const BUTTON_BACKGROUND: Color = "#f0f0f012";
export const BUTTON_HOVER_BACKGROUND: Color = "#f0f0f01f";

export function sharedAsset(path: string): string {
  return sharedAssetPath(SHARED_ASSET_DIR, WELCOME_PAGE__SHARED_ASSET_PATHS, path);
}

export type WelcomeShortcut = { label: string; keys: string[] };

export type WelcomePageModel = { hasProjects: boolean; shortcuts: WelcomeShortcut[] };

export type WelcomeComboPart = { separator: boolean; label: string };
