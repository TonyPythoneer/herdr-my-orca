import { LIST_ITEM, VISIBLE_ITEM_COUNT, scrolls, viewportHeight } from "./list-viewport.js";
import { SELECTION_LIST_ITEM__OFFSET_PX, SELECT_ICON__TEXT_SIZE_PX, SELECT_LABEL__TEXT_SIZE_PX, SELECT_TRIGGER__GAP_PX, SELECT_TRIGGER__HEIGHT_PX, SELECT_TRIGGER__PADDING_X_PX, SELECT_TRIGGER__RADIUS_PX, SELECT_VALUE__TEXT_SIZE_PX } from "./select-geometry.js";
import { div } from "gpui-kit";
import { Scrollbar, h_flex, v_flex } from "gpui-base";

                           
function SelectionListItem(id, t, horizontalMargin = 6) {
	return h_flex().id(id).h(LIST_ITEM.height).mx(horizontalMargin).px(LIST_ITEM.padX).gap(LIST_ITEM.innerGap).items_center().rounded(LIST_ITEM.radius).text_size(LIST_ITEM.text).cursor_pointer().hover((s) => s.bg(t.hover));
}
function SelectionScrollArea(id, rows, fixedHeight = false) {
	const { height, gap } = LIST_ITEM;
	const overflow = scrolls(rows.length);
	if (!overflow && !fixedHeight) return v_flex().w_full().gap(gap).children(rows);
	const viewport = div().w_full().flex_none().relative().overflow_hidden().h(viewportHeight(fixedHeight ? VISIBLE_ITEM_COUNT : rows.length, height, gap));
	if (!overflow) return viewport.child(v_flex().w_full().gap(gap).children(rows));
	return viewport.on_scroll_wheel((_e, cx) => cx.stop_propagation()).child(v_flex().id(id).w_full().absolute().inset_0().overflow_y_scroll().gap(gap).children(rows)).child(Scrollbar.vertical(id).absolute().inset_0());
}
function SelectTrigger({ id, label, value, open, onToggle, t, valueEl = null, borderColor = null, disabled = false }) {
	return h_flex().id(id).flex_1().min_w(0).h(40).px(10).gap(8).items_center().justify_between().rounded(7).border_1().border_color(borderColor ?? (open ? t.ring : t.input)).bg(t.raised).when(!disabled, (el) => el.cursor_pointer().on_click((_e, cx) => onToggle(cx))).child(v_flex().min_w(0).child(div().text_size(9).text_color(t.dim).child(label)).child(valueEl ?? div().text_size(12).text_color(t.foreground).truncate().child(value))).child(div().flex_none().text_size(11).text_color(t.muted).child("▾"));
}
function SelectList({ listId, options, current, onPick, t }) {
	return SelectionScrollArea(listId, options.map((option) => SelectionListItem(option.id, t).on_click((_e, cx) => onPick(option.value, cx)).child(div().flex_1().child(option.label)).when(option.value === current, (el) => el.child(div().text_color(t.accent).child("✓")))));
}

export { SelectList, SelectTrigger, SelectionListItem, SelectionScrollArea };
