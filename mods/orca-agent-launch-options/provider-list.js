import { PRODUCT_ASSET__CIRCLE_SVG, PRODUCT_ASSET__HARD_DRIVE_SVG, PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG, PRODUCT_ASSET__PLUS_ORCA_AGENT_FLYOUT_SVG } from "./config/definitions/product-assets.js";
import { AGENT_LAUNCH_OPTIONS__ADD_MORE_PROVIDER_BUTTON_ID, AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX, AGENT_LAUNCH_OPTIONS__PROVIDER_LIST_ID } from "./agent-launch-options-ids.js";
import { SelectionListItem, SelectionScrollArea } from "./select.js";
import { selectionMark } from "./selection-ui.js";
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
function providerList(providers, providerId, t, litellmEnabled, callbacks) {
	const options = [{
		id: "none",
		label: "None"
	}, ...Object.entries(providers ?? {}).map(([id, record]) => ({
		id,
		label: record?.name ?? id
	}))];
	return SelectionScrollArea(AGENT_LAUNCH_OPTIONS__PROVIDER_LIST_ID, options.map((option) => SelectionListItem(`${AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX}${option.id}`, t).on_click((_e, cx) => callbacks.setProvider(option.id, cx)).child(providerIcon(option.id === "none" ? null : (providers ?? {})[option.id], t, litellmEnabled)).child(div().flex_1().min_w(0).truncate().child(option.label)).child(selectionMark(providerId === option.id, t))).concat(SelectionListItem(AGENT_LAUNCH_OPTIONS__ADD_MORE_PROVIDER_BUTTON_ID, t).on_click(() => callbacks.openProviders()).child(div().size(24).flex_none().flex().items_center().justify_center().rounded(6).bg(t.raised).child(svg(PRODUCT_ASSET__PLUS_ORCA_AGENT_FLYOUT_SVG).size(13).text_color(t.muted))).child(div().flex_1().min_w(0).truncate().child("Add More"))), true);
}

export { providerIcon, providerList };
