import { div, type Color, type Context, type Element } from "gpui-kit";
import { Scrollbar, v_flex } from "gpui-base";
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
};
type SelectionScrollAreaProps = { id: string; rows: Element[]; fixedHeight?: boolean };

export function SelectionListItem({
  id,
  t,
  horizontalMargin = SelectUI.SELECTION_LIST_ITEM__OFFSET_PX,
  itemHeightPx = LIST_ITEM.height,
}: SelectionListItemProps): Element {
  return (
    <h_flex
      id={id}
      h={itemHeightPx}
      mx={horizontalMargin}
      px={LIST_ITEM.padX}
      gap={LIST_ITEM.innerGap}
      items_center
      rounded={LIST_ITEM.radius}
      text_size={LIST_ITEM.text}
      cursor_pointer
      hover={(s) => s.bg(t.hover)}
    />
  );
}

export function SelectionScrollArea({
  id,
  rows,
  fixedHeight = false,
}: SelectionScrollAreaProps): Element {
  const { height, gap } = LIST_ITEM;
  const overflow = scrolls(rows.length);
  if (!overflow && !fixedHeight) return v_flex().w_full().gap(gap).children(rows);
  const viewport = div()
    .w_full()
    .flex_none()
    .relative()
    .overflow_hidden()
    .h(viewportHeight(fixedHeight ? VISIBLE_ITEM_COUNT : rows.length, height, gap));
  if (!overflow) return viewport.child(v_flex().w_full().gap(gap).children(rows));
  return viewport
    .on_scroll_wheel((_e, cx) => cx.stop_propagation())
    .child(
      v_flex().id(id).w_full().absolute().inset_0().overflow_y_scroll().gap(gap).children(rows),
    )
    .child(Scrollbar.vertical(id).absolute().inset_0());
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
  return SelectionScrollArea({
    id: listId,
    rows: options.map((option) =>
      SelectionListItem({ id: option.id, t })
        .on_click((_e, cx) => onPick(option.value, cx))
        .child(<div flex_1>{option.label}</div>)
        .when(option.value === current, (el) => el.child(<div text_color={t.accent}>✓</div>)),
    ),
  });
}
