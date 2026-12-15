import type { Color } from "gpui-kit";
import { PRODUCT_ASSET_PREFIX__FILES } from "@/settings/definitions/product-assets";
import { SPINNER__PERIOD_MS } from "@/settings/ui-settings/primitives/ui-settings";
import { fadeColor } from "@/app/runtime/theme-color";
import { fileIcon } from "@/app/components/right-sidebar/file-explorer/file-icons";
import type { FileRow } from "@/app/components/right-sidebar/file-explorer/visible-entries";

export type RowPresentationTheme = {
  accent: Color;
  dim: Color;
  muted: Color;
  blocked: Color;
};

export type RowPresentationContext = RowPresentationTheme & {
  pending: ReadonlySet<string>;
  sharedAsset: (path: string) => string;
};

export function rowBackground(
  selectedFile: boolean,
  selectedRow: boolean,
  theme: RowPresentationTheme,
): Color | undefined {
  if (selectedFile) return fadeColor(theme.accent, 0.7);
  if (selectedRow) return fadeColor(theme.accent, 0.55);
  return undefined;
}

export function gitStatusColor(statusCode: string, theme: RowPresentationTheme): Color {
  switch (statusCode) {
    case "A":
      return "#81b88b";
    case "D":
      return "#c74e39";
    case "M":
      return "#e2c08d";
    case "R":
    case "U":
    case "C":
      return "#73c991";
    case "!":
      return "#808080";
    default:
      return theme.dim;
  }
}

export function rowIcon(
  { path, name, dir, link, open }: FileRow,
  failed: string | null | undefined,
  context: RowPresentationContext,
): { path: string; color: Color; spin?: number } {
  const treeIcon = (file: string, color: Color, spin?: number) => ({
    path: context.sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${file}.svg`),
    color,
    spin,
  });
  if (!dir) return link ? treeIcon("link", context.muted) : treeIcon(fileIcon(name), context.muted);
  if (context.pending.has(path))
    return treeIcon("loader-circle", context.muted, SPINNER__PERIOD_MS);
  if (failed) return treeIcon("circle-alert", context.blocked);
  return treeIcon(open ? "folder-open" : "folder", context.muted);
}
