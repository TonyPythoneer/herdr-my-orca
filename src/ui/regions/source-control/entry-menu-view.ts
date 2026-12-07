import { PRODUCT_ASSET_PREFIX__CHANGES } from "@/config/definitions/product-assets";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { MOD__FILES_ID } from "@/config/definitions/mod-ids";
import {
  SOURCE_CONTROL__DISABLED_OPACITY,
  SOURCE_CONTROL__ENTRY_MENU_ITEM_HEIGHT_PX,
  SOURCE_CONTROL__ENTRY_MENU_TEXT_SIZE_PX,
  SOURCE_CONTROL__ICON_SIZE_PX,
} from "@/config/ui-settings/source-control-layout";
import { closeOverlay } from "herdr";
import { run } from "@/apis/native/herdr/core-routing";
import {
  SOURCE_CONTROL__CONTEXT_MENU_ITEM_ID_PREFIX,
  SOURCE_CONTROL__ENTRY_MENU_ID,
} from "@/config/definitions/ui-ids/source-control-ids";
import { div, svg, type Context, type NativeElement } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  conflictResolutions,
  type Entry,
  type Resolution,
  isKeepDeletion,
} from "@/models/source-control/change-status";
import type { Palette } from "@/ui/regions/source-control/palette";
import { copyText, reveal } from "@/apis/system/clipboard";
import { type OperationTarget } from "@/models/source-control/operation-target";
import { themeColor } from "@/ui/runtime/theme-color";

import { hostProps, location } from "@/ui/regions/source-control/workspace-location";
import { getMainChangesView } from "@/ui/regions/source-control/main-changes-view";
import {
  absolutePath,
  platformRevealLabel,
  relPath,
  RESOLUTION,
  sharedAsset,
} from "@/ui/regions/source-control/change-presentation";
import type { ChangesHost } from "@/ui/regions/source-control/changes-host";

type EntryItem = {
  id: string | number;
  label: string;
  icon: string;
  onActivate: (clickCx: Context) => void;
  enabled?: boolean;
};

function overlayCloser(overlay: string | undefined): () => void {
  return () => {
    if (overlay) closeOverlay(overlay);
  };
}

function entryPathCaption(t: Palette, path: string): NativeElement {
  return div().px(8).py(4).text_size(11).text_color(themeColor(t.dim)).child(path);
}

function viewEntryDiff(target: OperationTarget, entry: Entry): void {
  const main = getMainChangesView();
  if (main?.matchesTarget(target)) main.openDiff(entry, target.root, target.on);
}

function openEntryInExplorer(target: OperationTarget, entry: Entry, abs: string): void {
  if (!getMainChangesView()?.matchesTarget(target)) return;
  const cwd = location().cwd;
  const file = cwd ? relPath(cwd, abs) : entry.path;
  run(HERDR__COMMAND_ID.tabNew, { mod: MOD__FILES_ID, props: { file } });
}

function menuSeparator(t: Palette): NativeElement {
  return div().h(1).my(3).mx(4).bg(themeColor(t.border));
}

function entryMenuItem(t: Palette, close: () => void, item: EntryItem): NativeElement {
  const enabled = item.enabled ?? true;
  return h_flex()
    .id(`${SOURCE_CONTROL__CONTEXT_MENU_ITEM_ID_PREFIX}${item.id}`)
    .h(SOURCE_CONTROL__ENTRY_MENU_ITEM_HEIGHT_PX)
    .flex_none()
    .px(8)
    .gap(8)
    .items_center()
    .rounded(6)
    .when(enabled, (s) =>
      s
        .cursor_pointer()
        .hover((x) => x.bg(themeColor(t.hover)))
        .on_click((_e, clickCx) => {
          item.onActivate(clickCx);
          close();
        }),
    )
    .when(!enabled, (s) => s.opacity(SOURCE_CONTROL__DISABLED_OPACITY))
    .child(
      svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__CHANGES}${item.icon}.svg`))
        .size(SOURCE_CONTROL__ICON_SIZE_PX)
        .flex_none()
        .text_color(themeColor(t.muted)),
    )
    .child(div().child(item.label));
}

export function entryMenuView(host: ChangesHost, t: Palette, cx: Context): NativeElement {
  const { entry, target } = hostProps() ?? {};
  if (!entry || !target) return div();
  const abs = absolutePath(target.root, entry.path);
  const close = overlayCloser(hostProps()?.overlay);
  const item = (spec: EntryItem) => entryMenuItem(t, close, spec);
  const revealLabel = platformRevealLabel();
  const resolutions = entry.section === "conflicts" ? conflictResolutions(entry.xy) : [];

  return v_flex()
    .id(SOURCE_CONTROL__ENTRY_MENU_ID)
    .w_full()
    .min_h(0)
    .p(5)
    .bg(themeColor(t.popover))
    .text_size(SOURCE_CONTROL__ENTRY_MENU_TEXT_SIZE_PX)
    .text_color(themeColor(t.foreground))
    .child(entryPathCaption(t, entry.path))
    .child(
      item({ id: 0, label: "View", icon: "eye", onActivate: () => viewEntryDiff(target, entry) }),
    )
    .when(resolutions.length > 0, (el) =>
      el.child(menuSeparator(t)).children(resolutionItems(host, item, entry, target, resolutions)),
    )
    .child(menuSeparator(t))
    .child(
      item({
        id: 1,
        label: "Copy Path",
        icon: "copy",
        onActivate: (clickCx) => void copyText(abs, clickCx),
      }),
    )
    .child(
      item({
        id: 2,
        label: "Copy Relative Path",
        icon: "copy",
        onActivate: (clickCx) => void copyText(entry.path, clickCx),
      }),
    )
    .child(menuSeparator(t))
    .child(
      item({
        id: 3,
        label: revealLabel,
        icon: "external-link",
        onActivate: () => void reveal(abs, false),
        enabled: entry.status !== "D",
      }),
    )
    .child(menuSeparator(t))
    .child(
      item({
        id: 4,
        label: "Open in File Explorer",
        icon: "folder-open",
        onActivate: () => openEntryInExplorer(target, entry, abs),
      }),
    );
}

export function resolutionItems(
  host: ChangesHost,
  item: (spec: EntryItem) => NativeElement,
  entry: Entry,
  target: OperationTarget,
  resolutions: Resolution[],
): NativeElement[] {
  return resolutions.map((r) => {
    const [icon, title] = RESOLUTION[r];
    return item({
      id: `resolution-${r}`,
      label: title,
      icon: icon.replace(/\.svg$/, ""),
      onActivate: (clickCx) => {
        const main = getMainChangesView();
        if (main?.matchesTarget(target)) main.resolveConflict(entry, r, clickCx, target);
      },
      enabled: !isKeepDeletion(r),
    });
  });
}
