import { OInput } from "@/ui/components/input";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__NEW_TAB_MENU,
  PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
  PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG,
  PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG,
} from "@/config/definitions/product-assets";
import {
  NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID,
  NEW_TAB_MENU__MORE_AGENTS_BUTTON_ID,
  NEW_TAB_MENU__PREVIOUS_AGENTS_BUTTON_ID,
  NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX,
} from "@/config/definitions/ui-ids/new-tab-menu-ids";
import { NEW_TAB_MENU__ASSET_PATHS } from "@/config/definitions/new-tab-menu-assets";
import {
  NEW_TAB_MENU__AGENT_ARROW_ICON_SIZE_PX,
  NEW_TAB_MENU__AGENT_ARROW_PX,
  NEW_TAB_MENU__AGENT_ARROW_RADIUS_PX,
  NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT,
  NEW_TAB_MENU__DISABLED_AGENT_ARROW_OPACITY,
  NEW_TAB_MENU__FILTER_INPUT_TEXT_SIZE_PX,
  NEW_TAB_MENU__FILTER_ROW_GAP_PX,
  NEW_TAB_MENU__FILTER_ROW_HEIGHT_PX,
  NEW_TAB_MENU__FILTER_ROW_MARGIN_BOTTOM_PX,
  NEW_TAB_MENU__FILTER_ROW_PADDING_X_PX,
  NEW_TAB_MENU__FILTER_ROW_RADIUS_PX,
  NEW_TAB_MENU__HEADING_PADDING_BOTTOM_PX,
  NEW_TAB_MENU__HEADING_PADDING_TOP_PX,
  NEW_TAB_MENU__HEADING_PADDING_X_PX,
  NEW_TAB_MENU__HEADING_TEXT_SIZE_PX,
  NEW_TAB_MENU__MENU_ROW_GAP_PX,
  NEW_TAB_MENU__MENU_ROW_HEIGHT_PX,
  NEW_TAB_MENU__MENU_ROW_HINT_MAX_WIDTH_PX,
  NEW_TAB_MENU__MENU_ROW_HINT_PADDING_LEFT_PX,
  NEW_TAB_MENU__MENU_ROW_ICON_SIZE_PX,
  NEW_TAB_MENU__MENU_ROW_PADDING_X_PX,
  NEW_TAB_MENU__MENU_ROW_RADIUS_PX,
  NEW_TAB_MENU__PROGRAM_IMAGE_RADIUS_PX,
  NEW_TAB_MENU__ROW_SEPARATOR_HEIGHT_PX,
  NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_X_PX,
  NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_Y_PX,
  NEW_TAB_MENU__SEARCH_ICON_SIZE_PX,
  NEW_TAB_MENU__TIP_ARROW_HEIGHT_PX,
  NEW_TAB_MENU__TIP_ARROW_PADDING_TOP_PX,
  NEW_TAB_MENU__TIP_ARROW_WIDTH_PX,
  NEW_TAB_MENU__TIP_GAP_PX,
  NEW_TAB_MENU__TIP_HEIGHT_PX,
  NEW_TAB_MENU__TIP_KEY_GAP_PX,
  NEW_TAB_MENU__TIP_KEY_RADIUS_PX,
  NEW_TAB_MENU__TIP_KEY_SIZE_PX,
  NEW_TAB_MENU__TIP_KEY_TEXT_SIZE_PX,
  NEW_TAB_MENU__TIP_LABEL_TEXT_SIZE_PX,
  NEW_TAB_MENU__TIP_MARGIN_TOP_PX,
  NEW_TAB_MENU__TIP_PADDING_X_PX,
  NEW_TAB_MENU__TIP_RADIUS_PX,
} from "@/config/ui-settings/new-tab-menu";
import { shortcutCaps } from "@/ui/components/shortcut-caps";
import type { Color, Context, NativeElement } from "gpui-kit";
import type NewTabMenu from "@/ui/overlays/new-tab-menu/native-new-tab-menu";
import type { AgentRow } from "@/ui/overlays/new-tab-menu/rows";

export type MenuTheme = {
  popover: Color;
  border: Color;
  dim: Color;
  ring: Color;
  input: Color;
  muted: Color;
  foreground: Color;
  selected: Color;
  hover: Color;
};

export type MenuRow = {
  label: string;
  icon?: string;
  image?: string;
  hint?: string;
  tip?: string;
  section?: string;
  settings?: boolean;
  disabled?: boolean;
  sep?: boolean;
  id: string;
  config?: AgentRow;
  program?: AgentRow;
  run?: () => void;
  stay?: (cx: Context) => void;
};

function sharedAsset(path: string): string {
  return (
    NEW_TAB_MENU__ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

export function MenuIcon({
  row,
  size,
  t,
}: {
  row: MenuRow;
  size: number;
  t: MenuTheme;
}): NativeElement {
  const program = row.program;
  if (program?.icon)
    return program.tint ? (
      <svg path={String(program.icon)} size={size} flex_none text_color={t.muted} />
    ) : (
      <img path={String(program.icon)} size={size} flex_none />
    );
  if (row.image)
    return (
      <img
        path={sharedAsset(`${PRODUCT_ASSET_PREFIX__NEW_TAB_MENU}${row.image}`)}
        size={size}
        flex_none
        rounded={NEW_TAB_MENU__PROGRAM_IMAGE_RADIUS_PX}
      />
    );
  if (row.icon)
    return (
      <svg
        path={sharedAsset(`${PRODUCT_ASSET_PREFIX__NEW_TAB_MENU}${row.icon}.svg`)}
        size={size}
        flex_none
        text_color={t.muted}
      />
    );
  return <div w={size} flex_none />;
}

export function MenuHeading({ label, t }: { label: string; t: MenuTheme }): NativeElement {
  return (
    <div
      px={NEW_TAB_MENU__HEADING_PADDING_X_PX}
      pt={NEW_TAB_MENU__HEADING_PADDING_TOP_PX}
      pb={NEW_TAB_MENU__HEADING_PADDING_BOTTOM_PX}
      text_size={NEW_TAB_MENU__HEADING_TEXT_SIZE_PX}
      text_color={t.dim}
    >
      {label}
    </div>
  );
}

type TipCardSizes = {
  tipHeightPx?: number;
  keySizePx?: number;
  arrowWidthPx?: number;
  arrowHeightPx?: number;
};

export function MenuTipCard({
  row,
  tipHeightPx = NEW_TAB_MENU__TIP_HEIGHT_PX,
  keySizePx = NEW_TAB_MENU__TIP_KEY_SIZE_PX,
  arrowWidthPx = NEW_TAB_MENU__TIP_ARROW_WIDTH_PX,
  arrowHeightPx = NEW_TAB_MENU__TIP_ARROW_HEIGHT_PX,
}: { row: MenuRow } & TipCardSizes): NativeElement {
  const caps = shortcutCaps(row.hint);
  return (
    <div relative mt={NEW_TAB_MENU__TIP_MARGIN_TOP_PX} pt={NEW_TAB_MENU__TIP_ARROW_PADDING_TOP_PX}>
      <h_flex
        h={tipHeightPx}
        px={NEW_TAB_MENU__TIP_PADDING_X_PX}
        gap={NEW_TAB_MENU__TIP_GAP_PX}
        items_center
        rounded={NEW_TAB_MENU__TIP_RADIUS_PX}
        border_1
        border_color="#e4e4e7"
        bg="#f4f4f5"
        shadow_md
      >
        <div text_size={NEW_TAB_MENU__TIP_LABEL_TEXT_SIZE_PX} font_medium text_color="#18181b">
          {row.label}
        </div>
        {caps.length > 0 && (
          <h_flex gap={NEW_TAB_MENU__TIP_KEY_GAP_PX}>
            {caps.map((key) => (
              <div
                size={keySizePx}
                rounded={NEW_TAB_MENU__TIP_KEY_RADIUS_PX}
                bg="#a1a1aa"
                flex
                items_center
                justify_center
                text_size={NEW_TAB_MENU__TIP_KEY_TEXT_SIZE_PX}
                text_color="#18181b"
              >
                {key}
              </div>
            ))}
          </h_flex>
        )}
      </h_flex>
      <div absolute top={0} left={0} right={0} flex justify_center>
        <svg
          path={PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG}
          w={arrowWidthPx}
          h={arrowHeightPx}
          flex_none
        />
      </div>
    </div>
  );
}

type FilterRowSizes = { rowHeightPx?: number; searchIconSizePx?: number };

export function MenuFilterRow({
  menu,
  t,
  rowHeightPx = NEW_TAB_MENU__FILTER_ROW_HEIGHT_PX,
  searchIconSizePx = NEW_TAB_MENU__SEARCH_ICON_SIZE_PX,
}: { menu: NewTabMenu; t: MenuTheme } & FilterRowSizes): NativeElement {
  return (
    <h_flex
      w_full
      h={rowHeightPx}
      min_h={0}
      px={NEW_TAB_MENU__FILTER_ROW_PADDING_X_PX}
      gap={NEW_TAB_MENU__FILTER_ROW_GAP_PX}
      items_center
      rounded={NEW_TAB_MENU__FILTER_ROW_RADIUS_PX}
      mb={NEW_TAB_MENU__FILTER_ROW_MARGIN_BOTTOM_PX}
      border_1
      border_color={t.ring}
      bg={t.input}
    >
      <svg
        path={PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG}
        size={searchIconSizePx}
        flex_none
        text_color={t.muted}
      />
      <OInput
        model={menu.input}
        boxFlex1
        boxMinWidthPx={0}
        boxTextSizePx={NEW_TAB_MENU__FILTER_INPUT_TEXT_SIZE_PX}
        boxTextColor={t.foreground}
        boxBackground={"#00000000" as never}
      />
    </h_flex>
  );
}

function scrollAgents(menu: NewTabMenu, dir: number): void {
  const last = Math.max(0, menu.agentRows().length - NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT);
  menu.agentAt = Math.max(0, Math.min(menu.agentAt + dir, last));
}

export function MenuAgentArrow({
  menu,
  dir,
  enabled,
  t,
  arrowSizePx = NEW_TAB_MENU__AGENT_ARROW_PX,
  arrowIconSizePx = NEW_TAB_MENU__AGENT_ARROW_ICON_SIZE_PX,
}: {
  menu: NewTabMenu;
  dir: number;
  enabled: boolean;
  t: MenuTheme;
  arrowSizePx?: number;
  arrowIconSizePx?: number;
}): NativeElement {
  return (
    <div
      id={dir < 0 ? NEW_TAB_MENU__PREVIOUS_AGENTS_BUTTON_ID : NEW_TAB_MENU__MORE_AGENTS_BUTTON_ID}
      size={arrowSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={NEW_TAB_MENU__AGENT_ARROW_RADIUS_PX}
      role="button"
      accessibility_label={dir < 0 ? "Previous agents" : "More agents"}
      on_hover={(hovered) => {
        if (!hovered) return;
        menu.hoverAgent = null;
        menu.closeAgentLaunchOptions();
      }}
      cursor_pointer={enabled}
      hover={enabled ? (s) => s.bg(t.hover) : undefined}
      on_click={
        enabled
          ? (_e, cx) => {
              scrollAgents(menu, dir);
              cx.notify();
            }
          : undefined
      }
      opacity={enabled ? 1 : NEW_TAB_MENU__DISABLED_AGENT_ARROW_OPACITY}
    >
      <svg
        path={
          dir < 0 ? PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG : PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG
        }
        size={arrowIconSizePx}
        flex_none
        text_color={t.muted}
      />
    </div>
  );
}

export function MenuItemRow({
  menu,
  row,
  index,
  t,
  onActivate,
  separatorHeightPx = NEW_TAB_MENU__ROW_SEPARATOR_HEIGHT_PX,
}: {
  menu: NewTabMenu;
  row: MenuRow;
  index: number;
  t: MenuTheme;
  onActivate?: (cx: Context) => void;
  separatorHeightPx?: number;
}): NativeElement {
  return (
    <v_flex>
      {row.sep ? (
        <div
          mx={NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_X_PX}
          my={NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_Y_PX}
          h={separatorHeightPx}
          bg={t.border}
        />
      ) : null}
      <MenuItemLine menu={menu} row={row} index={index} t={t} onActivate={onActivate} />
    </v_flex>
  );
}

function hoverMenuItem(menu: NewTabMenu, row: MenuRow, index: number) {
  return (hovered: boolean, cx: Context) => {
    if (hovered) menu.hoveredItemId = row.id;
    else if (menu.hoveredItemId === row.id) menu.hoveredItemId = null;
    if (!hovered || index < 0 || (menu.at === index && menu.cursorVisible)) return;
    menu.at = index;
    menu.cursorVisible = true;
    cx.notify();
  };
}

function MenuItemLine({
  menu,
  row,
  index,
  t,
  onActivate,
  rowHeightPx = NEW_TAB_MENU__MENU_ROW_HEIGHT_PX,
  iconSizePx = NEW_TAB_MENU__MENU_ROW_ICON_SIZE_PX,
  hintMaxWidthPx = NEW_TAB_MENU__MENU_ROW_HINT_MAX_WIDTH_PX,
}: {
  menu: NewTabMenu;
  row: MenuRow;
  index: number;
  t: MenuTheme;
  onActivate?: (cx: Context) => void;
  rowHeightPx?: number;
  iconSizePx?: number;
  hintMaxWidthPx?: number;
}): NativeElement {
  const id =
    row.id === "back"
      ? NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID
      : `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}${row.id}`;
  return (
    <h_flex
      id={id}
      h={rowHeightPx}
      px={NEW_TAB_MENU__MENU_ROW_PADDING_X_PX}
      gap={NEW_TAB_MENU__MENU_ROW_GAP_PX}
      rounded={NEW_TAB_MENU__MENU_ROW_RADIUS_PX}
      items_center
      whitespace_nowrap
      font_medium
      text_color={row.disabled ? t.dim : t.foreground}
      bg={menu.cursorVisible && index === menu.at && !row.disabled ? t.selected : undefined}
      on_hover={row.disabled ? undefined : hoverMenuItem(menu, row, index)}
      on_click={
        row.disabled
          ? undefined
          : (_e, cx) => (onActivate ? onActivate(cx) : menu.choose(index, cx))
      }
    >
      <MenuIcon row={row} size={iconSizePx} t={t} />
      <div flex_1 min_w={0} truncate>
        {row.label}
      </div>
      <div
        flex_none
        pl={NEW_TAB_MENU__MENU_ROW_HINT_PADDING_LEFT_PX}
        max_w={hintMaxWidthPx}
        truncate
        text_color={t.muted}
      >
        {row.hint ?? ""}
      </div>
    </h_flex>
  );
}
