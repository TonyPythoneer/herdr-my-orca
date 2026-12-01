import { PRODUCT_ASSET__CIRCLE_SVG, PRODUCT_ASSET__HARD_DRIVE_SVG, PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG } from "./../../config/definitions/product-assets.js";
import "./../../primitives/select.js";
import "./../../primitives/selection-ui.js";
import { div, image, svg } from "gpui-kit";
import { appHome } from "herdr";

function providerLogoIcon(record, t) {
	if (!record) return svg(PRODUCT_ASSET__CIRCLE_SVG).size(13).text_color(t.muted);
	const appDir = `${appHome()}/`;
	const path = String(record.iconPath ?? "");
	if (path.startsWith(appDir)) return image(path.slice(appDir.length)).w(20).h(20).rounded(4);
	return svg(PRODUCT_ASSET__HARD_DRIVE_SVG).size(14).text_color(t.muted);
}
function providerIcon(record, t, litellmEnabled) {
	return div().relative().size(24).flex_none().flex().items_center().justify_center().rounded(6).bg(t.raised).child(providerLogoIcon(record, t)).when(Boolean(record) && litellmEnabled, (el) => el.child(div().absolute().right(-3).bottom(-3).size(13).rounded_full().bg(t.surface).border_2().border_color(t.surface).flex().items_center().justify_center().tooltip("LiteLLM enabled").child(image(PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG).w(9).h(9).rounded_full())));
}

export { providerIcon };
