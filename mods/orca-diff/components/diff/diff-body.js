import { DIFF__HORIZONTAL_SCROLL_AREA_ID, DIFF__ROWS_LIST_ID } from "./../../config/definitions/ui-ids/diff-ids.js";
import { DIFF_ROW_KIND } from "./../../services/source-control/diff-rows.js";
import { div } from "gpui-kit";
import { Scrollbar, h_flex, v_virtual_list } from "gpui-base";

const TINT_ALPHA = "18";
function diffRow({ kind, number, text }, t) {
	if (kind === DIFF_ROW_KIND.hunk) return div().w_full().px(12).h(20).flex_none().truncate().bg(t.raised).text_color(t.dim).child(text);
	if (kind === DIFF_ROW_KIND.file) return div().w_full().px(12).h(20).flex_none().truncate().font_semibold().bg(t.selected).text_color(t.foreground).child(text);
	if (kind === DIFF_ROW_KIND.plain) return div().w_full().px(12).h(20).flex_none().truncate().text_color(t.dim).child(text);
	return h_flex().w_full().h(20).flex_none().gap(10).when(kind === DIFF_ROW_KIND.added, (e) => e.bg(`${t.ansi2}${TINT_ALPHA}`)).when(kind === DIFF_ROW_KIND.removed, (e) => e.bg(`${t.ansi1}${TINT_ALPHA}`)).child(div().w(34).flex_none().text_right().text_color(t.dim).child(String(number))).child(div().flex_1().min_w(0).truncate().child(text));
}
function diffBody(t, mono, rows, width) {
	return div().flex_1().min_h(0).relative().font_family(mono).text_size(11).child(div().id(DIFF__HORIZONTAL_SCROLL_AREA_ID).size_full().overflow_x_scrollbar().child(div().w_full().min_w(width).h_full().child(v_virtual_list(DIFF__ROWS_LIST_ID, rows.length, 20, (i) => String(i), (range) => rows.slice(range.start, range.end).map((row) => diffRow(row, t))).size_full()))).child(Scrollbar.vertical(DIFF__ROWS_LIST_ID).viewport_from_layout().absolute().inset_0());
}

export { diffBody };
