import {
  DIFF__HORIZONTAL_SCROLL_AREA_ID,
  DIFF__ROWS_LIST_ID,
} from "../../../config/definitions/ui-ids/diff-ids.js";
import { div, type Color, type NativeElement } from "gpui-kit";
import { h_flex, Scrollbar, v_virtual_list } from "gpui-base";
import { DIFF_ROW_KIND, type DiffRow } from "../../../services/source-control/diff-rows.js";
import {
  DIFF_VIEWER__FONT_SIZE_PX,
  DIFF_VIEWER__ROW_GAP_PX,
  DIFF_VIEWER__ROW_GUTTER_WIDTH_PX,
  DIFF_VIEWER__ROW_HEIGHT_PX,
  DIFF_VIEWER__ROW_PADDING_PX,
} from "../../../config/ui-settings/diff-viewer.js";

export type DiffBodyTheme = {
  raised: Color;
  dim: Color;
  selected: Color;
  foreground: Color;
  ansi1: Color;
  ansi2: Color;
};

const TINT_ALPHA = "18";

function diffRow({ kind, number, text }: DiffRow, t: DiffBodyTheme): NativeElement {
  if (kind === DIFF_ROW_KIND.hunk)
    return div()
      .w_full()
      .px(DIFF_VIEWER__ROW_PADDING_PX)
      .h(DIFF_VIEWER__ROW_HEIGHT_PX)
      .flex_none()
      .truncate()
      .bg(t.raised)
      .text_color(t.dim)
      .child(text);
  if (kind === DIFF_ROW_KIND.file)
    return div()
      .w_full()
      .px(DIFF_VIEWER__ROW_PADDING_PX)
      .h(DIFF_VIEWER__ROW_HEIGHT_PX)
      .flex_none()
      .truncate()
      .font_semibold()
      .bg(t.selected)
      .text_color(t.foreground)
      .child(text);
  if (kind === DIFF_ROW_KIND.plain)
    return div()
      .w_full()
      .px(DIFF_VIEWER__ROW_PADDING_PX)
      .h(DIFF_VIEWER__ROW_HEIGHT_PX)
      .flex_none()
      .truncate()
      .text_color(t.dim)
      .child(text);
  return h_flex()
    .w_full()
    .h(DIFF_VIEWER__ROW_HEIGHT_PX)
    .flex_none()
    .gap(DIFF_VIEWER__ROW_GAP_PX)
    .when(kind === DIFF_ROW_KIND.added, (e) => e.bg(`${t.ansi2}${TINT_ALPHA}`))
    .when(kind === DIFF_ROW_KIND.removed, (e) => e.bg(`${t.ansi1}${TINT_ALPHA}`))
    .child(
      div()
        .w(DIFF_VIEWER__ROW_GUTTER_WIDTH_PX)
        .flex_none()
        .text_right()
        .text_color(t.dim)
        .child(String(number)),
    )
    .child(div().flex_1().min_w(0).truncate().child(text));
}

export function diffBody(
  t: DiffBodyTheme,
  mono: string,
  rows: DiffRow[],
  width: number,
): NativeElement {
  return div()
    .flex_1()
    .min_h(0)
    .relative()
    .font_family(mono)
    .text_size(DIFF_VIEWER__FONT_SIZE_PX)
    .child(
      div()
        .id(DIFF__HORIZONTAL_SCROLL_AREA_ID)
        .size_full()
        .overflow_x_scrollbar()
        .child(
          div()
            .w_full()
            .min_w(width)
            .h_full()
            .child(
              v_virtual_list(
                DIFF__ROWS_LIST_ID,
                rows.length,
                DIFF_VIEWER__ROW_HEIGHT_PX,
                (i) => String(i),
                (range) => rows.slice(range.start, range.end).map((row) => diffRow(row, t)),
              ).size_full(),
            ),
        ),
    )
    .child(Scrollbar.vertical(DIFF__ROWS_LIST_ID).viewport_from_layout().absolute().inset_0());
}
