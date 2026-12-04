import { PRODUCT_ASSET_PREFIX__CHANGES } from "../../../config/definitions/product-assets.js";
import { MOD__CHANGES_ID } from "../../../config/definitions/mod-ids.js";
import { KEYBOARD__ENTER_KEY } from "../../../config/system-settings/keyboard.js";
import {
  SOURCE_CONTROL__ACTION_BUTTON_SIZE_PX,
  SOURCE_CONTROL__DISABLED_OPACITY,
  SOURCE_CONTROL__EMPTY_STATE_PADDING_X_PX,
  SOURCE_CONTROL__EMPTY_STATE_PADDING_Y_PX,
  SOURCE_CONTROL__ICON_SIZE_PX,
  SOURCE_CONTROL__NOTICE_PADDING_X_PX,
  SOURCE_CONTROL__PATH_LABEL_MAX_WIDTH_PX,
  SOURCE_CONTROL__ROW_HEIGHT_PX,
  SOURCE_CONTROL__ROW_PADDING_RIGHT_PX,
  SOURCE_CONTROL__ENTRY_MENU_WIDTH_PX,
} from "../../../config/ui-settings/source-control-layout.js";
import {
  CHANGES__FILE_ASSET_PATH,
  CHANGES__TRIANGLE_ALERT_ASSET_PATH,
} from "../../../config/definitions/changes-assets.js";
import { openOverlay } from "../../../services/host-roles/core-routing.js";
import {
  SOURCE_CONTROL__FILE_LIST_ITEM_ID_PREFIX,
  SOURCE_CONTROL__DISCARD_ALL_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__DISCARD_FILE_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__RESOLVE_CONFLICT_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__SECTION_ID_PREFIX,
  SOURCE_CONTROL__STAGE_ALL_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__STAGE_FILE_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__UNSTAGE_ALL_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__UNSTAGE_FILE_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ID,
  SOURCE_CONTROL__VIEW_ALL_BUTTON_ID_PREFIX,
  SOURCE_CONTROL__STAGE_ALL_BANNER_BUTTON_ID,
  SOURCE_CONTROL__RETRY_BANNER_BUTTON_ID,
} from "../../../config/definitions/ui-ids/source-control-ids.js";
import { div, svg, type ClickEvent, type Context, type NativeElement } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  conflictResolutions,
  isKeepDeletion,
  type Entry,
  type Section,
} from "../../../services/source-control/change-status.js";
import { SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT } from "../../../config/system-settings/source-control.js";
import type { Palette } from "./palette.js";
import { themeColor } from "../../extensions/theme-color.js";

import { location } from "./workspace-location.js";
import { stageAllCommands } from "../../../services/source-control/git-operations.js";
import { changeStatusColor, RESOLUTION, sharedAsset } from "./change-presentation.js";
import {
  SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_DARK_COLOR,
  SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_LIGHT_COLOR,
  SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BACKGROUND_COLOR,
  SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BORDER_COLOR,
} from "../../../config/ui-settings/source-control-status-colors.js";
import type { ChangesHost } from "./changes-host.js";

function pathLabel(name: string, parts: string[], t: Palette): NativeElement {
  return h_flex()
    .flex_1()
    .min_w(0)
    .items_center()
    .child(
      div()
        .flex_none()
        .max_w(SOURCE_CONTROL__PATH_LABEL_MAX_WIDTH_PX)
        .truncate()
        .text_color(themeColor(t.foreground))
        .child(name),
    )
    .when(parts.length > 0, (e) =>
      e.child(
        div()
          .ml(6)
          .flex_1()
          .min_w(0)
          .truncate()
          .text_size(11)
          .text_color(themeColor(t.muted))
          .child(parts.join("/")),
      ),
    );
}

function changeCounts(f: Entry, t: Palette): NativeElement {
  return h_flex()
    .flex_none()
    .gap(3)
    .when(f.add > 0, (x) =>
      x.child(
        div()
          .text_size(10)
          .text_color(themeColor(changeStatusColor("A", t)))
          .child(`+${f.add}`),
      ),
    )
    .when(f.del > 0, (x) =>
      x.child(
        div()
          .text_size(10)
          .text_color(themeColor(changeStatusColor("D", t)))
          .child(`-${f.del}`),
      ),
    );
}

function unresolvedBadge(t: Palette): NativeElement {
  return div()
    .rounded(999)
    .px(8)
    .py(1)
    .text_size(10)
    .font_weight(600)
    .bg(themeColor(`${changeStatusColor("D", t)}1f`))
    .text_color(themeColor(changeStatusColor("D", t)))
    .child("Unresolved");
}

function statusLetter(f: Entry, t: Palette): NativeElement {
  return div()
    .w(16)
    .flex_none()
    .text_center()
    .text_size(10)
    .font_bold()
    .text_color(themeColor(changeStatusColor(f.status, t)))
    .child(f.status);
}

function changeItemActionToolbar(t: Palette, buttons: NativeElement[]): NativeElement {
  return h_flex()
    .absolute()
    .right(0)
    .top(0)
    .bottom(0)
    .flex_none()
    .items_center()
    .gap(6)
    .bg(themeColor(t.hover))
    .pr(SOURCE_CONTROL__ROW_PADDING_RIGHT_PX)
    .pl(8)
    .children(buttons);
}

function bannerButton(
  id: string,
  t: Palette,
  label: string,
  handleClick: (_e: ClickEvent, eventCx: Context) => void,
  enabled: boolean,
): NativeElement {
  return div()
    .id(id)
    .h(SOURCE_CONTROL__ROW_HEIGHT_PX)
    .px(8)
    .flex()
    .items_center()
    .rounded(6)
    .border_1()
    .border_color(themeColor(t.border))
    .text_size(11)
    .text_color(themeColor(enabled ? t.foreground : t.dim))
    .when(enabled, (s) =>
      s
        .cursor_pointer()
        .hover((x) => x.bg(themeColor(t.hover)))
        .on_click(handleClick),
    )
    .child(label);
}

export function actionButton(
  id: string,
  icon: string,
  t: Palette,
  onActivate: () => void,
  { title, enabled = true }: { title?: string; enabled?: boolean } = {},
): NativeElement {
  const label = title ?? icon.replace(/\.svg$/, "");
  return div()
    .id(id)
    .w(SOURCE_CONTROL__ACTION_BUTTON_SIZE_PX)
    .h(SOURCE_CONTROL__ACTION_BUTTON_SIZE_PX)
    .flex()
    .flex_none()
    .items_center()
    .justify_center()
    .rounded(4)
    .role("button")
    .accessibility_label(label)
    .tooltip(label)
    .disabled(!enabled)
    .when(enabled, (s) =>
      s
        .cursor_pointer()
        .hover((x) => x.bg(themeColor(t.chrome)))
        .on_click((_e, eventCx) => {
          eventCx.stop_propagation();
          onActivate();
        }),
    )
    .when(!enabled, (s) => s.opacity(SOURCE_CONTROL__DISABLED_OPACITY))
    .child(
      svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__CHANGES}${icon}`))
        .size(SOURCE_CONTROL__ICON_SIZE_PX)
        .text_color(themeColor(t.muted)),
    );
}

export function rowButtons(
  host: ChangesHost,
  f: Entry,
  name: string,
  t: Palette,
  cx: Context,
): NativeElement[] {
  const buttons: NativeElement[] = [];
  if (f.section === "changes") {
    buttons.push(
      actionButton(
        `${SOURCE_CONTROL__DISCARD_FILE_BUTTON_ID_PREFIX}${f.path}`,
        f.fresh ? "trash.svg" : "undo.svg",
        t,
        () => host.confirmDiscard(f, name, cx),
        { title: f.fresh ? "Delete untracked file" : "Discard changes", enabled: !host.busy },
      ),
    );
    buttons.push(
      actionButton(
        `${SOURCE_CONTROL__STAGE_FILE_BUTTON_ID_PREFIX}${f.path}`,
        "plus.svg",
        t,
        () => host.stagePaths([f.path], cx),
        { title: "Stage", enabled: !host.busy },
      ),
    );
  } else if (f.section === "staged") {
    buttons.push(
      actionButton(
        `${SOURCE_CONTROL__UNSTAGE_FILE_BUTTON_ID_PREFIX}${f.path}`,
        "minus.svg",
        t,
        () => host.unstagePaths([f.path], cx),
        { title: "Unstage", enabled: !host.busy },
      ),
    );
  } else if (f.section === "conflicts") {
    for (const r of conflictResolutions(f.xy)) {
      const [icon, title] = RESOLUTION[r];
      buttons.push(
        actionButton(
          `${SOURCE_CONTROL__RESOLVE_CONFLICT_BUTTON_ID_PREFIX}${r}-${f.path}`,
          icon,
          t,
          () => host.resolveConflict(f, r, cx),
          { title, enabled: !host.busy && !isKeepDeletion(r) },
        ),
      );
    }
  }
  return buttons;
}

export function fileRow(host: ChangesHost, f: Entry, t: Palette, cx: Context): NativeElement {
  const id = `${SOURCE_CONTROL__FILE_LIST_ITEM_ID_PREFIX}${f.section}-${f.path}`,
    parts = f.path.split("/"),
    name = parts.pop() as string;
  const isHovered = host.hoveredFilePath === id,
    buttons = rowButtons(host, f, name, t, cx);
  const selected = host.openTarget?.path === f.path && host.openTarget?.section === f.section;
  return h_flex()
    .id(id)
    .w_full()
    .h(SOURCE_CONTROL__ROW_HEIGHT_PX)
    .flex_none()
    .pl(20)
    .pr(SOURCE_CONTROL__ROW_PADDING_RIGHT_PX)
    .gap(4)
    .items_center()
    .relative()
    .hover((s) => s.bg(themeColor(`${t.hover}66`)))
    .when(selected, (e) => e.bg(themeColor(t.selected)))
    .on_hover((on, eventCx) => {
      if (on !== isHovered) {
        host.hoveredFilePath = on ? id : null;
        eventCx.notify();
      }
    })
    .on_click(() => host.openDiff(f))
    .on_mouse_down("right", (_e, eventCx) => {
      eventCx.stop_propagation();
      openOverlay({
        mod: MOD__CHANGES_ID,
        kind: "popup",
        width: SOURCE_CONTROL__ENTRY_MENU_WIDTH_PX,
        props: { tab: "entry-menu", entry: f, target: host.operationTarget() },
      });
    })
    .child(
      svg(CHANGES__FILE_ASSET_PATH)
        .size(SOURCE_CONTROL__ICON_SIZE_PX)
        .flex_none()
        .text_color(themeColor(changeStatusColor(f.status, t))),
    )
    .child(pathLabel(name, parts, t))
    .when(f.add > 0 || f.del > 0, (e) => e.child(changeCounts(f, t)))
    .when(f.section === "conflicts", (e) => e.child(unresolvedBadge(t)))
    .when(f.section !== "conflicts", (e) => e.child(statusLetter(f, t)))
    .when(isHovered && buttons.length > 0, (e) => e.child(changeItemActionToolbar(t, buttons)));
}

export function sourceControlChangeGroup(
  host: ChangesHost,
  sectionKey: Section,
  label: string,
  t: Palette,
  cx: Context,
): NativeElement | null {
  const items = host.files.filter((f) => f.section === sectionKey);
  if (!items.length) return null;
  const collapsed = Boolean(host.collapsed[sectionKey]);
  const bulk = sectionBulkButtons(host, sectionKey, items, t, cx);
  const viewAll = () => {
    if (host.context !== JSON.stringify(location())) {
      host.note = "Workspace or host changed; action cancelled.";
      return;
    }
    host.openDiff(
      {
        sectionAll: true,
        section: sectionKey,
        paths: items.map((item) => item.path),
        limited: host.limited,
      },
      host.root,
      host.on,
    );
  };
  return div()
    .child(
      div()
        .pl(4)
        .pr(SOURCE_CONTROL__ROW_PADDING_RIGHT_PX)
        .pt(12)
        .pb(4)
        .child(
          h_flex()
            .rounded(6)
            .pr(4)
            .gap(4)
            .items_center()
            .child(sectionToggle(host, t, { sectionKey, label, collapsed, count: items.length }))
            .child(
              h_flex()
                .flex_none()
                .items_center()
                .gap(6)
                .children(bulk)
                .when(sectionKey !== "conflicts", (e) =>
                  e.child(viewAllButton(host, sectionKey, label, t, viewAll)),
                ),
            ),
        ),
    )
    .when(!collapsed, (e) => e.child(v_flex().children(items.map((f) => fileRow(host, f, t, cx)))));
}

export function sectionBulkButtons(
  host: ChangesHost,
  sectionKey: Section,
  items: Entry[],
  t: Palette,
  cx: Context,
): NativeElement[] {
  const bulk: NativeElement[] = [];
  if (sectionKey !== "conflicts")
    bulk.push(
      actionButton(
        `${SOURCE_CONTROL__DISCARD_ALL_BUTTON_ID_PREFIX}${sectionKey}`,
        "undo.svg",
        t,
        () =>
          host.confirmDiscardAll(
            sectionKey,
            items.map((f) => f.path),
            cx,
          ),
        { title: "Discard all", enabled: !host.busy },
      ),
    );
  if (sectionKey === "changes")
    bulk.push(
      actionButton(
        `${SOURCE_CONTROL__STAGE_ALL_BUTTON_ID_PREFIX}${sectionKey}`,
        "plus.svg",
        t,
        () =>
          host.stagePaths(
            items.map((f) => f.path),
            cx,
          ),
        { title: "Stage all", enabled: !host.busy },
      ),
    );
  if (sectionKey === "staged")
    bulk.push(
      actionButton(
        `${SOURCE_CONTROL__UNSTAGE_ALL_BUTTON_ID_PREFIX}${sectionKey}`,
        "minus.svg",
        t,
        () =>
          host.unstagePaths(
            items.map((f) => f.path),
            cx,
          ),
        { title: "Unstage all", enabled: !host.busy },
      ),
    );
  return bulk;
}

type SectionToggleSpec = {
  sectionKey: Section;
  label: string;
  collapsed: boolean;
  count: number;
};

export function sectionToggle(
  host: ChangesHost,
  t: Palette,
  { sectionKey, label, collapsed, count }: SectionToggleSpec,
): NativeElement {
  return div()
    .id(`${SOURCE_CONTROL__SECTION_ID_PREFIX}${sectionKey}`)
    .flex_1()
    .min_w(0)
    .flex()
    .items_center()
    .gap(4)
    .cursor_pointer()
    .on_click((_e, eventCx) => {
      host.collapsed[sectionKey] = !collapsed;
      eventCx.notify();
    })
    .child(
      svg(
        sharedAsset(
          `${PRODUCT_ASSET_PREFIX__CHANGES}${collapsed ? "chevron-right.svg" : "chevron-down.svg"}`,
        ),
      )
        .size(SOURCE_CONTROL__ICON_SIZE_PX)
        .flex_none()
        .text_color(themeColor(t.muted)),
    )
    .child(
      div()
        .truncate()
        .text_size(12)
        .font_weight(600)
        .text_color(themeColor(t.muted))
        .child(label.toUpperCase()),
    )
    .child(div().flex_none().text_size(11).text_color(themeColor(t.muted)).child(String(count)));
}

export function viewAllButton(
  host: ChangesHost,
  sectionKey: Section,
  label: string,
  t: Palette,
  viewAll: () => void,
): NativeElement {
  return div()
    .id(`${SOURCE_CONTROL__VIEW_ALL_BUTTON_ID_PREFIX}${sectionKey}`)
    .h(SOURCE_CONTROL__ROW_HEIGHT_PX)
    .px(6)
    .flex()
    .items_center()
    .rounded(4)
    .text_size(11)
    .text_color(themeColor(t.muted))
    .cursor_pointer()
    .role("button")
    .accessibility_label(`View all ${label}`)
    .track_focus(host.sectionViewFocus[sectionKey])
    .tab_index(0)
    .when(host.sectionViewFocus[sectionKey].is_focused(), (el) =>
      el.border_1().border_color(themeColor(t.accent)),
    )
    .hover((el) => el.bg(themeColor(t.hover)))
    .on_click((_e, eventCx) => {
      eventCx.stop_propagation();
      viewAll();
      eventCx.notify();
    })
    .on_key_down((event, eventCx) => {
      if (
        host.sectionViewFocus[sectionKey].is_focused() &&
        !event.modifiers?.platform &&
        !event.modifiers?.control &&
        !event.modifiers?.alt &&
        !event.modifiers?.shift &&
        (event.key === KEYBOARD__ENTER_KEY || event.key === "space")
      ) {
        eventCx.stop_propagation();
        viewAll();
        eventCx.notify();
      }
    })
    .child("View all");
}

export function sectionNodes(host: ChangesHost, t: Palette, cx: Context): NativeElement[] {
  const sections: [Section, string][] = [
    ["conflicts", "Conflicts"],
    ["changes", "Changes"],
    ["staged", "Staged Changes"],
  ];
  return sections
    .map(([sectionKey, label]) => sourceControlChangeGroup(host, sectionKey, label, t, cx))
    .filter((el): el is NativeElement => Boolean(el));
}

export function tooManyBanner(host: ChangesHost, t: Palette, cx: Context): NativeElement {
  const accent = t.is_dark
    ? SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_DARK_COLOR
    : SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_LIGHT_COLOR;
  return v_flex()
    .id(SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ID)
    .mx(12)
    .mb(8)
    .gap(6)
    .rounded(6)
    .border_1()
    .border_color(SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BORDER_COLOR)
    .bg(SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BACKGROUND_COLOR)
    .px(SOURCE_CONTROL__NOTICE_PADDING_X_PX)
    .py(8)
    .child(
      h_flex()
        .items_start()
        .gap(8)
        .child(svg(CHANGES__TRIANGLE_ALERT_ASSET_PATH).size(16).flex_none().text_color(accent))
        .child(
          div()
            .flex_1()
            .min_w(0)
            .text_size(12)
            .text_color(themeColor(t.foreground))
            .child(
              `Too many changes detected. Only the first ${SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT.toLocaleString()} changes are shown.`,
            ),
        ),
    )
    .child(
      h_flex()
        .justify_end()
        .gap(8)
        .child(
          bannerButton(
            SOURCE_CONTROL__STAGE_ALL_BANNER_BUTTON_ID,
            t,
            "Stage All",
            (_e, eventCx) => host.apply(stageAllCommands(), eventCx),
            !host.busy,
          ),
        )
        .child(
          bannerButton(
            SOURCE_CONTROL__RETRY_BANNER_BUTTON_ID,
            t,
            "Retry",
            (_e, eventCx) => host.refresh(eventCx),
            !host.loading && !host.busy,
          ),
        ),
    );
}

export function emptyState(host: ChangesHost, t: Palette): NativeElement {
  if (host.error)
    return div()
      .px(SOURCE_CONTROL__EMPTY_STATE_PADDING_X_PX)
      .py(24)
      .text_size(12)
      .text_color(themeColor(t.muted))
      .child(host.error);
  if (host.loading)
    return div()
      .px(SOURCE_CONTROL__EMPTY_STATE_PADDING_X_PX)
      .py(SOURCE_CONTROL__EMPTY_STATE_PADDING_Y_PX)
      .text_size(12)
      .text_color(themeColor(t.muted))
      .child("Loading changes…");
  if (!host.root)
    return div()
      .px(SOURCE_CONTROL__EMPTY_STATE_PADDING_X_PX)
      .py(SOURCE_CONTROL__EMPTY_STATE_PADDING_Y_PX)
      .text_size(12)
      .text_color(themeColor(t.muted))
      .child("Select a workspace to view changes");
  return div()
    .px(SOURCE_CONTROL__EMPTY_STATE_PADDING_X_PX)
    .py(SOURCE_CONTROL__EMPTY_STATE_PADDING_Y_PX)
    .child(
      div()
        .text_size(14)
        .font_weight(500)
        .text_color(themeColor(t.foreground))
        .child("No changes on this branch"),
    )
    .child(
      div()
        .mt(4)
        .text_size(12)
        .text_color(themeColor(t.muted))
        .child("This workspace is clean and this branch has no changes ahead of base"),
    );
}
