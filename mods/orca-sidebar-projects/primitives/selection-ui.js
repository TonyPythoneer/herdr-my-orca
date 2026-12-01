import { themeColor } from "./theme-color.js";
import { div, svg } from "gpui-kit";

const MOTION = {
	duration: 200,
	easing: "ease-out"
};
const CHECK_MARK = "✓";
function hoverHighlight(hovered, t, radius) {
	return div().absolute().inset_0().rounded(radius).bg(themeColor(t.hover)).opacity(hovered ? 1 : 0).transition("opacity", MOTION);
}
function selectionMark(selected, t) {
	return div().flex_none().w(8).flex().items_center().justify_center().when(selected, (el) => el.text_color(themeColor(t.accent)).child(CHECK_MARK));
}

export { hoverHighlight, selectionMark };
