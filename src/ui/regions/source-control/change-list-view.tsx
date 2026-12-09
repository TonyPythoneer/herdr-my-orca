import { PRODUCT_ASSET_PREFIX__CHANGES } from "@/config/definitions/product-assets";
import { MOD__CHANGES_ID } from "@/config/definitions/mod-ids";
import { KEYBOARD__ENTER_KEY } from "@/config/system-settings/keyboard";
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
} from "@/config/ui-settings/source-control-layout";
import {
  CHANGES__FILE_ASSET_PATH,
  CHANGES__TRIANGLE_ALERT_ASSET_PATH,
} from "@/config/definitions/changes-assets";
import { openOverlay } from "@/apis/native/herdr/core-routing";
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
} from "@/config/definitions/ui-ids/source-control-ids";
import type { ClickEvent, Context, NativeElement } from "gpui-kit";
import {
  conflictResolutions,
  isKeepDeletion,
  type Entry,
  type Section,
} from "@/models/source-control/change-status";
import { SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT } from "@/config/system-settings/source-control";
import type { Palette } from "@/ui/regions/source-control/palette";
import { themeColor } from "@/ui/runtime/theme-color";

import { location } from "@/ui/regions/source-control/workspace-location";
import { stageAllCommands } from "@/apis/system/git/operations";
import {
  changeStatusColor,
  RESOLUTION,
  sharedAsset,
} from "@/ui/regions/source-control/change-presentation";
import {
  SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_DARK_COLOR,
  SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_LIGHT_COLOR,
  SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BACKGROUND_COLOR,
  SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BORDER_COLOR,
} from "@/config/ui-settings/source-control-status-colors";
import type { ChangesHost } from "@/ui/regions/source-control/changes-host";

function pathLabel(
  name: string,
  parts: string[],
  t: Palette,
  { maxWidthPx = SOURCE_CONTROL__PATH_LABEL_MAX_WIDTH_PX }: { maxWidthPx?: number } = {},
): NativeElement {
  return (
    <h_flex flex_1 min_w={0} items_center>
      <div flex_none max_w={maxWidthPx} truncate text_color={themeColor(t.foreground)}>
        {name}
      </div>
      {parts.length > 0 && (
        <div ml={6} flex_1 min_w={0} truncate text_size={11} text_color={themeColor(t.muted)}>
          {parts.join("/")}
        </div>
      )}
    </h_flex>
  );
}

function changeCounts(f: Entry, t: Palette): NativeElement {
  return (
    <h_flex flex_none gap={3}>
      {f.add > 0 && (
        <div text_size={10} text_color={themeColor(changeStatusColor("A", t))}>{`+${f.add}`}</div>
      )}
      {f.del > 0 && (
        <div text_size={10} text_color={themeColor(changeStatusColor("D", t))}>{`-${f.del}`}</div>
      )}
    </h_flex>
  );
}

function unresolvedBadge(t: Palette): NativeElement {
  return (
    <div
      rounded={999}
      px={8}
      py={1}
      text_size={10}
      font_weight={600}
      bg={themeColor(`${changeStatusColor("D", t)}1f`)}
      text_color={themeColor(changeStatusColor("D", t))}
    >
      Unresolved
    </div>
  );
}

function statusLetter(
  f: Entry,
  t: Palette,
  { widthPx = 16 }: { widthPx?: number } = {},
): NativeElement {
  return (
    <div
      w={widthPx}
      flex_none
      text_center
      text_size={10}
      font_bold
      text_color={themeColor(changeStatusColor(f.status, t))}
    >
      {f.status}
    </div>
  );
}

function changeItemActionToolbar(t: Palette, buttons: NativeElement[]): NativeElement {
  return (
    <h_flex
      absolute
      right={0}
      top={0}
      bottom={0}
      flex_none
      items_center
      gap={6}
      bg={themeColor(t.hover)}
      pr={SOURCE_CONTROL__ROW_PADDING_RIGHT_PX}
      pl={8}
    >
      {buttons}
    </h_flex>
  );
}

function bannerButton(
  id: string,
  t: Palette,
  label: string,
  {
    handleClick,
    enabled,
    buttonHeightPx = SOURCE_CONTROL__ROW_HEIGHT_PX,
  }: {
    handleClick: (_e: ClickEvent, eventCx: Context) => void;
    enabled: boolean;
    buttonHeightPx?: number;
  },
): NativeElement {
  return (
    <div
      id={id}
      h={buttonHeightPx}
      px={8}
      flex
      items_center
      rounded={6}
      border_1
      border_color={themeColor(t.border)}
      text_size={11}
      text_color={themeColor(enabled ? t.foreground : t.dim)}
      cursor_pointer={enabled}
      hover={enabled ? (x) => x.bg(themeColor(t.hover)) : undefined}
      on_click={enabled ? handleClick : undefined}
    >
      {label}
    </div>
  );
}

export function actionButton(
  id: string,
  icon: string,
  t: Palette,
  onActivate: () => void,
  {
    title,
    enabled = true,
    buttonSizePx = SOURCE_CONTROL__ACTION_BUTTON_SIZE_PX,
    iconSizePx = SOURCE_CONTROL__ICON_SIZE_PX,
  }: { title?: string; enabled?: boolean; buttonSizePx?: number; iconSizePx?: number } = {},
): NativeElement {
  const label = title ?? icon.replace(/\.svg$/, "");
  const opacity = enabled ? undefined : SOURCE_CONTROL__DISABLED_OPACITY;
  return (
    <div
      id={id}
      w={buttonSizePx}
      h={buttonSizePx}
      flex
      flex_none
      items_center
      justify_center
      rounded={4}
      role="button"
      accessibility_label={label}
      tooltip={label}
      disabled={!enabled}
      opacity={opacity}
      cursor_pointer={enabled}
      hover={enabled ? (x) => x.bg(themeColor(t.chrome)) : undefined}
      on_click={
        enabled
          ? (_e: ClickEvent, eventCx: Context) => {
              eventCx.stop_propagation();
              onActivate();
            }
          : undefined
      }
    >
      <svg
        path={sharedAsset(`${PRODUCT_ASSET_PREFIX__CHANGES}${icon}`)}
        size={iconSizePx}
        text_color={themeColor(t.muted)}
      />
    </div>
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

function fileRowIcon(
  f: Entry,
  t: Palette,
  { iconSizePx = SOURCE_CONTROL__ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <svg
      path={CHANGES__FILE_ASSET_PATH}
      size={iconSizePx}
      flex_none
      text_color={themeColor(changeStatusColor(f.status, t))}
    />
  );
}

const isSelectedEntry = (host: ChangesHost, f: Entry): boolean =>
  host.openTarget?.path === f.path && host.openTarget?.section === f.section;

export function fileRow(
  host: ChangesHost,
  f: Entry,
  t: Palette,
  cx: Context,
  { rowHeightPx = SOURCE_CONTROL__ROW_HEIGHT_PX }: { rowHeightPx?: number } = {},
): NativeElement {
  const id = `${SOURCE_CONTROL__FILE_LIST_ITEM_ID_PREFIX}${f.section}-${f.path}`,
    parts = f.path.split("/"),
    name = parts.pop() as string;
  const isHovered = host.hoveredFilePath === id,
    buttons = rowButtons(host, f, name, t, cx);
  const selected = isSelectedEntry(host, f);
  return (
    <h_flex
      id={id}
      w_full
      h={rowHeightPx}
      flex_none
      pl={20}
      pr={SOURCE_CONTROL__ROW_PADDING_RIGHT_PX}
      gap={4}
      items_center
      relative
      hover={(s) => s.bg(themeColor(`${t.hover}66`))}
      bg={selected ? themeColor(t.selected) : undefined}
      on_hover={(on, eventCx) => {
        if (on !== isHovered) {
          host.hoveredFilePath = on ? id : null;
          eventCx.notify();
        }
      }}
      on_click={() => host.openDiff(f)}
      on_mouse_down={[
        "right",
        (_e, eventCx) => {
          eventCx.stop_propagation();
          openOverlay({
            mod: MOD__CHANGES_ID,
            kind: "popup",
            width: SOURCE_CONTROL__ENTRY_MENU_WIDTH_PX,
            props: { tab: "entry-menu", entry: f, target: host.operationTarget() },
          });
        },
      ]}
    >
      {fileRowIcon(f, t)}
      {pathLabel(name, parts, t)}
      {(f.add > 0 || f.del > 0) && changeCounts(f, t)}
      {f.section === "conflicts" && unresolvedBadge(t)}
      {f.section !== "conflicts" && statusLetter(f, t)}
      {isHovered && buttons.length > 0 && changeItemActionToolbar(t, buttons)}
    </h_flex>
  );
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
  return (
    <div>
      <h_flex
        rounded={6}
        pl={4}
        pr={SOURCE_CONTROL__ROW_PADDING_RIGHT_PX + 4}
        pt={12}
        pb={4}
        gap={4}
        items_center
      >
        {sectionToggle(host, t, { sectionKey, label, collapsed, count: items.length })}
        <h_flex flex_none items_center gap={6}>
          {bulk}
          {sectionKey !== "conflicts" && viewAllButton(host, sectionKey, label, t, { viewAll })}
        </h_flex>
      </h_flex>
      {!collapsed && <v_flex>{items.map((f) => fileRow(host, f, t, cx))}</v_flex>}
    </div>
  );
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
  { iconSizePx = SOURCE_CONTROL__ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <div
      id={`${SOURCE_CONTROL__SECTION_ID_PREFIX}${sectionKey}`}
      flex_1
      min_w={0}
      flex
      items_center
      gap={4}
      cursor_pointer
      on_click={(_e, eventCx) => {
        host.collapsed[sectionKey] = !collapsed;
        eventCx.notify();
      }}
    >
      <svg
        path={sharedAsset(
          `${PRODUCT_ASSET_PREFIX__CHANGES}${collapsed ? "chevron-right.svg" : "chevron-down.svg"}`,
        )}
        size={iconSizePx}
        flex_none
        text_color={themeColor(t.muted)}
      />
      <div truncate text_size={12} font_weight={600} text_color={themeColor(t.muted)}>
        {label.toUpperCase()}
      </div>
      <div flex_none text_size={11} text_color={themeColor(t.muted)}>
        {String(count)}
      </div>
    </div>
  );
}

export function viewAllButton(
  host: ChangesHost,
  sectionKey: Section,
  label: string,
  t: Palette,
  {
    viewAll,
    rowHeightPx = SOURCE_CONTROL__ROW_HEIGHT_PX,
  }: { viewAll: () => void; rowHeightPx?: number },
): NativeElement {
  const focused = host.sectionViewFocus[sectionKey].is_focused();
  return (
    <div
      id={`${SOURCE_CONTROL__VIEW_ALL_BUTTON_ID_PREFIX}${sectionKey}`}
      h={rowHeightPx}
      px={6}
      flex
      items_center
      rounded={4}
      text_size={11}
      text_color={themeColor(t.muted)}
      cursor_pointer
      role="button"
      accessibility_label={`View all ${label}`}
      track_focus={host.sectionViewFocus[sectionKey]}
      tab_index={0}
      border_1={focused}
      border_color={focused ? themeColor(t.accent) : undefined}
      hover={(el) => el.bg(themeColor(t.hover))}
      on_click={(_e, eventCx) => {
        eventCx.stop_propagation();
        viewAll();
        eventCx.notify();
      }}
      on_key_down={(event, eventCx) => {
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
      }}
    >
      View all
    </div>
  );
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

export function tooManyBanner(
  host: ChangesHost,
  t: Palette,
  cx: Context,
  { alertIconSizePx = 16 }: { alertIconSizePx?: number } = {},
): NativeElement {
  const accent = t.is_dark
    ? SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_DARK_COLOR
    : SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_LIGHT_COLOR;
  return (
    <v_flex
      id={SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ID}
      mx={12}
      mb={8}
      gap={6}
      rounded={6}
      border_1
      border_color={SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BORDER_COLOR}
      bg={SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BACKGROUND_COLOR}
      px={SOURCE_CONTROL__NOTICE_PADDING_X_PX}
      py={8}
    >
      <h_flex items_start gap={8}>
        <svg
          path={CHANGES__TRIANGLE_ALERT_ASSET_PATH}
          size={alertIconSizePx}
          flex_none
          text_color={accent}
        />
        <div flex_1 min_w={0} text_size={12} text_color={themeColor(t.foreground)}>
          {`Too many changes detected. Only the first ${SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT.toLocaleString()} changes are shown.`}
        </div>
      </h_flex>
      <h_flex justify_end gap={8}>
        {bannerButton(SOURCE_CONTROL__STAGE_ALL_BANNER_BUTTON_ID, t, "Stage All", {
          handleClick: (_e, eventCx) => host.apply(stageAllCommands(), eventCx),
          enabled: !host.busy,
        })}
        {bannerButton(SOURCE_CONTROL__RETRY_BANNER_BUTTON_ID, t, "Retry", {
          handleClick: (_e, eventCx) => host.refresh(eventCx),
          enabled: !host.loading && !host.busy,
        })}
      </h_flex>
    </v_flex>
  );
}

export function emptyState(host: ChangesHost, t: Palette): NativeElement {
  if (host.error)
    return (
      <div
        px={SOURCE_CONTROL__EMPTY_STATE_PADDING_X_PX}
        py={24}
        text_size={12}
        text_color={themeColor(t.muted)}
      >
        {host.error}
      </div>
    );
  if (host.loading)
    return (
      <div
        px={SOURCE_CONTROL__EMPTY_STATE_PADDING_X_PX}
        py={SOURCE_CONTROL__EMPTY_STATE_PADDING_Y_PX}
        text_size={12}
        text_color={themeColor(t.muted)}
      >
        Loading changes…
      </div>
    );
  if (!host.root)
    return (
      <div
        px={SOURCE_CONTROL__EMPTY_STATE_PADDING_X_PX}
        py={SOURCE_CONTROL__EMPTY_STATE_PADDING_Y_PX}
        text_size={12}
        text_color={themeColor(t.muted)}
      >
        Select a workspace to view changes
      </div>
    );
  return (
    <div
      px={SOURCE_CONTROL__EMPTY_STATE_PADDING_X_PX}
      py={SOURCE_CONTROL__EMPTY_STATE_PADDING_Y_PX}
    >
      <div text_size={14} font_weight={500} text_color={themeColor(t.foreground)}>
        No changes on this branch
      </div>
      <div mt={4} text_size={12} text_color={themeColor(t.muted)}>
        This workspace is clean and this branch has no changes ahead of base
      </div>
    </div>
  );
}
