import { PRODUCT_ASSET__CHECK_SVG } from "./config/definitions/product-assets.js";
import { themeColor } from "./theme-color.js";
import { SELECTION__CHECK_ICON_SIZE_PX, SELECTION__CHECK_OFFSET_PX, SELECTION__CHECK_SIZE_PX, SELECTION__MARK_WIDTH_PX } from "./selection-geometry.js";
import { div, svg } from "gpui-kit";

const MOTION = {
	duration: 200,
	easing: "ease-out"
};
const CHECK_ICON = PRODUCT_ASSET__CHECK_SVG;
const CHECK_MARK = "✓";
function hoverHighlight(hovered, t, radius) {
	return div().absolute().inset_0().rounded(radius).bg(themeColor(t.hover)).opacity(hovered ? 1 : 0).transition("opacity", MOTION);
}
function selectedCheck(selected, t) {
	return div().when(selected, (el) => el.absolute().top(2).right(2).size(14).rounded_full().bg(themeColor(t.accent)).flex().items_center().justify_center().child(svg(CHECK_ICON).size(9).text_color(themeColor(t.surface))));
}
function selectionMark(selected, t) {
	return div().flex_none().w(8).flex().items_center().justify_center().when(selected, (el) => el.text_color(themeColor(t.accent)).child(CHECK_MARK));
}

export { hoverHighlight, selectedCheck, selectionMark };
