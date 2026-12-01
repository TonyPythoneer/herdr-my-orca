import { PRODUCT_ASSET__EYE_OFF_SVG, PRODUCT_ASSET__EYE_ORCA_AGENT_FLYOUT_SVG } from "./../../config/definitions/product-assets.js";
import { SelectionListItem } from "./../../primitives/select.js";
import { selectionMark } from "./../../primitives/selection-ui.js";
import { div, svg } from "gpui-kit";

function ModelSelectionItem({ model, isSelected, isHidden, theme, onSelect, onToggleVisibility, itemIdPrefix, visibilityIdPrefix }) {
	return SelectionListItem(`${itemIdPrefix}${model.id}`, theme, 2).px(6).flex_none().on_click((_e, cx) => onSelect(cx)).child(div().flex_1().min_w(0).truncate().text_color(isHidden ? theme.muted : theme.foreground).child(model.label)).child(selectionMark(isSelected, theme)).child(div().id(`${visibilityIdPrefix}${model.id}`).flex_none().p(2).rounded(4).hover((style) => style.bg(theme.hover)).on_click((_e, cx) => {
		cx.stop_propagation();
		onToggleVisibility(cx);
	}).child(svg(isHidden ? PRODUCT_ASSET__EYE_OFF_SVG : PRODUCT_ASSET__EYE_ORCA_AGENT_FLYOUT_SVG).size(14).text_color(theme.muted)));
}

export { ModelSelectionItem };
