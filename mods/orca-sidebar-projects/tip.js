import { SIDEBAR_PROJECTS__TIP_ID_PREFIX } from "./sidebar-projects-ids.js";
import { div } from "gpui-kit";
import { HoverCard, v_flex } from "gpui-base";
import { keys, window } from "herdr";

                                     
function keyOf(action) {
	const k = keys().find((b) => b.action === action);
	if (!k?.keys.trim()) return "";
	const mac = window()?.platform === "macos";
	const names = mac ? {
		ctrl: "⌃",
		alt: "⌥",
		shift: "⇧",
		cmd: "⌘",
		fn: "fn"
	} : {
		ctrl: "Ctrl",
		alt: "Alt",
		shift: "Shift",
		cmd: "Super",
		fn: "Fn"
	};
	const alias = {
		secondary: mac ? "cmd" : "ctrl",
		super: "cmd",
		win: "cmd"
	};
	return k.keys.trim().split(/\s+/).map((stroke) => {
		const parts = stroke.split("-");
		let key = parts.pop() ?? "";
		if (key === "") {
			key = "-";
			parts.pop();
		}
		const held = new Set(parts.map((m) => alias[m.toLowerCase()] ?? m.toLowerCase()));
		if (/^[A-Z]$/.test(key)) held.add("shift");
		const label = key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1).toLowerCase();
		return [...Object.entries(names).filter(([modifier]) => held.has(modifier)).map(([, name]) => name), label].join(mac ? "" : "+");
	}).join(" ");
}
function tip({ hoveredTipId, t, id, label, trigger, action, hint, below, delay = 150 }) {
	const key = action ? keyOf(action) : "";
	return HoverCard.new(`${SIDEBAR_PROJECTS__TIP_ID_PREFIX}${id}`).anchor(below ? "top_center" : "bottom_center").open_delay(delay).close_delay(0).trigger(trigger).content(hoveredTipId !== id ? div() : v_flex().when(below, (el) => el.mt(4)).when(!below, (el) => el.mb(4)).px(8).py(4).rounded(6).border(1).border_color(t.border).bg(t.chrome).shadow_md().text_size(12).text_color(t.foreground).child(div().child(key ? `${label} (${key})` : label)).when(Boolean(hint), (el) => el.child(div().text_color(t.muted).child(hint ?? ""))));
}
function tipIcon(view, t, { id, triggerId = id, label, statusIcon, ...options }) {
	if (!label) return statusIcon;
	const lit = div().id(triggerId).flex_none().on_hover((on, cx) => {
		if (on) view.hoveredTipId = id;
		else if (view.hoveredTipId === id) view.hoveredTipId = null;
		cx.notify();
	}).child(statusIcon);
	return tip({
		hoveredTipId: view.hoveredTipId,
		t,
		id,
		label,
		trigger: lit,
		action: options.action,
		hint: options.hint,
		below: options.below,
		delay: options.delay
	});
}

export { tip, tipIcon };
