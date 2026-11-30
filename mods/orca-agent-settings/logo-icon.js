import { themeColor } from "./theme-color.js";
import { AGENT_SETTINGS__ICON_BORDER_RADIUS_PX } from "./agent-settings-parts-layout.js";
import { div, image, svg } from "gpui-kit";

                              
function logoIcon(row, size, t) {
	if (row.icon) {
		const iconPath = row.icon;
		if (row.tint) return svg(iconPath).size(size).flex_none().text_color(themeColor(t.muted));
		return image(iconPath).w(size).h(size).flex_none().rounded(3);
	}
	return div().size(size).flex_none().rounded(3).bg(themeColor(t.raised)).flex().items_center().justify_center().text_size(Math.round(size * .55)).text_color(themeColor(t.muted)).child((row.name ?? "?").slice(0, 1).toUpperCase());
}

export { logoIcon };
