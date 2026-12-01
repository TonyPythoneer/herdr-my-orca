import { KEYBOARD__ENTER_KEY } from "./keyboard.js";
import { LEFT_SIDEBAR__TYPE_AHEAD_RESET_MS } from "./left-sidebar-focus.js";
import { div } from "gpui-kit";
import { setShared, shared } from "herdr";

                                       
const MODE = "t3-focus";
const POOL = 64;
const notify$1 = (view, cx) => {
	if (view.notify) view.notify(cx);
	else cx.notify();
};
function stopsInit(view, cx, kind) {
	view.fs = {
		handles:                 new Map(),
		free: Array.from({ length: POOL }, () => cx.focus_handle()),
		modal: kind === "modal",
		me: String(Math.random()),
		keyboard: false,
		watch: null,
		last: null,
		hold: null
	};
	if (kind === "entry" && shared(MODE)) setShared(MODE, null);
}
function handleOf(s, id) {
	let h = s.handles.get(id);
	if (!h) {
		const free = s.free.pop();
		if (free) {
			s.handles.set(id, free);
			h = free;
		}
	}
	return h;
}
function focusedStopId(view) {
	const s = view.fs;
	if (!s?.keyboard) return null;
	for (const [id, h] of s.handles) if (h.is_focused()) return id;
	return null;
}
function within(view, ids) {
	return ids.includes(focusedStopId(view));
}
function watch(view, cx) {
	const s = view.fs;
	if (s.watch) return;
	let lost = 0, seen = focusedStopId(view);
	s.watch = cx.timer.every(150, (tickCx) => {
		const id = focusedStopId(view);
		if (id !== seen) {
			seen = id;
			notify$1(view, tickCx);
		}
		if (id || s.hold?.()) {
			lost = 0;
			s.last = id ?? s.last;
			return;
		}
		if (++lost < 3) return;
		s.watch?.cancel();
		s.watch = null;
		s.keyboard = false;
		if (shared(MODE) === s.me) setShared(MODE, null);
		notify$1(view, tickCx);
	});
}
function enter(view, cx, first) {
	const s = view.fs;
	const h = handleOf(s, s.last ?? first);
	s.last = null;
	s.keyboard = true;
	setShared(MODE, s.me);
	h?.focus();
	watch(view, cx);
	notify$1(view, cx);
}
function focusRoot(view, el) {
	const s = view.fs;
	if (!s.modal && !shared(MODE)) {
		s.free.push(...s.handles.values());
		s.handles.clear();
		return el;
	}
	return el.on_key_up((e, cx) => {
		if (e.key !== "tab") return;
		s.keyboard = true;
		const id = focusedStopId(view);
		if (!id) {
			s.keyboard = false;
			return;
		}
		s.last = id;
		while (s.free.length < POOL / 4) s.free.push(cx.focus_handle());
		if (!s.modal) setShared(MODE, s.me);
		watch(view, cx);
		notify$1(view, cx);
	}).on_mouse_down("left", (_e, cx) => {
		s.keyboard = false;
		notify$1(view, cx);
	});
}
function stop(view, t, id, el, { radius = 6, enter: act, handle } = {}) {
	const s = view.fs;
	if (!s.modal && !shared(MODE)) return el;
	if (handle) s.handles.set(id, handle);
	const h = handleOf(s, id);
	if (!h) return el;
	return el.track_focus(h).tab_index(0).when(Boolean(act), (e) => e.on_key_down((k, cx) => {
		if (k.keystroke !== "enter" && k.keystroke !== "space" || !h.is_focused()) return;
		cx.stop_propagation();
		act?.();
		notify$1(view, cx);
	})).when(s.keyboard && h.is_focused(), (e) => e.relative().child(div().absolute().inset_0().rounded(radius).border(2).border_color(t.accent)));
}
function isTypeable(e) {
	return Boolean(e.key_char?.trim()) && !e.modifiers?.control && !e.modifiers?.platform && !e.modifiers?.alt;
}
function typedWord(view, char) {
	const now = Date.now();
	view.typed = now - (view.typedAt ?? -Infinity) < 750 ? (view.typed ?? "") + char.toLowerCase() : char.toLowerCase();
	view.typedAt = now;
	return view.typed;
}
function menuJump(view, e, labels, at) {
	if (e.key === "home") return 0;
	if (e.key === "end") return labels.length - 1;
	if (!isTypeable(e)) return -1;
	const typed = typedWord(view, e.key_char);
	const same = [...typed].every((c) => c === typed[0]), word = same ? typed[0] : typed;
	for (let i = 0; i < labels.length; i++) {
		const k = (Math.max(at + (same ? 1 : 0), 0) + i) % labels.length;
		if (labels[k].toLowerCase().startsWith(word)) return k;
	}
	return -1;
}

export { enter, focusRoot, focusedStopId, menuJump, stop, stopsInit, within };
