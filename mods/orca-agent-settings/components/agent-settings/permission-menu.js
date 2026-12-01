import { PRODUCT_ASSET_PREFIX__AGENT_SETTINGS, PRODUCT_ASSET_PREFIX__ASSETS, PRODUCT_ASSET__CHEVRON_DOWN_ORCA_AGENT_SETTINGS_SVG } from "./../../config/definitions/product-assets.js";
import { AGENT_SETTINGS__PERMISSION_ITEM_ID_PREFIX, AGENT_SETTINGS__PERMISSION_MENU_ITEM_ID_PREFIX, AGENT_SETTINGS__PERMISSION_POPOVER_ID_PREFIX } from "./../../agent-settings-ids.js";
import { AGENT_SETTINGS__SHARED_ASSET_PATHS } from "./../../agent-settings-assets.js";
import { PERMISSION_DESCRIPTIONS, PERMISSION_LABELS, permissionChoices } from "./../../services/agent-settings/permissions.js";
import { AGENT_SETTINGS__PERMISSION_MENU_DEFAULT_WIDTH_PX, AGENT_SETTINGS__PERMISSION_ROW_ACTION_HEIGHT_PX, AGENT_SETTINGS__PERMISSION_ROW_NOTE_MIN_WIDTH_PX } from "./../../agent-settings-page-layout.js";
import { div, svg } from "gpui-kit";
import { Popover, h_flex, v_flex } from "gpui-base";

const AGENT_OWN = "Terminals and chats follow the agent's own permission settings.";
const DETAIL_NAMES = 3;
function choiceDetail(choice, names) {
	if (choice === "own") return null;
	if (names.length === 0) return "No installed agent supports this choice";
	const extra = names.length > DETAIL_NAMES ? ` +${names.length - DETAIL_NAMES}` : "";
	return `${names.slice(0, DETAIL_NAMES).join(", ")}${extra}`;
}
function defaultPermissionItems(owner, managed) {
	const defaultChoice = owner.permissions.default ?? "ask";
	const actions = owner;
	return [
		"ask",
		"auto",
		"full-access",
		"own"
	].map((choice) => {
		const names = managed.filter((row) => (permissionChoices(row.key) ?? []).includes(choice)).map((row) => row.name);
		return {
			id: choice,
			label: PERMISSION_LABELS[choice],
			description: PERMISSION_DESCRIPTIONS[choice],
			detail: choiceDetail(choice, names),
			choice,
			warn: choice === "full-access",
			separator: choice === "own",
			selected: defaultChoice === choice,
			onPick: (cx) => {
				actions.setDefaultPermission(choice, cx);
			}
		};
	});
}
function agentPermissionItems(owner, row) {
	const choices = permissionChoices(row.key) ?? [];
	const inherited = owner.permissions.default ?? "ask";
	const following = choices.includes(inherited) && !row.permissionOverride && row.permission !== "custom";
	const items = [];
	if (choices.includes(inherited)) items.push(makeDefaultItem(inherited, following, owner, row));
	for (const choice of choices) {
		if (choice === "own") continue;
		items.push(makeChoiceItem(choice, following, owner, row));
	}
	items.push(makeOwnItem(following, owner, row, items.length > 0));
	return items;
}
function makeDefaultItem(inherited, following, owner, row) {
	const actions = owner;
	return {
		id: "default",
		label: "Same as all agents",
		choice: null,
		suffix: {
			choice: inherited,
			label: PERMISSION_LABELS[inherited],
			warn: inherited === "full-access"
		},
		selected: following,
		onPick: (cx) => {
			actions.setAgentPermission(row, "default", cx);
		}
	};
}
function makeChoiceItem(choice, following, owner, row) {
	const actions = owner;
	return {
		id: choice,
		label: PERMISSION_LABELS[choice],
		description: PERMISSION_DESCRIPTIONS[choice],
		choice,
		warn: choice === "full-access",
		separator: false,
		selected: !following && row.permission === choice,
		onPick: (cx) => {
			actions.setAgentPermission(row, choice, cx);
		}
	};
}
function makeOwnItem(following, owner, row, hasPrev) {
	const actions = owner;
	return {
		id: "own",
		label: `Use ${String(row.name)}'s own settings`,
		description: AGENT_OWN,
		choice: "own",
		separator: hasPrev,
		selected: !following && row.permission === "own",
		onPick: (cx) => {
			actions.setAgentPermission(row, "own", cx);
		}
	};
}
function permissionRow(owner, row, t) {
	const inherited = owner.default ?? "ask";
	const inheritedLabel = PERMISSION_LABELS[inherited].toLowerCase();
	let noteText;
	if (row.permission === "custom") noteText = "This command sets its own permission flags; a choice here replaces them.";
	else if (row.permissionOverride) noteText = `Set for this agent; every other agent follows ${inheritedLabel}.`;
	else noteText = `Follows all agents (${inheritedLabel}).`;
	return v_flex().w_full().gap(6).child(div().text_size(10).font_semibold().text_color(t.dim).child("PERMISSION")).child(h_flex().w_full().gap(10).items_center().flex_wrap().child(div().flex_1().min_w(140).text_size(11).text_color(t.muted).child(noteText)));
}
const ICONS = {
	own: "square-terminal",
	custom: "square-terminal",
	ask: "hand",
	auto: "shield-check",
	"full-access": "shield-alert"
};
function isIconChoice(choice) {
	return Object.hasOwn(ICONS, choice);
}
function sharedAsset(path) {
	return AGENT_SETTINGS__SHARED_ASSET_PATHS[path] ?? `${"mods/orca-assets/"}${path.slice(path.lastIndexOf("/") + 1)}`;
}
function permissionIcon(choice, color, size = 14) {
	const name = isIconChoice(choice) ? ICONS[choice] : ICONS.own;
	return svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__AGENT_SETTINGS}${name}.svg`)).size(size).flex_none().text_color(color);
}
function suffixChildren(el, suffix, t) {
	if (!suffix) return el;
	return el.child(div().text_size(12).text_color(t.muted).child("·")).child(permissionIcon(suffix.choice, suffix.warn ? t.blocked : t.muted, 12)).child(div().text_size(12).text_color(suffix.warn ? t.blocked : t.muted).child(suffix.label));
}
function menuItem(menuId, item, active, t) {
	const textColor = item.warn ? t.blocked : t.foreground;
	const choice = item.choice ?? "";
	const description = item.description ?? "";
	const detail = item.detail ?? "";
	return v_flex().w_full().when(item.separator, (el) => el.child(div().w_full().h(1).my(4).bg(t.border))).child(h_flex().id(`${AGENT_SETTINGS__PERMISSION_MENU_ITEM_ID_PREFIX}${menuId}-${item.id}`).w_full().px(8).py(6).gap(8).items_start().rounded(6).cursor_pointer().bg(active ? t.hover : "#00000000").hover((style) => style.bg(t.hover)).role("button").accessibility_label(item.label).on_click((_event, cx) => item.onPick(cx)).child(div().size(5).mt(6).flex_none().rounded_full().bg(item.selected ? t.foreground : "#00000000")).child(v_flex().flex_1().min_w(0).gap(2).child(h_flex().gap(6).items_center().when(choice, (el) => el.child(permissionIcon(choice, textColor))).child(div().text_size(12).font_medium().text_color(textColor).child(item.label)).when(item.suffix, (el) => suffixChildren(el, item.suffix, t))).when(description, (el) => el.child(div().text_size(11).line_height("15px").text_color(t.muted).child(description))).when(detail, (el) => el.child(div().text_size(10).text_color(t.dim).child(detail)))));
}
function permissionSelect(spec, t) {
	const textColor = spec.warn ? t.blocked : t.foreground;
	const prefix = spec.prefix ?? "";
	const trigger = h_flex().id(`${AGENT_SETTINGS__PERMISSION_ITEM_ID_PREFIX}${spec.id}`).h(28).px(10).gap(6).flex_none().items_center().rounded(6).border_1().border_color(spec.open ? t.ring : t.input).bg(t.raised).cursor_pointer().role("button").accessibility_label(`${spec.label}: choose permission`).tooltip("Choose how much this agent may do without asking").child(permissionIcon(spec.choice, textColor)).when(prefix, (el) => el.child(div().text_size(12).font_medium().text_color(t.muted).child(`${prefix} ·`))).child(div().text_size(12).font_medium().text_color(textColor).child(spec.label)).child(svg(PRODUCT_ASSET__CHEVRON_DOWN_ORCA_AGENT_SETTINGS_SVG).size(12).flex_none().text_color(t.muted));
	return Popover.new(`${AGENT_SETTINGS__PERMISSION_POPOVER_ID_PREFIX}${spec.id}`).open(spec.open).anchor("top_right").on_open_change((open, cx) => spec.onOpenChange(open, cx)).trigger(trigger).content(v_flex().w(spec.width ?? 320).p(4).gap(1).rounded(8).border_1().border_color(t.border).bg(t.popover).children(spec.items.map((item, index) => menuItem(spec.id, item, spec.active === index, t))));
}

export { agentPermissionItems, defaultPermissionItems, permissionRow, permissionSelect };
