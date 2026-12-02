import { PRODUCT_ASSET_PREFIX__ASSETS } from "../../../config/definitions/product-assets.js";
import type { Color } from "gpui-kit";
import { window as herdrWindow } from "herdr";
import { ORCA_CHANGES__SHARED_ASSET_PATHS } from "../../../config/definitions/changes-assets.js";
import {
  SOURCE_CONTROL__ADDED_COLOR,
  SOURCE_CONTROL__CONFLICT_COLOR,
  SOURCE_CONTROL__DELETED_COLOR,
  SOURCE_CONTROL__MODIFIED_COLOR,
  SOURCE_CONTROL__RENAMED_COLOR,
} from "../../../config/ui-settings/source-control-status-colors.js";
import { themeColor } from "../../extensions/theme-color.js";
import type { Resolution } from "../../../services/source-control/change-status.js";
import { windowValue } from "./dialog-shell.js";
import type { Palette } from "./palette.js";

export function relPath(from: string, to: string): string {
  const a = from.replace(/\/+$/, "").split("/"),
    b = to.split("/");
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return [...Array(a.length - i).fill(".."), ...b.slice(i)].join("/");
}
export function changeStatusColor(statusCode: string, t: Palette): Color {
  switch (statusCode) {
    case "A":
      return SOURCE_CONTROL__ADDED_COLOR;
    case "D":
      return SOURCE_CONTROL__DELETED_COLOR;
    case "M":
      return SOURCE_CONTROL__MODIFIED_COLOR;
    case "R":
    case "U":
    case "C":
      return SOURCE_CONTROL__RENAMED_COLOR;
    case "!":
      return SOURCE_CONTROL__CONFLICT_COLOR;
    default:
      return themeColor(t.dim);
  }
}
export const RESOLUTION: Record<Resolution, [string, string]> = {
  mark_resolved: ["check.svg", "Mark as resolved"],
  keep_file: ["file-check.svg", "Keep file"],
  keep_deletion: ["file-x.svg", "Keep deletion"],
};
export const absolutePath = (root: string | null | undefined, path: string): string =>
  root ? `${root.replace(/\/+$/, "")}/${path}` : path;
export function platformRevealLabel(): string {
  const platform = typeof windowValue() === "function" ? herdrWindow()?.platform : null;
  if (platform === "macos") return "Reveal in Finder";
  return platform === "windows" ? "Reveal in File Explorer" : "Open Containing Folder";
}

export function sharedAsset(path: string): string {
  return (
    ORCA_CHANGES__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
