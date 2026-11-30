import { AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX, AGENT_SETTINGS__CANCEL_NEW_PROVIDER_BUTTON_ID, AGENT_SETTINGS__CHECK_PROVIDER_BUTTON_ID_PREFIX, AGENT_SETTINGS__DELETE_PROVIDER_BUTTON_ID_PREFIX, AGENT_SETTINGS__EDIT_PROVIDER_BUTTON_ID_PREFIX, AGENT_SETTINGS__MODEL_PROVIDERS_ID, AGENT_SETTINGS__PAGE_ROOT_ID, AGENT_SETTINGS__PROVIDER_HEADER_ID_PREFIX, AGENT_SETTINGS__PROVIDER_HOST_FIELD_ID_PREFIX, AGENT_SETTINGS__PROVIDER_ITEM_ID_PREFIX, AGENT_SETTINGS__PROVIDER_LINK_FIELD_ID_PREFIX, AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX, AGENT_SETTINGS__PROVIDER_NAME_FIELD_ID_PREFIX, AGENT_SETTINGS__PROVIDER_OFFER_ID_PREFIX, AGENT_SETTINGS__REPLACE_API_KEY_BUTTON_ID_PREFIX, AGENT_SETTINGS__SAVE_PROVIDER_BUTTON_ID_PREFIX, AGENT_SETTINGS__TOGGLE_API_KEY_VISIBILITY_BUTTON_ID_PREFIX } from "./agent-settings-ids.js";
import { keyHint, linkInfo, presetFor } from "./codex-provider.js";
import { backButton, icon } from "./parts.js";
import { AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MAX_WIDTH_PX, AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MIN_HEIGHT_PX, AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_BOTTOM_PADDING_PX, AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_MAX_WIDTH_PX, AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_BOTTOM_PADDING_PX, AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_TOP_PADDING_PX, AGENT_SETTINGS__PROVIDERS_PAGE_HORIZONTAL_PADDING_PX, AGENT_SETTINGS__PROVIDER_EDITOR_MIN_INPUT_WIDTH_PX } from "./agent-settings-page-layout.js";
import { div, svg } from "gpui-kit";
import { Button, Input, h_flex, v_flex } from "gpui-base";
import { appHome, theme } from "herdr";

                                                 
const HARD_DRIVE = "mods/orca-assets/hard-drive.svg";
const iconSrc = (path) => {
	const home = appHome();
	const p = String(path);
	return p.startsWith(`${home}/`) ? p.slice(home.length + 1) : p;
};
const providerIcon = (path) => path ? { icon: iconSrc(path) } : {
	icon: HARD_DRIVE,
	tint: true
};
const providerModelItemId = (providerId, modelId) => `${AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX}${encodeURIComponent(JSON.stringify([providerId, modelId]))}`;
const providerModelNames = (models) => [...new Set(models.filter((model) => typeof model === "string"))];
function providersPageView(owner) {
	const t = theme();
	return v_flex().id(AGENT_SETTINGS__PAGE_ROOT_ID).size_full().min_h(0).overflow_hidden().bg(t.background).text_size(12).child(h_flex().w_full().max_w(760).mx_auto().px(24).pt(20).pb(12).items_center().gap(8).child(backButton(t, () => owner.showTerminals?.())).child(div().text_size(20).font_semibold().text_color(t.foreground).child("Model providers"))).child(v_flex().id(AGENT_SETTINGS__MODEL_PROVIDERS_ID).w_full().min_h(0).flex_1().overflow_y_scrollbar().child(v_flex().w_full().max_w(760).mx_auto().px(24).pb(24).gap(8).child(div().text_size(11).line_height("16px").text_color(t.muted).child("Setup checks whether /models returns a model list; it does not confirm the key was accepted or verify that each agent can chat.")).child(owner.modelProvidersCard(t))));
}
function modelProvidersView(owner, t) {
	if (owner.adding) return addModelProviderForm(owner, t);
	if (owner.selectedProviderId && owner.providers[owner.selectedProviderId]) return modelProviderDetail(owner, owner.selectedProviderId, t);
	return v_flex().w_full().max_w(520).items_center().justify_center().min_h(240).rounded(12).border_1().border_color(t.border).bg(t.surface).child(div().text_size(13).text_color(t.muted).child(owner.providersError ?? "Choose a provider from the left rail, or add one with +."));
}
function addModelProviderForm(owner, t) {
	return v_flex().w_full().gap(10).child(div().text_size(17).font_semibold().text_color(t.foreground).child("Add model provider")).child(div().text_size(11).text_color(t.dim).child("A provider is added after its /models endpoint returns a model list.")).child(owner.providerCard(owner.adding, t));
}
function getProviderHealthPresentation(health, t) {
	return {
		healthy: {
			color: t.done,
			label: "Healthy"
		},
		checking: {
			color: t.accent,
			label: "Checking…"
		},
		unhealthy: {
			color: t.blocked,
			label: "Unhealthy"
		},
		unknown: {
			color: t.dim,
			label: "Not checked"
		}
	}[health.state] ?? {
		color: t.dim,
		label: "Not checked"
	};
}
function modelProviderDetail(owner, id, t) {
	const record = owner.providers[id];
	const card = owner.cards.get(id);
	const health = owner.providerHealthState(id);
	const { color: healthColor, label: healthLabel } = getProviderHealthPresentation(health, t);
	const models = health.models?.length ? health.models : record?.models ?? [];
	return v_flex().w_full().gap(12).child(h_flex().w_full().gap(12).items_center().p(12).rounded(10).border_1().border_color(t.border).bg(t.raised).child(icon(providerIcon(record?.iconPath ?? null), 40, t)).child(v_flex().flex_1().min_w(0).gap(3).child(div().min_w(0).truncate().text_size(16).font_semibold().text_color(t.foreground).child(record?.name || "Provider")).child(div().min_w(0).truncate().text_size(11).text_color(t.muted).child(record?.host ?? ""))).child(div().size(9).flex_none().rounded_full().bg(healthColor).tooltip(healthLabel)).child(div().flex_none().text_size(11).text_color(healthColor).child(healthLabel))).child(providerActionRow(owner, id, card, t, health.state)).when(health.error, (el) => el.child(div().text_size(11).text_color(t.blocked).child(health.error))).when(card !== void 0, (el) => el.child(owner.providerCard(card, t))).child(providerModelList(id, models, t));
}
function providerActionRow(owner, id, card, t, healthState) {
	return h_flex().w_full().gap(8).items_center().child(owner.button(`${AGENT_SETTINGS__CHECK_PROVIDER_BUTTON_ID_PREFIX}${id}`, "Check health", t, (_e, cx) => owner.refreshProviderHealth(id, cx), {
		height: 26,
		px: 10,
		color: t.muted,
		disabled: healthState === "checking"
	})).child(owner.button(`${AGENT_SETTINGS__EDIT_PROVIDER_BUTTON_ID_PREFIX}${id}`, card?.open ? "Done editing" : "Edit provider", t, (_e, cx) => {
		if (card) card.open = !card.open;
		cx.notify();
	}, {
		height: 26,
		px: 10,
		color: t.accent
	}));
}
function providerModelList(id, models, t) {
	const names = providerModelNames(models);
	return v_flex().w_full().gap(6).child(h_flex().w_full().items_center().gap(8).child(div().text_size(13).font_semibold().text_color(t.foreground).child("Models")).child(div().text_size(11).text_color(t.muted).child(`${names.length}`))).when(names.length === 0, (el) => el.child(div().text_size(11).text_color(t.dim).child("No model list available."))).children(names.map((model) => div().id(providerModelItemId(id, model)).w_full().px(10).py(7).rounded(6).bg(t.raised).text_size(12).text_color(t.foreground).child(model)));
}
function providerCardView(owner, card, t) {
	const providers = owner.providers;
	const record = card.id ? providers[card.id] : null;
	const idPart = card.id ?? "new";
	return v_flex().id(`${AGENT_SETTINGS__PROVIDER_ITEM_ID_PREFIX}${idPart}`).w_full().rounded(10).border_1().border_color(card.id ? t.border : t.accent).bg(t.raised).child(providerIdentityHeader(card, record, t)).when(card.open || !card.id, (el) => el.child(modelProviderConfigurationForm(owner, card, record, t)));
}
function providerIdentityHeader(card, record, t) {
	const title = record?.name ?? "New provider";
	const saved = record ? String(record.host ?? "").replace(/^https?:\/\//, "") : "";
	return h_flex().id(`${AGENT_SETTINGS__PROVIDER_HEADER_ID_PREFIX}${card.id ?? "new"}`).w_full().p(10).gap(10).items_center().when(card.id, (el) => el.cursor_pointer().on_click((_e, cx) => {
		card.open = !card.open;
		cx.notify();
	})).child(icon(providerIcon(record?.iconPath ?? null), 32, t)).child(v_flex().flex_1().min_w(0).gap(1).child(div().text_size(13).font_medium().text_color(t.foreground).child(title)).child(div().min_w(0).truncate().text_size(11).text_color(t.muted).child(saved || "Not saved yet"))).when(record !== null, (el) => appendCardMetadata(el, card, record, t));
}
function appendCardMetadata(el, card, record, t) {
	const verifiedAt = record.verifiedAt ? `● ${new Date(record.verifiedAt).toTimeString().slice(0, 5)}` : "";
	return el.child(div().flex_none().text_size(11).text_color(t.muted).child(`${record.models?.length ?? 0} models`)).child(div().flex_none().text_size(11).text_color(t.done).child(verifiedAt)).child(div().flex_none().text_size(11).text_color(t.dim).child(card.open ? "▾" : "▸"));
}
const inputFrame = (t) => h_flex().w_full().h(32).px(8).gap(6).items_center().rounded(6).border_1().border_color(t.input).bg(t.background);
const fieldColumn = (id, label, t) => v_flex().id(id).flex_1().min_w(170).gap(4).child(div().text_size(10).font_semibold().text_color(t.dim).child(label));
function inputField(id, label, state, extra, t) {
	const before = extra?.before;
	const after = extra?.after;
	return fieldColumn(id, label, t).child(inputFrame(t).when(before !== void 0, (el) => el.child(before)).child(Input.new(state).flex_1().min_w(0).text_size(12).text_color(t.foreground).bg("#00000000")).when(after !== void 0, (el) => el.child(after)));
}
function providerApiKeyField(owner, card, record, t) {
	if (record && !card.replacing) return fieldColumn(`${AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX}${card.id}`, "API KEY", t).child(inputFrame(t).child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(keyHint(record.apiKey))).child(owner.button(`${AGENT_SETTINGS__REPLACE_API_KEY_BUTTON_ID_PREFIX}${card.id}`, "Replace", t, (_e, cx) => {
		card.replacing = true;
		cx.notify();
	}, {
		height: 22,
		px: 8,
		color: t.muted
	})));
	return inputField(`${AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX}${card.id ?? "new"}`, "API KEY", card.key, { after: toggleApiKeyVisibilityButton(card, t) }, t);
}
function toggleApiKeyVisibilityButton(card, t) {
	const label = card.reveal ? "Hide key" : "Show key";
	return Button.new(`${AGENT_SETTINGS__TOGGLE_API_KEY_VISIBILITY_BUTTON_ID_PREFIX}${card.id ?? "new"}`).disabled(false).size(22).flex_none().flex().items_center().justify_center().rounded(5).cursor_pointer().hover((s) => s.bg(t.hover)).role("button").accessibility_label(label).tooltip(label).on_click((_e, cx) => {
		card.reveal = !card.reveal;
		card.key?.set_masked(!card.reveal);
		cx.notify();
	}).child(svg(card.reveal ? "mods/orca-assets/eye-off.svg" : "mods/orca-assets/eye--orca-agent-flyout.svg").size(14).text_color(t.muted));
}
function presetOffer(owner, card, t) {
	const host = card.host?.value() ?? "";
	const preset = presetFor(host);
	if (!preset || card.name?.value().trim() !== "" && card.link?.value().trim() !== "") return null;
	return h_flex().gap(8).items_center().child(div().text_size(11).text_color(t.dim).child("Looks like")).child(div().id(`${AGENT_SETTINGS__PROVIDER_OFFER_ID_PREFIX}${card.id ?? "new"}`).px(8).py(2).rounded(99).border_1().border_color(t.accent).text_size(11).text_color(t.accent).cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => {
		if (card.name?.value().trim() === "") card.name?.set_value(preset.name);
		if (card.link?.value().trim() === "") card.link?.set_value(preset.link);
		owner.linkChanged(card, cx);
	}).child(`${preset.name} · ${preset.link.replace("https://", "")}`));
}
const LINK_HINT = "A GitHub link gives the repo name and the owner's avatar; any other https link gives its site name and favicon. The icon is downloaded once.";
function modelProviderConfigurationForm(owner, card, record, t) {
	const idPart = card.id ?? "new";
	const info = linkInfo(card.link?.value() ?? "");
	const preview = providerIcon(card.fetched?.path);
	const offer = presetOffer(owner, card, t);
	const field = (prefix, label, input, options) => inputField(`${prefix}${idPart}`, label, input, options, t);
	return v_flex().w_full().p(12).gap(10).border_t(1).border_color(t.border).child(h_flex().w_full().gap(8).flex_wrap().child(field(AGENT_SETTINGS__PROVIDER_NAME_FIELD_ID_PREFIX, "NAME", card.name)).child(field(AGENT_SETTINGS__PROVIDER_HOST_FIELD_ID_PREFIX, "HOST", card.host))).when(offer !== null, (inner) => inner.child(offer)).child(h_flex().w_full().gap(8).flex_wrap().child(providerApiKeyField(owner, card, record, t)).child(field(AGENT_SETTINGS__PROVIDER_LINK_FIELD_ID_PREFIX, "PROJECT LINK · OPTIONAL (NAME AND ICON)", card.link, { before: icon({
		icon: preview?.icon ?? HARD_DRIVE,
		tint: preview?.tint
	}, 20, t) }))).child(div().text_size(10).text_color(t.dim).child(info.error ? "" : LINK_HINT)).child(providerFormActions(owner, card, t));
}
function cancelNewProviderButton(owner, card, t) {
	return owner.button(AGENT_SETTINGS__CANCEL_NEW_PROVIDER_BUTTON_ID, "Cancel", t, (_e, cx) => owner.cancelNewCard(card, cx), {
		height: 26,
		px: 10,
		color: t.muted,
		disabled: card.testing
	});
}
function providerFormActions(owner, card, t) {
	let statusColor = t.muted;
	if (card.status?.tone === "blocked") statusColor = t.blocked;
	else if (card.status?.tone === "done") statusColor = t.done;
	return h_flex().w_full().gap(10).items_center().flex_wrap().child(owner.button(`${AGENT_SETTINGS__SAVE_PROVIDER_BUTTON_ID_PREFIX}${card.id ?? "new"}`, card.testing ? "Testing…" : "Test and save", t, (_e, cx) => owner.saveCard(card, cx), {
		height: 26,
		px: 12,
		color: t.accent,
		disabled: card.testing
	})).when(!card.id, (inner) => inner.child(cancelNewProviderButton(owner, card, t))).when(card.status !== void 0, (inner) => inner.child(div().flex_1().min_w(120).text_size(11).text_color(statusColor).child(card.status.text ?? ""))).when(card.status === void 0, (inner) => inner.child(div().flex_1())).when(card.id !== void 0, (inner) => inner.child(owner.button(`${AGENT_SETTINGS__DELETE_PROVIDER_BUTTON_ID_PREFIX}${card.id}`, "Delete", t, (_e, cx) => owner.deleteProvider(card, cx), {
		height: 26,
		px: 10,
		color: t.blocked,
		disabled: card.testing
	})));
}

export { modelProvidersView, providerCardView, providerModelItemId, providerModelNames, providersPageView };
