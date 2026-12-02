import { div, type Color, type Context, type Element } from "gpui-kit";
import { h_flex, v_flex, Scrollbar } from "gpui-base";
import {
  viewportHeight,
  scrolls,
  LIST_ITEM,
  VISIBLE_ITEM_COUNT,
} from "../extensions/list-viewport.js";
import * as SelectUI from "../../config/ui-settings/primitives/select-geometry.js";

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
};

export function SelectionListItem(
  id: string,
  t: ThemeTokens,
  horizontalMargin = SelectUI.SELECTION_LIST_ITEM__OFFSET_PX,
): Element {
  return h_flex()
    .id(id)
    .h(LIST_ITEM.height)
    .mx(horizontalMargin)
    .px(LIST_ITEM.padX)
    .gap(LIST_ITEM.innerGap)
    .items_center()
    .rounded(LIST_ITEM.radius)
    .text_size(LIST_ITEM.text)
    .cursor_pointer()
    .hover((s) => s.bg(t.hover));
}

export function SelectionScrollArea(id: string, rows: Element[], fixedHeight = false): Element {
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
}: SelectTriggerOptions): Element {
  return h_flex()
    .id(id)
    .flex_1()
    .min_w(0)
    .h(SelectUI.SELECT_TRIGGER__HEIGHT_PX)
    .px(SelectUI.SELECT_TRIGGER__PADDING_X_PX)
    .gap(SelectUI.SELECT_TRIGGER__GAP_PX)
    .items_center()
    .justify_between()
    .rounded(SelectUI.SELECT_TRIGGER__RADIUS_PX)
    .border_1()
    .border_color(borderColor ?? (open ? t.ring : t.input))
    .bg(t.raised)
    .when(!disabled, (el) => el.cursor_pointer().on_click((_e, cx) => onToggle(cx)))
    .child(
      v_flex()
        .min_w(0)
        .child(div().text_size(SelectUI.SELECT_LABEL__TEXT_SIZE_PX).text_color(t.dim).child(label))
        .child(
          valueEl ??
            div()
              .text_size(SelectUI.SELECT_VALUE__TEXT_SIZE_PX)
              .text_color(t.foreground)
              .truncate()
              .child(value),
        ),
    )
    .child(
      div()
        .flex_none()
        .text_size(SelectUI.SELECT_ICON__TEXT_SIZE_PX)
        .text_color(t.muted)
        .child("▾"),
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
  return SelectionScrollArea(
    listId,
    options.map((option) =>
      SelectionListItem(option.id, t)
        .on_click((_e, cx) => onPick(option.value, cx))
        .child(div().flex_1().child(option.label))
        .when(option.value === current, (el) => el.child(div().text_color(t.accent).child("✓"))),
    ),
  );
}
