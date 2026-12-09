import { MOD__SIDEBAR_PROJECTS_ID } from "@/config/definitions/mod-ids";
import { LEFT_SIDEBAR__SEARCH_WORKTREES_TRIGGER_ID } from "@/config/definitions/ui-ids/left-sidebar-ids";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID,
  WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX,
  WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID,
  WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID,
} from "@/config/definitions/ui-ids/workspace-settings-ids";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_WIDTH_PX,
  WORKSPACE_SETTINGS__BADGE_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__BADGE_LINE_HEIGHT_PX,
  WORKSPACE_SETTINGS__BADGE_MAX_COUNT,
  WORKSPACE_SETTINGS__BADGE_RIGHT_PX,
  WORKSPACE_SETTINGS__BADGE_SIZE_PX,
  WORKSPACE_SETTINGS__BADGE_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__BADGE_TOP_PX,
  WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HEIGHT_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__HEADING_BOTTOM_PADDING_PX,
  WORKSPACE_SETTINGS__HEADING_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__HEADING_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__HEADING_TOP_PADDING_PX,
  WORKSPACE_SETTINGS__LABEL_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__LABEL_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__LABEL_TOP_PADDING_PX,
  WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__OPTIONS_POPUP_HEIGHT_PX,
  WORKSPACE_SETTINGS__OPTIONS_POPUP_WIDTH_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_BORDER_RADIUS_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_GAP_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_HEIGHT_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__SEPARATOR_HEIGHT_PX,
  WORKSPACE_SETTINGS__SEPARATOR_HORIZONTAL_MARGIN_PX,
  WORKSPACE_SETTINGS__SEPARATOR_VERTICAL_MARGIN_PX,
} from "@/config/ui-settings/workspace-settings-layout";
import { SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX } from "@/config/ui-settings/sidebar-animation";
import type { Color, MouseButtonEvent, NativeElement } from "gpui-kit";
import { layout, shared, theme } from "herdr";
import { run, openOverlay } from "@/apis/native/herdr/core-routing";
import { IconButton } from "@/ui/components/icon-button";
import { themeColor } from "@/ui/runtime/theme-color";
import {
  activeFilterCount,
  readOptions,
  writeOptions,
  type Options,
} from "@/stores/workspace/options";
import {
  COLOR,
  ICON,
  PICKER_MOD,
  SELF_MOD,
  SETTINGS_ROW_KIND,
  WORKSPACE_OPTIONS_MENU,
  filterCount,
  type NavTheme,
  type Row,
} from "@/ui/pages/workspace-settings/workspace-settings-model";

type NavNode = { id?: string; children?: NavNode[]; size?: { px?: number } };

const LEFT_SIDEBAR_ID = "left-sidebar";
const LEFT_SIDEBAR_OPEN_PX_KEY = "left-sidebar.openPx";
const WORKSPACE_OPTIONS_LABEL = "Workspace options";
const BADGE_OVERFLOW_TEXT = "9+";
const HEX6 = /^#[0-9a-f]{6}$/i;

function find(node: NavNode, id: string): NavNode | null {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

function withAlpha(color: Color, alpha: string): Color {
  return `${color}${alpha}`;
}

export function sidebarFrame(inner: NativeElement): NativeElement {
  const open = shared(LEFT_SIDEBAR_OPEN_PX_KEY) as number;
  const px = find(layout() as NavNode, LEFT_SIDEBAR_ID)?.size?.px as number;
  if (!(open > 0) || !(px > 0) || px >= open - 0.5) return inner;
  const k = px / open;
  const surface = themeColor(theme().surface);
  const cover = Math.max(0, Math.min(1, 1 - (k - 0.15) / 0.85));
  const alpha = Math.round(cover * 255)
    .toString(16)
    .padStart(2, "0");
  const scrim = HEX6.test(surface) ? withAlpha(surface, alpha) : surface;
  return (
    <div size_full overflow_hidden relative>
      <div w={open} h_full relative left={-(1 - k) * SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX}>
        {inner}
      </div>
      <div absolute top={0} left={0} right={0} bottom={0} bg={scrim} />
    </div>
  );
}

type SearchTriggerSizes = { heightPx?: number; iconSizePx?: number };

export function SearchWorktreesTrigger({
  heightPx = WORKSPACE_SETTINGS__SEARCH_TRIGGER_HEIGHT_PX,
  iconSizePx = WORKSPACE_SETTINGS__SEARCH_TRIGGER_ICON_SIZE_PX,
}: SearchTriggerSizes = {}): NativeElement {
  return (
    <h_flex
      id={LEFT_SIDEBAR__SEARCH_WORKTREES_TRIGGER_ID}
      w_full
      h={heightPx}
      px={WORKSPACE_SETTINGS__SEARCH_TRIGGER_HORIZONTAL_PADDING_PX}
      gap={WORKSPACE_SETTINGS__SEARCH_TRIGGER_GAP_PX}
      items_center
      rounded={WORKSPACE_SETTINGS__SEARCH_TRIGGER_BORDER_RADIUS_PX}
      bg={COLOR.searchBg}
      text_size={WORKSPACE_SETTINGS__SEARCH_TRIGGER_TEXT_SIZE_PX}
      font_medium
      text_color={COLOR.searchText}
      cursor_pointer
      role="button"
      accessibility_label="Search worktrees"
      hover={(s) => s.bg(COLOR.searchHoverBg)}
      on_click={() => run("mod.open", { name: PICKER_MOD })}
    >
      <svg path={ICON.search} size={iconSizePx} flex_none text_color={COLOR.searchIcon} />
      <div flex_1>Search</div>
    </h_flex>
  );
}

export function collapseAllButton(
  t: NavTheme,
  allCollapsed: boolean,
  { iconSizePx = WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <IconButton
      id={WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID}
      label={allCollapsed ? "Expand all projects" : "Collapse all projects"}
      icon={
        <svg path={allCollapsed ? ICON.chevronsUpDown : ICON.chevronsDownUp} size={iconSizePx} />
      }
      t={t}
      onActivate={() =>
        run(
          allCollapsed
            ? `${MOD__SIDEBAR_PROJECTS_ID}.expand-all`
            : `${MOD__SIDEBAR_PROJECTS_ID}.collapse-all`,
        )
      }
    />
  );
}

type BadgeSizes = { topPx?: number; rightPx?: number; sizePx?: number };

function badge(
  t: NavTheme,
  filters: number,
  {
    topPx = WORKSPACE_SETTINGS__BADGE_TOP_PX,
    rightPx = WORKSPACE_SETTINGS__BADGE_RIGHT_PX,
    sizePx = WORKSPACE_SETTINGS__BADGE_SIZE_PX,
  }: BadgeSizes = {},
): NativeElement {
  return (
    <div
      absolute
      top={topPx}
      right={rightPx}
      h={sizePx}
      min_w={sizePx}
      px={WORKSPACE_SETTINGS__BADGE_HORIZONTAL_PADDING_PX}
      rounded_full
      bg={t.accent}
      flex
      items_center
      justify_center
      text_size={WORKSPACE_SETTINGS__BADGE_TEXT_SIZE_PX}
      line_height={`${WORKSPACE_SETTINGS__BADGE_LINE_HEIGHT_PX}px`}
      text_color={t.accent_foreground}
    >
      {filters > WORKSPACE_SETTINGS__BADGE_MAX_COUNT ? BADGE_OVERFLOW_TEXT : String(filters)}
    </div>
  );
}

export function optionsButton(
  t: NavTheme,
  { iconSizePx = WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  const filters = activeFilterCount(readOptions());
  const summary = filters
    ? `${WORKSPACE_OPTIONS_LABEL} (${filterCount(filters)})`
    : WORKSPACE_OPTIONS_LABEL;
  return (
    <IconButton
      id={WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID}
      label={
        filters
          ? `${WORKSPACE_OPTIONS_LABEL} (${filterCount(filters)} active)`
          : WORKSPACE_OPTIONS_LABEL
      }
      icon={<svg path={ICON.slidersHorizontal} size={iconSizePx} flex_none />}
      t={t}
      tooltip={summary}
      onActivate={() =>
        openOverlay({
          mod: SELF_MOD,
          kind: "popup",
          width: WORKSPACE_SETTINGS__OPTIONS_POPUP_WIDTH_PX,
          height: WORKSPACE_SETTINGS__OPTIONS_POPUP_HEIGHT_PX,
          at: "pointer",
          props: { navMenu: WORKSPACE_OPTIONS_MENU },
        })
      }
    >
      {filters > 0 ? badge(t, filters) : null}
    </IconButton>
  ).relative();
}

export function addProjectButton(
  t: NavTheme,
  { iconSizePx = WORKSPACE_SETTINGS__ADD_PROJECT_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  let anchor: MouseButtonEvent["bounds"];
  return (
    <IconButton
      id={WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID}
      label="Add project"
      icon={<svg path={ICON.folderPlus} size={iconSizePx} />}
      t={t}
      tooltip="Add project"
      onActivate={() =>
        openOverlay({
          mod: SELF_MOD,
          kind: "popup",
          width: WORKSPACE_SETTINGS__ADD_PROJECT_MENU_WIDTH_PX,
          height: WORKSPACE_SETTINGS__ADD_PROJECT_MENU_HEIGHT_PX,
          at: anchor ? { x: anchor.x, y: anchor.y + anchor.height + 4 } : "pointer",
          props: { addProjectMenu: true },
        })
      }
    />
  ).on_mouse_down("left", (e) => {
    anchor = e.bounds;
  });
}

export function groupToggleItem(
  value: string,
  label: string,
  o: Options,
  t: NavTheme,
  {
    itemHeightPx = WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HEIGHT_PX,
  }: { itemHeightPx?: number } = {},
): NativeElement {
  const selected = o.groupBy === value;
  return (
    <div
      id={`${WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX}${value}`}
      flex_1
      h={itemHeightPx}
      flex
      items_center
      justify_center
      px={WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HORIZONTAL_PADDING_PX}
      text_size={WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_TEXT_SIZE_PX}
      cursor_pointer
      bg={selected ? COLOR.groupSelectedBg : undefined}
      font_semibold={selected}
      text_color={selected ? t.foreground : t.muted}
      hover={selected ? undefined : (s) => s.text_color(t.foreground)}
      on_click={(_e, clickCx) => {
        writeOptions({ groupBy: value });
        clickCx.notify();
      }}
    >
      {label}
    </div>
  );
}

export function staticRow(
  row: Row,
  t: NavTheme,
  {
    separatorHeightPx = WORKSPACE_SETTINGS__SEPARATOR_HEIGHT_PX,
  }: { separatorHeightPx?: number } = {},
): NativeElement | null {
  if (row.kind === SETTINGS_ROW_KIND.separator)
    return (
      <div
        mx={WORKSPACE_SETTINGS__SEPARATOR_HORIZONTAL_MARGIN_PX}
        my={WORKSPACE_SETTINGS__SEPARATOR_VERTICAL_MARGIN_PX}
        h={separatorHeightPx}
        bg={t.border}
      />
    );
  if (row.kind === SETTINGS_ROW_KIND.label)
    return (
      <div
        px={WORKSPACE_SETTINGS__LABEL_HORIZONTAL_PADDING_PX}
        pt={WORKSPACE_SETTINGS__LABEL_TOP_PADDING_PX}
        text_size={WORKSPACE_SETTINGS__LABEL_TEXT_SIZE_PX}
        text_color={t.foreground}
      >
        {row.text as string}
      </div>
    );
  if (row.kind === SETTINGS_ROW_KIND.heading)
    return (
      <div
        px={WORKSPACE_SETTINGS__HEADING_HORIZONTAL_PADDING_PX}
        pt={WORKSPACE_SETTINGS__HEADING_TOP_PADDING_PX}
        pb={WORKSPACE_SETTINGS__HEADING_BOTTOM_PADDING_PX}
        text_size={WORKSPACE_SETTINGS__HEADING_TEXT_SIZE_PX}
        font_semibold
        text_color={t.muted}
      >
        {row.text as string}
      </div>
    );
  return null;
}
