import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_SOURCE__FILES__CHEVRON_DOWN_SVG,
  PRODUCT_ASSET_SOURCE__FILES__CHEVRON_RIGHT_SVG,
  PRODUCT_ASSET_SOURCE__FILES__ELLIPSIS_SVG,
  PRODUCT_ASSET_SOURCE__FILES__EYE_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FILES_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FILE_JSON_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FILE_TEXT_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FOLDER_PLUS_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FOLDER_SVG,
  PRODUCT_ASSET_SOURCE__FILES__PENCIL_SVG,
  PRODUCT_ASSET_SOURCE__FILES__PLUS_SVG,
  PRODUCT_ASSET_SOURCE__FILES__SQUARE_PEN_SVG,
  PRODUCT_ASSET_SOURCE__FILES__X_SVG,
  PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
  PRODUCT_ASSET__ELLIPSIS_FILES_SVG,
  PRODUCT_ASSET__EYE_CHANGES_SVG,
  PRODUCT_ASSET__FILES_FILES_SVG,
  PRODUCT_ASSET__FILE_BRACES_SVG,
  PRODUCT_ASSET__FILE_TEXT_FILES_SVG,
  PRODUCT_ASSET__FOLDER_FILES_SVG,
  PRODUCT_ASSET__FOLDER_PLUS_FILES_SVG,
  PRODUCT_ASSET__PENCIL_FILES_SVG,
  PRODUCT_ASSET__PLUS_CHANGES_SVG,
  PRODUCT_ASSET__SQUARE_PEN_FILES_SVG,
  PRODUCT_ASSET__X_FILES_SVG,
} from "@/settings/definitions/product-assets";
import type { Context as UiContext, MouseMoveEvent } from "gpui-kit";
import { window } from "herdr";
import { fileOpenInState } from "@/app/stores/files/file-explorer-state";
import { sharedAsset as sharedAssetPath } from "@/app/runtime/assets";

export type FileLocation = { cwd: string | null; on: string | null; space: string | undefined };
export type FileRequestTarget = {
  location: FileLocation & { cwd: string; space: string };
  path: string;
  dir: boolean;
};
export type FileExplorerOwner = {
  root: string;
  rowEdge: { left: number; right: number; y: number } | null;
  act(name: string, cx: UiContext): unknown;
  openIn(): void;
  closeOpenIn(): void;
  closeOpenInPopup(menu: string | undefined): void;
};
export type FileContextMenuItem = {
  identity: string;
  label: string;
  icon: string;
  name: string;
  shortcut?: string;
  destructive?: boolean;
  chevron?: boolean;
  onActivate?: () => void;
  track?: (event: MouseMoveEvent) => void;
};
export type FilePopupProps = { target?: FileRequestTarget; menu?: string; root?: string };

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object";

export const plat = (): string | null =>
  typeof window === "function" ? (window()?.platform ?? null) : null;

export const byPlatform = <T>(table: Record<string, T>, defaultValue: T): T => {
  const platform = String(plat());
  return Object.hasOwn(table, platform) ? table[platform] : defaultValue;
};

export function isFileRequestTarget(value: unknown): value is FileRequestTarget {
  if (!isRecord(value) || !isRecord(value.location)) return false;
  const targetLocation = value.location;
  return (
    typeof targetLocation.cwd === "string" &&
    typeof targetLocation.space === "string" &&
    (targetLocation.on === undefined ||
      targetLocation.on === null ||
      typeof targetLocation.on === "string") &&
    typeof value.path === "string" &&
    typeof value.dir === "boolean"
  );
}

export function filePopupProps(value: unknown): FilePopupProps {
  if (!isRecord(value)) return {};
  return {
    target: isFileRequestTarget(value.target) ? value.target : undefined,
    menu: typeof value.menu === "string" ? value.menu : undefined,
    root: typeof value.root === "string" ? value.root : undefined,
  };
}

const SHARED_ASSET_PATHS: Record<string, string> = Object.freeze({
  [PRODUCT_ASSET_SOURCE__FILES__CHEVRON_DOWN_SVG]: PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__CHEVRON_RIGHT_SVG]: PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__ELLIPSIS_SVG]: PRODUCT_ASSET__ELLIPSIS_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__EYE_SVG]: PRODUCT_ASSET__EYE_CHANGES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FILE_JSON_SVG]: PRODUCT_ASSET__FILE_BRACES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FILE_TEXT_SVG]: PRODUCT_ASSET__FILE_TEXT_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FILES_SVG]: PRODUCT_ASSET__FILES_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FOLDER_PLUS_SVG]: PRODUCT_ASSET__FOLDER_PLUS_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FOLDER_SVG]: PRODUCT_ASSET__FOLDER_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__PENCIL_SVG]: PRODUCT_ASSET__PENCIL_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__PLUS_SVG]: PRODUCT_ASSET__PLUS_CHANGES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__SQUARE_PEN_SVG]: PRODUCT_ASSET__SQUARE_PEN_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__X_SVG]: PRODUCT_ASSET__X_FILES_SVG,
});
export function sharedAsset(path: string): string {
  return sharedAssetPath(PRODUCT_ASSET_PREFIX__ASSETS, SHARED_ASSET_PATHS, path);
}

export function menuItemMouseMove(
  owner: FileExplorerOwner,
  track: FileContextMenuItem["track"],
): (e: MouseMoveEvent) => void {
  return (e) => {
    if (track) {
      track(e);
      if (!fileOpenInState.get()) owner.openIn();
    } else owner.closeOpenIn();
  };
}

export function trackRowEdge(owner: FileExplorerOwner): (e: MouseMoveEvent) => void {
  return (e) => {
    if (e.local_position && e.bounds) {
      const left = e.position.x - e.local_position.x;
      owner.rowEdge = {
        left,
        right: left + e.bounds.width,
        y: e.position.y - e.local_position.y,
      };
    }
  };
}
