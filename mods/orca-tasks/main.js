import { PRODUCT_ASSET__CHEVRON_LEFT_ORCA_AGENT_SETTINGS_SVG, PRODUCT_ASSET__CLAUDE_SVG, PRODUCT_ASSET__CLOCK_SVG, PRODUCT_ASSET__CODEX_ORCA_STATUS_BAR_SVG } from "./config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { TASKS__ADD_TASK_BUTTON_ID, TASKS__BACK_BUTTON_ID, TASKS__CANCEL_JSON_EDIT_BUTTON_ID, TASKS__DELETE_TASK_BUTTON_ID_PREFIX, TASKS__FIVE_HOUR_RESET_ROW_ID_PREFIX, TASKS__PAGE_CONTENT_ID, TASKS__PAGE_ROOT_ID, TASKS__RUN_TASK_BUTTON_ID_PREFIX, TASKS__SAVE_JSON_BUTTON_ID, TASKS__TASK_EDITOR_FORM_ID, TASKS__TASK_ITEM_ID_PREFIX, TASKS__TOGGLE_JSON_EDITOR_BUTTON_ID, TASKS__TOGGLE_TASK_ENABLED_SWITCH_ID_PREFIX } from "./tasks-ids.js";
import { AGENT } from "./agent-catalog.js";
import { LAYOUT__MAIN_CONTENT_ID, LAYOUT__TASKS_PAGE_ID, LAYOUT__TERMINAL_PAGE_ID } from "./layout-ids.js";
import { DialogButton } from "./dialog-button.js";
import { TASKS_VERSION } from "./tasks-storage.js";
import { IconButton } from "./icon-button.js";
import { addDefaultTask, editorFeedback, hasNoFiveHourLimit, removeTask, requestTaskRun, saveTaskMutation, saveTasksText, sharedConfig, sharedResets, sharedTaskState, sharedTasksError, sharedText, toggleTask } from "./tasks.js";
import { TASK_FIVE_HOUR_WINDOW, TASK_PROVIDERS, TASK_PROVIDER_LABELS, TASK_WINDOW_LABELS } from "./task-providers.js";
import { TASK__REFRESH_INTERVAL_MS } from "./task-policy.js";
import { TASKS__BACK_BUTTON_BORDER_RADIUS_PX, TASKS__BACK_BUTTON_SIZE_PX, TASKS__BACK_ICON_SIZE_PX, TASKS__BADGE_BORDER_RADIUS_PX, TASKS__BADGE_HEIGHT_PX, TASKS__BADGE_PX_PX, TASKS__BADGE_TEXT_SIZE_PX, TASKS__BANNER_BORDER_RADIUS_PX, TASKS__BANNER_PADDING_PX, TASKS__BANNER_TEXT_SIZE_PX, TASKS__BUTTON_HEIGHT_PX, TASKS__BUTTON_PX_PX, TASKS__BUTTON_TEXT_SIZE_PX, TASKS__CARD_ACTIONS_GAP_PX, TASKS__CARD_BORDER_RADIUS_PX, TASKS__CARD_GAP_PX, TASKS__CARD_MAX_WIDTH_PX, TASKS__CARD_PADDING_PX, TASKS__CARD_PB_PX, TASKS__CARD_PX_PX, TASKS__CARD_ROW_GAP_PX, TASKS__COMMAND_TEXT_SIZE_PX, TASKS__EDITOR_ACTIONS_GAP_PX, TASKS__EDITOR_BORDER_RADIUS_PX, TASKS__EDITOR_GAP_PX, TASKS__EDITOR_NOTE_TEXT_SIZE_PX, TASKS__EDITOR_PADDING_PX, TASKS__EDITOR_ROWS, TASKS__EDITOR_TEXT_SIZE_PX, TASKS__EDITOR_WRAPPER_BORDER_RADIUS_PX, TASKS__EDITOR_WRAPPER_PX_PX, TASKS__EDITOR_WRAPPER_PY_PX, TASKS__EMPTY_BORDER_RADIUS_PX, TASKS__EMPTY_PADDING_PX, TASKS__EMPTY_TEXT_SIZE_PX, TASKS__HEADER_GAP_PX, TASKS__HEADER_MAX_WIDTH_PX, TASKS__HEADER_PB_PX, TASKS__HEADER_PT_PX, TASKS__HEADER_PX_PX, TASKS__HEADER_TITLE_TEXT_SIZE_PX, TASKS__HEAD_ACTIONS_GAP_PX, TASKS__ICON_SIZE_PX, TASKS__INTRO_TEXT_SIZE_PX, TASKS__LAST_RUN_TEXT_SIZE_PX, TASKS__PAGE_TEXT_SIZE_PX, TASKS__RESET_GAP_PX, TASKS__RESET_PROVIDER_COL_W_PX, TASKS__RESET_ROWS_BORDER_RADIUS_PX, TASKS__RESET_ROWS_GAP_PX, TASKS__RESET_ROWS_PADDING_PX, TASKS__RESET_ROW_GAP_PX, TASKS__RESET_TEXT_SIZE_PX, TASKS__RESET_TIME_TEXT_SIZE_PX, TASKS__RESET_WINDOW_COL_W_PX, TASKS__ROW_DISABLED_OPACITY, TASKS__RUNNING_TEXT_SIZE_PX, TASKS__SAVED_TEXT_SIZE_PX, TASKS__SCHEDULE_TEXT_SIZE_PX, TASKS__SECTION_GAP_PX, TASKS__SECTION_HEAD_TEXT_SIZE_PX, TASKS__SUMMARY_GAP_PX, TASKS__SUMMARY_ROW_GAP_PX, TASKS__TASK_NAME_TEXT_SIZE_PX, TASKS__TASK_SECTION_GAP_PX, TASKS__TOGGLE_BORDER_RADIUS_PX, TASKS__TOGGLE_HEIGHT_PX, TASKS__TOGGLE_PX_PX, TASKS__TOGGLE_TEXT_SIZE_PX } from "./task-layout.js";
import { themeColor } from "./theme-color.js";
import { View, div, svg } from "gpui-kit";
import { Textarea, TextareaState, h_flex, v_flex } from "gpui-base";
import { layout, run, settings, theme } from "herdr";

const PROVIDERS = TASK_PROVIDERS;
const FIVE_HOUR = "h5";
const WINDOW_LABEL = TASK_WINDOW_LABELS;
const PROVIDER_LABEL = TASK_PROVIDER_LABELS;
const TASK_AGENT_LOGO_ICON_PATHS = {
	[AGENT.claude]: PRODUCT_ASSET__CLAUDE_SVG,
	[AGENT.codex]: PRODUCT_ASSET__CODEX_ORCA_STATUS_BAR_SVG
};
const CLOCK_ICON_PATH = PRODUCT_ASSET__CLOCK_SVG;
const DEFAULT_MONO_FONT = "JetBrains Mono";
const TRANSPARENT = "#00000000";
const NO_5H_LIMIT = "no 5h limit on this plan";
const NO_WINDOW = "no window reported";
const NO_NEXT_RUN = "no next run";
const NEVER_RAN = "Never ran.";
const PAUSED = "paused";
const NO_FIVE_HOUR_LIMIT_BADGE = "Disabled";
const NO_FIVE_HOUR_LIMIT_RUN = `Disabled: ${NO_5H_LIMIT}`;
const TURN_ON = "Turn on";
const TURN_OFF = "Turn off";
const EDIT_JSON = "Edit JSON";
const CLOSE_JSON = "Close JSON";
const NEW_TASK_NAME = "New task";
const WAITING = "Waiting for the task runner…";
const NO_TASKS = "No tasks. New task adds a disabled template; Edit JSON writes the file directly.";
const prop = (value, key) => value?.[key];
function windowLabel(window) {
	return Object.hasOwn(WINDOW_LABEL, window) ? WINDOW_LABEL[window] : String(window ?? "");
}
function providerLabel(provider) {
	return Object.hasOwn(PROVIDER_LABEL, provider) ? PROVIDER_LABEL[provider] : String(provider ?? "");
}
function describeTrigger(task) {
	const trigger = prop(task, "trigger") ?? {};
	if (prop(trigger, "type") === "daily") return `Every day at ${prop(trigger, "time")}`;
	if (prop(trigger, "type") === "reset") return `At ${providerLabel(prop(trigger, "provider"))} ${windowLabel(prop(trigger, "window"))} reset`;
	return "No trigger";
}
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;
function formatCountdown(ms) {
	const left = Math.round(Number(ms) / 1e3);
	if (!Number.isFinite(left) || left <= 0) return "now";
	if (left < SECONDS_PER_MINUTE) return `in ${left}s`;
	if (left < SECONDS_PER_HOUR) return `in ${Math.floor(left / SECONDS_PER_MINUTE)}m`;
	if (left < SECONDS_PER_DAY) return `in ${Math.floor(left / SECONDS_PER_HOUR)}h ${Math.floor(left % SECONDS_PER_HOUR / SECONDS_PER_MINUTE)}m`;
	return `in ${Math.floor(left / SECONDS_PER_DAY)}d ${Math.floor(left % SECONDS_PER_DAY / SECONDS_PER_HOUR)}h`;
}
function formatClock(ms) {
	const at = new Date(ms);
	return `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
}
function find(node, id) {
	if (node?.id === id) return node;
	for (const child of node?.children ?? []) {
		const found = find(child, id);
		if (found) return found;
	}
	return null;
}
function resetText(noFiveHourLimit, at, now) {
	if (noFiveHourLimit) return NO_5H_LIMIT;
	if (at) return `${formatClock(at)} · ${formatCountdown(at - now)}`;
	return NO_WINDOW;
}
function lastRunText(last) {
	if (!last) return NEVER_RAN;
	const outcome = last.code === 0 ? "ok" : `exit ${last.code}`;
	const note = last.note ? ` · ${last.note}` : "";
	const fails = last.code !== 0 && (last.fails ?? 0) >= 1 ? ` · ${last.fails}×` : "";
	return `Last ${formatClock(last.at)} · ${outcome}${note}${fails}`;
}
function lastRunColor(last, t) {
	if (!last) return t.dim;
	return last.code === 0 ? t.done : t.blocked;
}
function scheduleText(task, noFiveHourLimit, next) {
	if (noFiveHourLimit) return `${describeTrigger(task)} · ${NO_5H_LIMIT}`;
	if (!task.enabled) return `${describeTrigger(task)} · ${PAUSED}`;
	return `${describeTrigger(task)} · ${next ? formatCountdown(next - Date.now()) : NO_NEXT_RUN}`;
}
const taskText = (task) => Array.isArray(task.argv) ? task.argv.join(" ") : "";
function hasTaskAgentLogoIcon(agent) {
	return Object.hasOwn(TASK_AGENT_LOGO_ICON_PATHS, agent);
}
function tasksTheme() {
	const palette = theme();
	return {
		background: themeColor(palette.background),
		surface: themeColor(palette.surface),
		border: themeColor(palette.border),
		dim: themeColor(palette.dim),
		muted: themeColor(palette.muted),
		foreground: themeColor(palette.foreground),
		hover: themeColor(palette.hover),
		accent: themeColor(palette.accent),
		input: themeColor(palette.input),
		done: themeColor(palette.done),
		blocked: themeColor(palette.blocked),
		raised: themeColor(palette.raised),
		accent_foreground: themeColor(palette.accent_foreground)
	};
}
function monoFamily() {
	return settings()?.font_family ?? DEFAULT_MONO_FONT;
}
var Tasks = class extends View {
	timers = [];
	editing = false;
	editor = null;
	error = "";
	saved = false;
	init(_props, cx) {
		this.timers.push(cx.timer.every(TASK__REFRESH_INTERVAL_MS, (tickCx) => {
			if (find(layout(), "main-content")?.active === "tasks-page") tickCx.notify();
		}));
	}
	close() {
		for (const timer of this.timers) timer.cancel();
	}
	async apply(cx, mutate, options = {}) {
		this.error = "";
		this.saved = false;
		const outcome = await saveTaskMutation(mutate);
		if (outcome.status !== "saved") return this.fail(cx, outcome.error);
		this.saved = Boolean(options.saved);
		cx.notify();
	}
	fail(cx, message) {
		this.error = message;
		cx.notify();
	}
	toggle(cx, task) {
		return this.apply(cx, (config) => toggleTask(config, task.id));
	}
	remove(cx, task) {
		return this.apply(cx, (config) => removeTask(config, task.id));
	}
	add(cx) {
		const now = Date.now();
		return this.apply(cx, (config) => addDefaultTask(config, now), { saved: true });
	}
	runNow(cx, task) {
		requestTaskRun(task.id, Date.now());
		cx.notify();
	}
	openEditor(cx) {
		this.error = "";
		this.editor = TextareaState.new({
			value: sharedText(),
			rows: 8
		});
		this.editor.set_soft_wrap(false);
		this.editor.on("change", (_event, changeCx) => {
			this.saved = false;
			changeCx.notify();
		});
		this.editing = true;
		cx.notify();
	}
	closeEditor(cx) {
		this.editing = false;
		this.editor = null;
		this.error = "";
		cx.notify();
	}
	async saveEditor(cx) {
		const feedback = editorFeedback(await saveTasksText(this.editor?.value() ?? ""));
		this.error = feedback.error;
		if (feedback.saved) this.saved = true;
		cx.notify();
	}
	button(id, label, t, action, options = {}) {
		return DialogButton(id, label, {
			t,
			name: options.label ?? label,
			tooltip: options.label ?? label,
			h: options.height ?? 26,
			px: options.px ?? 9,
			size: options.size ?? 11,
			color: options.color ?? t.muted,
			border: options.border ?? t.border,
			hoverBg: t.hover,
			hoverFg: t.foreground,
			disabled: Boolean(options.disabled),
			onActivate: action
		});
	}
	taskEnabledSwitch(id, enabled, t, action) {
		const label = enabled ? TURN_OFF : TURN_ON;
		return div().id(id).h(20).px(7).flex_none().flex().items_center().rounded(10).cursor_pointer().bg(enabled ? t.accent : t.raised).text_color(enabled ? t.accent_foreground : t.muted).text_size(10).font_medium().role("switch").checked(enabled).accessibility_label(label).tooltip(label).on_click(action).child(enabled ? "On" : "Off");
	}
	taskNoFiveHourLimitBadge(t) {
		return div().h(20).px(7).flex_none().flex().items_center().rounded(10).border_1().border_color(t.border).text_size(10).text_color(t.dim).child(NO_FIVE_HOUR_LIMIT_BADGE);
	}
	taskAgentLogoIcon(agent, t) {
		return svg(TASK_AGENT_LOGO_ICON_PATHS[agent]).size(14).flex_none().text_color(t.muted);
	}
	taskScheduleIcon(t) {
		return svg(CLOCK_ICON_PATH).size(14).flex_none().text_color(t.muted);
	}
	sectionHead(title, t, note, extra) {
		return h_flex().w_full().items_center().gap(8).child(div().text_size(11).font_semibold().text_color(t.dim).child(title)).children(note ? [div().text_size(11).text_color(t.dim).child(note)] : []).child(div().flex_1()).children(extra ? [extra] : []);
	}
	render() {
		const t = tasksTheme();
		return v_flex().id(TASKS__PAGE_ROOT_ID).size_full().min_h(0).overflow_hidden().bg(t.background).text_size(12).child(this.pageHeader(t)).child(v_flex().id(TASKS__PAGE_CONTENT_ID).w_full().min_h(0).flex_1().overflow_y_scrollbar().child(v_flex().w_full().max_w(760).mx_auto().px(24).pb(24).gap(16).child(div().text_size(11).text_color(t.dim).child("Schedules run while Herdr is open. Times are local; the last run of each task is kept by Herdr.")).when(!this.editing, (el) => el.child(this.resetCard(t))).child(this.taskSection(t))));
	}
	pageHeader(t) {
		return h_flex().w_full().max_w(760).mx_auto().px(24).pt(20).pb(12).items_center().gap(8).child(IconButton(TASKS__BACK_BUTTON_ID, "Back to terminals", svg(PRODUCT_ASSET__CHEVRON_LEFT_ORCA_AGENT_SETTINGS_SVG).size(16), {
			t,
			size: 28,
			radius: 6,
			tooltip: "Back to terminals",
			onActivate: () => run(HERDR__COMMAND_ID.layoutSelect, {
				stack: LAYOUT__MAIN_CONTENT_ID,
				child: LAYOUT__TERMINAL_PAGE_ID
			})
		})).child(div().text_size(20).font_semibold().text_color(t.foreground).child("Task management")).child(div().flex_1()).child(this.button(TASKS__ADD_TASK_BUTTON_ID, NEW_TASK_NAME, t, (_event, eventCx) => eventCx.spawn((taskCx) => this.add(taskCx))));
	}
	tasksHead(t, count) {
		return this.sectionHead("TASKS", t, count, h_flex().items_center().gap(8).when(this.saved, (el) => el.child(div().text_size(11).text_color(t.done).child("Saved."))).child(this.button(TASKS__TOGGLE_JSON_EDITOR_BUTTON_ID, this.editing ? CLOSE_JSON : EDIT_JSON, t, (_event, eventCx) => this.editing ? this.closeEditor(eventCx) : this.openEditor(eventCx))));
	}
	errorBanner(t, error) {
		return div().w_full().p(10).rounded(8).border_1().border_color(t.blocked).text_size(11).text_color(t.blocked).child(error);
	}
	taskRows(t, tasks) {
		return tasks.length ? tasks.map((task) => this.taskCard(task, t)) : [div().p(16).rounded(8).border_1().border_color(t.border).border_dashed().text_size(12).text_color(t.muted).child(NO_TASKS)];
	}
	taskSection(t) {
		const config = sharedConfig();
		const error = this.error || sharedTasksError();
		const tasks = config?.tasks ?? [];
		return v_flex().w_full().gap(8).child(this.tasksHead(t, `${tasks.length}`)).when(error, (el) => el.child(this.errorBanner(t, error))).when(!config && !error, (el) => el.child(div().p(16).text_size(12).text_color(t.muted).child(WAITING))).children(this.editing ? [this.editorCard(t)] : this.taskRows(t, tasks));
	}
	resetCard(t) {
		const now = Date.now();
		const row = (provider) => {
			const entry = sharedResets()[provider] ?? {};
			const noFiveHourLimit = entry.metered5h === false;
			const at = typeof entry.h5 === "number" && entry.h5 > now ? entry.h5 : null;
			return h_flex().id(`${TASKS__FIVE_HOUR_RESET_ROW_ID_PREFIX}${provider}`).w_full().items_center().gap(8).child(div().w(64).flex_none().text_size(11).text_color(t.muted).child(providerLabel(provider))).child(div().w(52).flex_none().text_size(11).text_color(t.dim).child(windowLabel(FIVE_HOUR))).child(div().flex_1().min_w(0).text_size(11).text_color(at ? t.foreground : t.dim).child(resetText(noFiveHourLimit, at, now)));
		};
		return v_flex().w_full().gap(8).child(this.sectionHead("RESET WINDOWS", t, windowLabel(FIVE_HOUR), null)).child(v_flex().w_full().p(12).gap(6).rounded(8).border_1().border_color(t.border).bg(t.surface).children(PROVIDERS.map((provider) => row(provider))));
	}
	taskCard(task, t) {
		const live = sharedTaskState()[task.id] ?? {};
		const noFiveHourLimit = hasNoFiveHourLimit(task, sharedResets());
		const agent = String(task.agent);
		const icon = hasTaskAgentLogoIcon(agent) ? this.taskAgentLogoIcon(agent, t) : this.taskScheduleIcon(t);
		return v_flex().id(`${TASKS__TASK_ITEM_ID_PREFIX}${task.id}`).w_full().p(12).gap(6).rounded(8).border_1().border_color(live.running ? t.accent : t.border).bg(t.surface).opacity(noFiveHourLimit ? TASKS__ROW_DISABLED_OPACITY : 1).child(h_flex().w_full().items_center().gap(8).child(icon).child(this.taskSummary(task, t, live, noFiveHourLimit)).child(this.button(`${TASKS__RUN_TASK_BUTTON_ID_PREFIX}${task.id}`, live.running ? "…" : "Run", t, (_event, eventCx) => this.runNow(eventCx, task), {
			label: noFiveHourLimit ? NO_FIVE_HOUR_LIMIT_RUN : "Run now",
			disabled: noFiveHourLimit || live.running
		})).child(this.button(`${TASKS__DELETE_TASK_BUTTON_ID_PREFIX}${task.id}`, "Delete", t, (_event, eventCx) => eventCx.spawn((taskCx) => this.remove(taskCx, task)), {
			label: `Delete ${task.name}`,
			color: t.dim
		}))).child(div().text_size(11).text_color(lastRunColor(live.last ?? null, t)).truncate().child(lastRunText(live.last ?? null)));
	}
	taskSummary(task, t, live, noFiveHourLimit) {
		return v_flex().flex_1().min_w(0).gap(3).child(h_flex().items_center().gap(6).child(div().text_size(13).font_semibold().text_color(t.foreground).truncate().child(task.name)).when(noFiveHourLimit, (el) => el.child(this.taskNoFiveHourLimitBadge(t))).when(!noFiveHourLimit, (el) => el.child(this.taskEnabledSwitch(`${TASKS__TOGGLE_TASK_ENABLED_SWITCH_ID_PREFIX}${task.id}`, task.enabled, t, (_event, eventCx) => eventCx.spawn((taskCx) => this.toggle(taskCx, task))))).when(live.running, (el) => el.child(div().text_size(10).text_color(t.accent).child("running…")))).child(div().text_size(11).text_color(t.muted).child(scheduleText(task, noFiveHourLimit, live.nextAt ?? null))).child(div().text_size(11).text_color(t.dim).font_family(monoFamily()).truncate().child(taskText(task)));
	}
	editorCard(t) {
		return v_flex().id(TASKS__TASK_EDITOR_FORM_ID).w_full().gap(8).p(12).rounded(8).border_1().border_color(t.input).bg(t.background).child(div().text_size(11).text_color(t.dim).child(`tasks.json · a task needs id, name, argv and trigger (reset or daily). version ${1}.`)).child(div().w_full().rounded(6).border_1().border_color(t.input).bg(t.background).px(8).py(6).child(Textarea.new(this.editor).w_full().font_family(monoFamily()).text_size(11).text_color(t.foreground).bg(TRANSPARENT))).child(h_flex().w_full().gap(8).items_center().child(this.button(TASKS__SAVE_JSON_BUTTON_ID, "Save", t, (_event, eventCx) => eventCx.spawn((taskCx) => this.saveEditor(taskCx)), {
			border: t.accent,
			color: t.foreground
		})).child(this.button(TASKS__CANCEL_JSON_EDIT_BUTTON_ID, "Cancel", t, (_event, eventCx) => this.closeEditor(eventCx))).child(div().flex_1()));
	}
};

export { Tasks as default, describeTrigger, formatClock, formatCountdown, providerLabel, windowLabel };
