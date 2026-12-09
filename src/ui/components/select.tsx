import { type ClickEvent, type Color, type Context, type Element } from "gpui-kit";
import { Scrollbar } from "gpui-base";
import {
  viewportHeight,
  scrolls,
  LIST_ITEM,
  VISIBLE_ITEM_COUNT,
} from "@/ui/components/list-viewport";
import * as SelectUI from "@/config/ui-settings/primitives/select-geometry";

type ThemeTokens = Record<string, Color> & { accent: Color; surface: Color; hover: Color };
export type SelectTriggerOptions = {
  id: string;
  label: string;
  value: string;
  open: boolean;
  onToggle: (cx: Context) => void;
  t: ThemeTokens;
  valueEl?: Element | null;
  borderColor?: Color | null;
  disabled?: boolean;
  triggerHeightPx?: number;
};

type SelectionListItemProps = {
  id: string;
  t: ThemeTokens;
  horizontalMargin?: number;
  itemHeightPx?: number;
  px?: number;
  pl?: number;
  pr?: number;
  gap?: number;
  wFull?: boolean;
  justifyStart?: boolean;
  accessibilityLabel?: string;
  opacity?: number;
  flex_none?: boolean;
  on_click?: (event: ClickEvent, cx: Context) => void;
  children?:
    | Element
    | readonly (Element | string | number | boolean | null)[]
    | string
    | number
    | boolean
    | null;
};
type SelectionScrollAreaProps = { id: string; rows: Element[]; fixedHeight?: boolean };

export function SelectionListItem({
  id,
  t,
  horizontalMargin = SelectUI.SELECTION_LIST_ITEM__OFFSET_PX,
  itemHeightPx = LIST_ITEM.height,
  px = LIST_ITEM.padX,
  pl,
  pr,
  gap = LIST_ITEM.innerGap,
  wFull,
  justifyStart,
  accessibilityLabel,
  opacity,
  flex_none,
  on_click,
  children,
}: SelectionListItemProps): Element {
  return (
    <h_flex
      id={id}
      w_full={wFull}
      h={itemHeightPx}
      mx={horizontalMargin}
      px={px}
      pl={pl}
      pr={pr}
      gap={gap}
      items_center
      justify_start={justifyStart}
      rounded={LIST_ITEM.radius}
      text_size={LIST_ITEM.text}
      flex_none={flex_none}
      opacity={opacity}
      accessibility_label={accessibilityLabel}
      cursor_pointer
      hover={(s) => s.bg(t.hover)}
      on_click={on_click}
    >
      {children}
    </h_flex>
  );
}

export function SelectionScrollArea({
  id,
  rows,
  fixedHeight = false,
}: SelectionScrollAreaProps): Element {
  const { height, gap } = LIST_ITEM;
  const overflow = scrolls(rows.length);
  if (!overflow && !fixedHeight)
    return (
      <v_flex w_full gap={gap}>
        {rows}
      </v_flex>
    );
  const viewportHeightPx = viewportHeight(
    fixedHeight ? VISIBLE_ITEM_COUNT : rows.length,
    height,
    gap,
  );
  if (!overflow)
    return (
      <div w_full flex_none relative overflow_hidden h={viewportHeightPx}>
        <v_flex w_full gap={gap}>
          {rows}
        </v_flex>
      </div>
    );
  return (
    <div
      w_full
      flex_none
      relative
      overflow_hidden
      h={viewportHeightPx}
      on_scroll_wheel={(_e, cx) => cx.stop_propagation()}
    >
      <v_flex id={id} w_full absolute inset_0 overflow_y_scroll gap={gap}>
        {rows}
      </v_flex>
      {Scrollbar.vertical(id).absolute().inset_0()}
    </div>
  );
}

export function SelectTrigger({
  id,
  label,
  value,
  open,
  onToggle,
  t,
  valueEl = null,
  borderColor = null,
  disabled = false,
  triggerHeightPx = SelectUI.SELECT_TRIGGER__HEIGHT_PX,
}: SelectTriggerOptions): Element {
  return (
    <h_flex
      id={id}
      flex_1
      min_w={0}
      h={triggerHeightPx}
      px={SelectUI.SELECT_TRIGGER__PADDING_X_PX}
      gap={SelectUI.SELECT_TRIGGER__GAP_PX}
      items_center
      justify_between
      rounded={SelectUI.SELECT_TRIGGER__RADIUS_PX}
      border_1
      border_color={borderColor ?? (open ? t.ring : t.input)}
      bg={t.raised}
      cursor_pointer={!disabled}
      on_click={disabled ? undefined : (_e, cx) => onToggle(cx)}
    >
      <v_flex min_w={0}>
        <div text_size={SelectUI.SELECT_LABEL__TEXT_SIZE_PX} text_color={t.dim}>
          {label}
        </div>
        {valueEl ?? (
          <div text_size={SelectUI.SELECT_VALUE__TEXT_SIZE_PX} text_color={t.foreground} truncate>
            {value}
          </div>
        )}
      </v_flex>
      <div flex_none text_size={SelectUI.SELECT_ICON__TEXT_SIZE_PX} text_color={t.muted}>
        ▾
      </div>
    </h_flex>
  );
}

export function SelectList({
  listId,
  options,
  current,
  onPick,
  t,
}: {
  listId: string;
  options: { id: string; label: string; value: string }[];
  current: unknown;
  onPick: (value: string, cx: Context) => void;
  t: ThemeTokens;
}): Element {
  return (
    <SelectionScrollArea
      id={listId}
      rows={options.map((option) => (
        <SelectionListItem id={option.id} t={t} on_click={(_e, cx) => onPick(option.value, cx)}>
          <>
            <div flex_1>{option.label}</div>
            {option.value === current && <div text_color={t.accent}>✓</div>}
          </>
        </SelectionListItem>
      ))}
    />
  );
}
