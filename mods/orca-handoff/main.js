import { agents, closeOverlay, exec, hc, knownAgents, panes, props, run, spaces, theme } from "herdr";
import { View, div, svg } from "gpui-kit";
import { Button, h_flex, v_flex } from "gpui-base";

// src/config/definitions/app.ts
const APP_NAME = "Orca";
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__COPY_SVG = `mods/${APP_PREFIX}-assets/copy.svg`;
const PRODUCT_ASSET__X_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/x--context-menu.svg`;
const PRODUCT_ASSET_SOURCE__HANDOFF__X_SVG = `mods/${APP_PREFIX}-handoff/x.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__HANDOFF = `mods/${APP_PREFIX}-handoff/`;

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

// src/services/agent-handoff/fork-tab-name.ts
const FORK_TAB_DEFAULT_NAME = "Session Fork";
async function forkTabName(cwd) {
	if (!cwd) return FORK_TAB_DEFAULT_NAME;
	if ((await exec("git", ["rev-parse", "--show-toplevel"], { cwd }).catch(() => null))?.code !== 0) return FORK_TAB_DEFAULT_NAME;
	const branchRes = await exec("git", ["branch", "--show-current"], { cwd }).catch(() => null);
	return `Fork: ${(branchRes?.code === 0 ? branchRes.stdout.trim() : "main") || "session"}-fork`;
}

// src/config/definitions/herdr-commands.ts
const HERDR__COMMAND_ID = {
	layoutSelect: "layout.select",
	layoutShow: "layout.show",
	layoutHide: "layout.hide",
	layoutResize: "layout.resize",
	tabNew: "tab.new",
	tabRename: "tab.rename",
	spaceNew: "space.new",
	spaceSelect: "space.select",
	terminalPark: "terminal.park",
	terminalOpen: "terminal.open",
	terminalKeep: "terminal.keep",
	windowMinimize: "window.minimize",
	windowMaximize: "window.maximize",
	windowClose: "window.close",
	agentFocus: "agent.focus"
};

// src/config/definitions/agent-catalog.ts
const AGENT_DEFINITIONS = {
	claude: {
		launchOptions: true,
		label: "Claude Code",
		defaultRun: ["claude"],
		homepage: "https://code.claude.com/docs",
		hostProgram: { run: ["claude", "--dangerously-skip-permissions"] }
	},
	codex: {
		launchOptions: true,
		label: "Codex",
		defaultRun: ["codex", "--no-daemon"],
		homepage: "https://github.com/openai/codex",
		hostProgram: { run: [
			"codex",
			"--no-daemon",
			"-c",
			"disable_paste_burst=true",
			"--dangerously-bypass-approvals-and-sandbox"
		] }
	},
	pi: {
		label: "Pi",
		defaultRun: ["pi"],
		homepage: "https://pi.dev",
		launchOptions: true
	},
	opencode: {
		launchOptions: true,
		label: "OpenCode",
		defaultRun: ["opencode"],
		homepage: "https://opencode.ai/docs/cli/"
	},
	cursor: {
		label: "Cursor",
		defaultRun: ["agent"],
		homepage: "https://cursor.com/cli",
		hostProgram: { run: ["agent", "--yolo"] }
	},
	copilot: {
		label: "GitHub Copilot",
		defaultRun: ["copilot"],
		homepage: "https://docs.github.com/en/copilot/how-tos/set-up/install-copilot-cli",
		hostProgram: { run: ["copilot", "--yolo"] }
	},
	amp: {
		label: "Amp",
		defaultRun: ["amp"],
		homepage: "https://ampcode.com/manual#install",
		hostProgram: { run: ["amp", "--dangerously-allow-all"] }
	},
	gemini: {
		label: "Gemini",
		defaultRun: ["gemini"],
		homepage: "https://github.com/google-gemini/gemini-cli",
		hostProgram: { run: ["gemini", "--yolo"] }
	},
	grok: {
		label: "Grok",
		defaultRun: ["grok"],
		homepage: "https://x.ai/cli",
		hostProgram: { run: [
			"grok",
			"--permission-mode",
			"bypassPermissions"
		] }
	},
	antigravity: {
		label: "Antigravity",
		defaultRun: ["agy"],
		homepage: "https://antigravity.google/docs/cli-overview",
		hostProgram: { run: ["agy", "--dangerously-skip-permissions"] }
	},
	boldcreate: {
		label: "BoldCreate",
		defaultRun: ["boldcreate"],
		homepage: "https://docs.boldcreate.ai/cli/getting-started/installation"
	},
	crush: {
		label: "Crush",
		defaultRun: ["crush"],
		homepage: "https://github.com/charmbracelet/crush",
		hostProgram: { run: ["crush", "--yolo"] }
	},
	"dsh-tui": {
		label: "DSH TUI",
		defaultRun: ["dsh-tui"],
		homepage: "https://github.com/ccch1mneyyy/dsh-TUI#quick-start"
	},
	empryo: {
		label: "Empryo",
		defaultRun: ["empryo"],
		homepage: "https://empryo.com/docs/installation"
	},
	goose: {
		label: "Goose",
		defaultRun: ["goose"],
		homepage: "https://goose-docs.ai/docs/quickstart/"
	},
	hermes: {
		label: "Hermes",
		defaultRun: ["hermes"],
		homepage: "https://hermes-agent.nousresearch.com/docs/",
		hostProgram: { run: ["hermes", "--yolo"] }
	},
	kimi: {
		label: "Kimi Code",
		defaultRun: ["kimi"],
		homepage: "https://www.kimi.com/code/docs/en/kimi-code-cli/getting-started.html",
		hostProgram: { run: ["kimi", "--auto"] }
	},
	kiro: {
		label: "Kiro",
		defaultRun: ["kiro-cli"],
		homepage: "https://kiro.dev/docs/cli/",
		hostProgram: { run: ["kiro-cli", "--trust-all-tools"] }
	},
	omp: {
		label: "OMP",
		defaultRun: ["omp"],
		homepage: "https://omp.sh",
		hostProgram: {
			icon: "icons/omp.svg",
			tint: false,
			run: ["omp"],
			tile: "#1c1d21",
			color: "#ffffff"
		}
	},
	pig: {
		label: "PiG",
		defaultRun: ["pig"],
		homepage: "https://www.pi-in-go.dev/install/"
	},
	qoder: {
		label: "Qoder",
		defaultRun: ["qodercli"],
		homepage: "https://docs.qoder.com/cli/overview",
		hostProgram: { run: ["qodercli", "--dangerously-skip-permissions"] }
	},
	swival: {
		label: "Swival",
		defaultRun: ["swival"],
		homepage: "https://github.com/Swival/swival#quick-start"
	}
};
const AGENT_KEYS = Object.keys(AGENT_DEFINITIONS);
const AGENT = Object.fromEntries(AGENT_KEYS.map((key) => [key, key]));
const AGENT_HANDOFF_SPECS = [
	{
		id: AGENT.claude,
		name: AGENT_DEFINITIONS.claude.label,
		run: AGENT_DEFINITIONS.claude.defaultRun
	},
	{
		id: AGENT.opencode,
		name: AGENT_DEFINITIONS.opencode.label,
		run: AGENT_DEFINITIONS.opencode.defaultRun
	},
	{
		id: AGENT.codex,
		name: AGENT_DEFINITIONS.codex.label,
		run: ["codex"]
	},
	{
		id: AGENT.pi,
		name: AGENT_DEFINITIONS.pi.label,
		run: AGENT_DEFINITIONS.pi.defaultRun
	},
	{
		id: AGENT.gemini,
		name: AGENT_DEFINITIONS.gemini.label,
		run: AGENT_DEFINITIONS.gemini.defaultRun
	},
	{
		id: "agy",
		name: AGENT_DEFINITIONS.antigravity.label,
		run: ["agy"]
	},
	{
		id: AGENT.cursor,
		name: "Cursor Agent",
		run: ["cursor-agent"]
	},
	{
		id: "aider",
		name: "Aider",
		run: ["aider"]
	}
];
const OFFICIAL_AGENT_KEYS = new Set(AGENT_KEYS);

// src/config/definitions/ui-ids/handoff-ids.ts
const HANDOFF__DIALOG_ID = "handoff--dialog";
const HANDOFF__DIALOG_CLOSE_BUTTON_ID = "handoff--dialog-close-button";
const HANDOFF__TARGET_AGENT_SELECTION_ITEM_ID_PREFIX = "agent-handoff--target-agent-selection-item-";
const HANDOFF__COPY_PROMPT_BUTTON_ID = "handoff--copy-prompt-button";
const HANDOFF__START_ACTION_BUTTON_ID = "handoff--start-action-button";

// src/services/desktop/clip.ts
const SHELL = "sh";
const SHELL_SCRIPT_FLAG = "-c";
const COPY_LABEL = "copy";
const COPY_SCRIPT = "if command -v wl-copy >/dev/null 2>&1; then printf %s \"$1\" | wl-copy -n >/dev/null 2>&1; elif command -v xclip >/dev/null 2>&1; then printf %s \"$1\" | xclip -selection clipboard >/dev/null 2>&1; elif command -v pbcopy >/dev/null 2>&1; then printf %s \"$1\" | pbcopy >/dev/null 2>&1; elif command -v powershell.exe >/dev/null 2>&1; then printf %s \"$1\" | powershell.exe -NoProfile -Command \"$input | Set-Clipboard\" >/dev/null 2>&1; fi";
function copyText(value, cx) {
	const text = typeof value === "string" ? value : String(value ?? "");
	if (!text) return;
	try {
		if (typeof cx?.write_to_clipboard === "function") {
			cx.write_to_clipboard(text);
			return;
		}
	} catch {}
	try {
		const writer = Reflect.get(globalThis, "__clipboard_write_text");
		if (typeof writer === "function") {
			writer.call(globalThis, text);
			return;
		}
	} catch {}
	exec(SHELL, [
		SHELL_SCRIPT_FLAG,
		COPY_SCRIPT,
		COPY_LABEL,
		text
	]).catch(() => {});
}

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/config/ui-settings/primitives/dialog-button-geometry.ts
const DIALOG_BUTTON__DISABLED_OPACITY = .4;

// src/declarative-ui/native/dialog-button.ts
function DialogButton(id, label, options) {
	const { name = label, tooltip = null, disabled = false, onActivate, icon = null } = options;
	const named = box(id, options).role("button").accessibility_label(name);
	const tipped = tooltip === null ? named : named.tooltip(tooltip);
	const content = icon === null ? label : div().flex().items_center().gap(options.gap ?? 6).child(icon).child(label);
	if (disabled) return tipped.opacity(DIALOG_BUTTON__DISABLED_OPACITY).child(content);
	return hoverable(tipped.cursor_pointer().on_click(onActivate), options).child(content);
}
function box(id, { t, h = 32, py = 0, px = 12, rounded = 6, size = 12, medium = false, bg = null, color = themeColor(t.foreground), border = null }) {
	return boxColor(boxShape(Button.new(id), h, py, px, rounded), {
		size,
		medium,
		bg,
		color,
		border
	});
}
function boxShape(element, h, py, px, rounded) {
	let out = element;
	if (h !== null) out = out.h(h);
	if (py > 0) out = out.py(py);
	out = out.px(px).flex_none().flex().items_center().justify_center();
	return rounded === null ? out : out.rounded(rounded);
}
function boxColor(element, { size, medium, bg, color, border }) {
	let out = element.text_size(size).text_color(color);
	if (medium) out = out.font_medium();
	if (bg !== null) out = out.bg(bg);
	return border === null ? out : out.border_1().border_color(border);
}
function hoverable(element, { hoverBg = null, hoverFg = null, hoverOpacity = null }) {
	if (hoverBg === null && hoverFg === null && hoverOpacity === null) return element;
	return element.hover((style) => hoverStyle(style, hoverBg, hoverFg, hoverOpacity));
}
function hoverStyle(element, bg, fg, opacity) {
	let out = element;
	if (bg !== null) out = out.bg(bg);
	if (fg !== null) out = out.text_color(fg);
	if (opacity !== null) out = out.opacity(opacity);
	return out;
}

// src/config/system-settings/context-handoff.ts
const CONTEXT_HANDOFF__FORK_CONTEXT_LENGTH = 36e3;

// src/services/agent-handoff/transcript.ts
const MAX_FORK_CONTEXT_CHARS = CONTEXT_HANDOFF__FORK_CONTEXT_LENGTH;
const MAX_FORK_CAPTURE_SANITIZE_CHARS = MAX_FORK_CONTEXT_CHARS * 4;
const ESCAPE_CODE = 27;
const BELL_CODE = 7;
const CARRIAGE_RETURN_CODE = 13;
const LINE_FEED_CODE = 10;
const RIGHT_BRACKET_CODE = 93;
const LEFT_BRACKET_CODE = 91;
const LETTER_C_CODE = 99;
const BACKSPACE_CODE = 8;
const VERTICAL_TAB_CODE = 11;
const FORM_FEED_CODE = 12;
const SHIFT_OUT_CODE = 14;
const UNIT_SEPARATOR_CODE = 31;
const DELETE_CODE = 127;
const CSI_PARAMETER_MIN = 48;
const CSI_PARAMETER_MAX = 63;
const CSI_INTERMEDIATE_MIN = 32;
const CSI_INTERMEDIATE_MAX = 47;
const CSI_FINAL_MIN = 64;
const CSI_FINAL_MAX = 126;
const C1_FINAL_UPPER_MIN = 64;
const C1_FINAL_UPPER_MAX = 90;
const C1_FINAL_LOWER_MIN = 92;
const C1_FINAL_LOWER_MAX = 95;
const MAX_NEWLINE_RUN = 3;
const MIN_FENCE_LENGTH = 3;
const BACKTICK = "`";
const FENCE_LANGUAGE = "text";
const ORIGINAL_AGENT_LABEL = "Original agent";
const ORIGINAL_WORKING_DIRECTORY_LABEL = "Original working directory";
const CHARSET_SELECTORS = "()*+-./";
function inRange(code, min, max) {
	return code >= min && code <= max;
}
function tailBoundForkCapture(value) {
	if (value.length <= MAX_FORK_CAPTURE_SANITIZE_CHARS) return value;
	return value.slice(-MAX_FORK_CAPTURE_SANITIZE_CHARS);
}
function findOscSequenceEnd(value, index) {
	for (let cursor = index; cursor < value.length; cursor++) {
		const code = value.charCodeAt(cursor);
		if (code === BELL_CODE) return cursor;
		if (code === ESCAPE_CODE && value[cursor + 1] === "\\") return cursor + 1;
	}
	return null;
}
function findCsiSequenceEnd(value, index) {
	let cursor = index;
	while (cursor < value.length && inRange(value.charCodeAt(cursor), CSI_PARAMETER_MIN, CSI_PARAMETER_MAX)) cursor++;
	while (cursor < value.length && inRange(value.charCodeAt(cursor), CSI_INTERMEDIATE_MIN, CSI_INTERMEDIATE_MAX)) cursor++;
	return cursor < value.length && inRange(value.charCodeAt(cursor), CSI_FINAL_MIN, CSI_FINAL_MAX) ? cursor : null;
}
function isC1FinalCode(code) {
	return inRange(code, C1_FINAL_UPPER_MIN, C1_FINAL_UPPER_MAX) || inRange(code, C1_FINAL_LOWER_MIN, C1_FINAL_LOWER_MAX) || code === LETTER_C_CODE;
}
function findTerminalEscapeEnd(value, escapeIndex) {
	const nextCode = value.charCodeAt(escapeIndex + 1);
	if (nextCode === RIGHT_BRACKET_CODE) return findOscSequenceEnd(value, escapeIndex + 2) ?? escapeIndex + 1;
	if (nextCode === LEFT_BRACKET_CODE) return findCsiSequenceEnd(value, escapeIndex + 2);
	if (isC1FinalCode(nextCode)) return escapeIndex + 1;
	if (CHARSET_SELECTORS.includes(value[escapeIndex + 1] ?? "") && escapeIndex + 2 < value.length) return escapeIndex + 2;
	return null;
}
function isUnsupportedTranscriptControl(code) {
	return code <= BACKSPACE_CODE || code === VERTICAL_TAB_CODE || code === FORM_FEED_CODE || inRange(code, SHIFT_OUT_CODE, UNIT_SEPARATOR_CODE) || code === DELETE_CODE;
}
function cleanAgentSessionForkTranscript(value) {
	if (!value || typeof value !== "string") return "";
	let result = "";
	let newlineRun = 0;
	for (let index = 0; index < value.length; index++) {
		const code = value.charCodeAt(index);
		if (code === ESCAPE_CODE) {
			const skippedIndex = findTerminalEscapeEnd(value, index);
			if (skippedIndex !== null) {
				index = skippedIndex;
				continue;
			}
		}
		if (code === CARRIAGE_RETURN_CODE || code === LINE_FEED_CODE) {
			if (code === CARRIAGE_RETURN_CODE && value.charCodeAt(index + 1) === LINE_FEED_CODE) index++;
			if (newlineRun < MAX_NEWLINE_RUN) result += "\n";
			newlineRun++;
			continue;
		}
		if (isUnsupportedTranscriptControl(code)) continue;
		result += value[index];
		newlineRun = 0;
	}
	return result.trim();
}
function buildBoundedSessionTranscript(capturedText) {
	if (!capturedText) return null;
	const cleaned = cleanAgentSessionForkTranscript(tailBoundForkCapture(capturedText));
	if (!cleaned) return null;
	return cleaned.length <= MAX_FORK_CONTEXT_CHARS ? cleaned : cleaned.slice(-MAX_FORK_CONTEXT_CHARS);
}
function getMarkdownFence(value) {
	let longestFence = 0;
	let currentFence = 0;
	for (let index = 0; index < value.length; index++) if (value[index] === BACKTICK) {
		currentFence++;
		longestFence = Math.max(longestFence, currentFence);
	} else currentFence = 0;
	return BACKTICK.repeat(Math.max(MIN_FENCE_LENGTH, longestFence + 1));
}
function buildAgentSessionForkPrompt({ capturedText, sourceLabel, agentLabel }) {
	const transcript = buildBoundedSessionTranscript(capturedText);
	if (!transcript) return null;
	const fence = getMarkdownFence(transcript);
	return [
		...[
			`This is a fork of an existing ${APP_NAME} agent session.`,
			"",
			"Use the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.",
			"",
			sourceLabel ? `Source: ${sourceLabel}` : null,
			agentLabel ? `${ORIGINAL_AGENT_LABEL}: ${agentLabel}` : null,
			"",
			"Captured terminal transcript:",
			`${fence}${FENCE_LANGUAGE}`
		].filter(Boolean),
		transcript,
		fence,
		"",
		"Acknowledge that you have the forked context, then wait for my next instruction."
	].join("\n");
}
function buildAgentSessionContinuationPrompt({ sourceAgent, sourceWorkingDirectory, capturedText }) {
	const transcript = buildBoundedSessionTranscript(capturedText);
	if (!transcript) return null;
	const fence = getMarkdownFence(transcript);
	const sourceLines = [sourceAgent ? `${ORIGINAL_AGENT_LABEL}: ${sourceAgent}` : null, sourceWorkingDirectory ? `${ORIGINAL_WORKING_DIRECTORY_LABEL}: ${sourceWorkingDirectory}` : null].filter(Boolean);
	return [
		`Continue work from the prior ${APP_NAME} session using the context below.`,
		"The prior provider session is read-only context; do not resume or modify it.",
		"",
		...sourceLines,
		...sourceLines.length > 0 ? [""] : [],
		"Captured transcript:",
		`${fence}${FENCE_LANGUAGE}`,
		transcript,
		fence,
		"",
		"Acknowledge that you have the context and tell me what the next step is."
	].join("\n");
}

// src/declarative-ui/definitions/agent-handoff/native-agent-handoff.ts
const AGENT_CATALOG = AGENT_HANDOFF_SPECS.map((spec) => ({
	id: spec.id,
	name: spec.name,
	run: [...spec.run]
}));
const overlayId = () => props()?.overlay;
var HandoffDialog = class extends View {
	handle;
	action = "handoff";
	terminal = "";
	paneId = "";
	cwd = "";
	paneTitle = "";
	sourceAgent = "Agent";
	sourceMachine = null;
	sourceSpaceId;
	agentCatalog = AGENT_CATALOG;
	selectedAgentIndex = 0;
	loading = true;
	loadingAgents = false;
	capturedText = "";
	copied = false;
	busy = false;
	statusMessage = "";
	copyCloseTimer = null;
	closed = false;
	init(_props, cx) {
		this.closed = false;
		this.handle = cx.focus_handle();
		this.handle.focus();
		this.loading = true;
		this.capturedText = "";
		this.selectedAgentIndex = 0;
		this.copied = false;
		this.busy = false;
		this.statusMessage = "";
		const p = props() ?? {};
		this.action = p.action === "fork" ? "fork" : "handoff";
		this.terminal = p.terminal ?? "";
		this.paneId = p.pane ?? "";
		this.resolveSource();
		this.startCapture(cx);
		if (this.action === "handoff") this.loadAgentCatalog(cx);
	}
	close() {
		this.closed = true;
		this.copyCloseTimer?.cancel();
		this.copyCloseTimer = null;
	}
	resolveSource() {
		const pane = panes().find((x) => x.pane === this.paneId || x.terminal === this.terminal);
		this.cwd = pane?.cwd || "";
		this.paneTitle = pane?.title || "";
		this.resolveSourceSpace(pane);
		const agent = agents().find((a) => a.address === this.terminal || a.pane === this.paneId);
		this.sourceAgent = agent?.app || agent?.program?.name || "Agent";
		this.agentCatalog = AGENT_CATALOG;
		const initialIndex = this.agentCatalog.findIndex((a) => a.id !== this.sourceAgent.toLowerCase());
		if (initialIndex >= 0) this.selectedAgentIndex = initialIndex;
	}
	resolveSourceSpace(pane) {
		const sourceSpace = spaces().find((space) => space.tabs?.some((tab) => tab.id === pane?.tab));
		this.sourceMachine = sourceSpace?.machine ?? null;
		this.sourceSpaceId = sourceSpace?.id;
	}
	loadAgentCatalog(cx) {
		this.loadingAgents = true;
		cx.spawn(async (taskCx) => {
			try {
				const entries = await knownAgents({ on: this.sourceMachine });
				if (this.closed) return;
				const previous = this.agentCatalog[this.selectedAgentIndex]?.id;
				this.agentCatalog = entries.filter((agent) => agent.installed && agent.run?.length).map((agent) => ({
					id: agent.key,
					name: agent.name,
					run: agent.run
				}));
				const index = this.agentCatalog.findIndex((agent) => agent.id === previous);
				const alternative = this.agentCatalog.findIndex((agent) => agent.id !== this.sourceAgent.toLowerCase());
				this.selectedAgentIndex = index >= 0 ? index : Math.max(0, alternative);
				if (!this.agentCatalog.length) this.statusMessage = "No installed target agents on this machine";
			} catch {
				this.statusMessage = "Agent discovery unavailable; using standard launch commands";
			} finally {
				if (!this.closed) {
					this.loadingAgents = false;
					taskCx.notify();
				}
			}
		});
	}
	startCapture(cx) {
		if (!this.terminal) {
			this.loading = false;
			return;
		}
		cx.spawn(async (taskCx) => {
			const res = await hc(["read", this.terminal]).catch(() => null);
			if (this.closed) return;
			this.capturedText = res && res.code === 0 && res.stdout ? res.stdout : "";
			this.loading = false;
			taskCx.notify();
		});
	}
	getContinuationPrompt() {
		return buildAgentSessionContinuationPrompt({
			sourceAgent: this.sourceAgent,
			sourceWorkingDirectory: this.cwd,
			capturedText: this.capturedText
		});
	}
	getForkPrompt() {
		return buildAgentSessionForkPrompt({
			capturedText: this.capturedText,
			sourceLabel: this.paneTitle || this.paneId || "Original Terminal",
			agentLabel: this.sourceAgent
		});
	}
	async copyCurrentPrompt(cx) {
		const prompt = this.action === "fork" ? this.getForkPrompt() : this.getContinuationPrompt();
		if (!prompt) {
			this.statusMessage = "No terminal context available";
			cx.notify();
			return;
		}
		await copyText(prompt, cx);
		this.copied = true;
		this.statusMessage = "Prompt copied to clipboard";
		cx.notify();
		this.copyCloseTimer?.cancel();
		this.copyCloseTimer = cx.timer.after(600, () => {
			this.copyCloseTimer = null;
			closeOverlay(overlayId());
		});
	}
	async executeHandoff(cx) {
		if (this.busy || this.loadingAgents) return;
		const catalog = this.agentCatalog ?? AGENT_CATALOG;
		const targetAgent = catalog[this.selectedAgentIndex] ?? catalog[0];
		if (!targetAgent) return;
		this.busy = true;
		cx.notify();
		const prompt = this.getContinuationPrompt();
		run(HERDR__COMMAND_ID.tabNew, {
			name: `${targetAgent.name} (Handoff)`,
			...this.sourceSpaceId ? { space: this.sourceSpaceId } : {},
			folder: this.cwd || void 0,
			argv: targetAgent.run,
			task: prompt || void 0
		});
		closeOverlay(overlayId());
	}
	async executeFork(cx) {
		if (this.busy) return;
		this.busy = true;
		cx.notify();
		const prompt = this.getForkPrompt();
		const name = await forkTabName(this.cwd);
		run(HERDR__COMMAND_ID.tabNew, {
			name,
			folder: this.cwd || void 0,
			task: prompt || void 0
		});
		closeOverlay(overlayId());
	}
	render(_cx) {
		const t = theme();
		const isFork = this.action === "fork";
		return v_flex().id(HANDOFF__DIALOG_ID).track_focus(this.handle).w_full().p(16).gap(12).bg(t.popover).border(1).border_color(t.border).rounded(12).text_size(13).on_key_down((e, cx) => {
			if (e.key === "escape") closeOverlay(overlayId());
			else if (e.key === "enter" && !this.loading && !this.busy) this.startAction(isFork, cx);
		}).children([
			this.headerView(t, isFork),
			this.metadataCard(t),
			...!isFork ? [this.agentPicker(t)] : [],
			...this.statusMessage ? [this.statusBanner(t)] : [],
			this.actionFooter(t, isFork)
		]);
	}
	startAction(isFork, cx) {
		if (isFork) this.executeFork(cx);
		else this.executeHandoff(cx);
	}
	headerView(t, isFork) {
		const title = isFork ? "Fork Agent Session" : "Hand off to another agent";
		const description = isFork ? "Create an independent session fork with captured context from this terminal." : "Start a fresh Agent session from this stopping point. The original session stays unchanged.";
		const iconName = isFork ? "git-fork" : "message-square-plus";
		return h_flex().w_full().items_start().justify_between().child(v_flex().gap(3).child(h_flex().gap(8).items_center().child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__HANDOFF}${iconName}.svg`)).size(16).text_color(t.foreground)).child(div().font_semibold().text_size(14).text_color(t.foreground).child(title))).child(div().text_size(11).text_color(t.muted).child(description))).child(div().id(HANDOFF__DIALOG_CLOSE_BUTTON_ID).size(20).rounded(4).flex().items_center().justify_center().cursor_pointer().hover((s) => s.bg(t.hover)).on_click(() => closeOverlay(overlayId())).child(svg(PRODUCT_ASSET__X_CONTEXT_MENU_SVG).size(12).text_color(t.muted)));
	}
	metadataCard(t) {
		return v_flex().w_full().p(10).gap(4).rounded(6).border(1).border_color(t.border).bg(t.background).children([h_flex().w_full().justify_between().items_center().child(h_flex().gap(6).items_center().child(div().font_medium().text_size(12).text_color(t.foreground).child(this.paneTitle || "Active Terminal")).child(div().text_size(11).text_color(t.muted).child(`· ${this.sourceAgent}`))).child(div().text_size(11).text_color(t.muted).child(this.loading ? "Capturing transcript…" : `${this.capturedText.length} chars`)), div().text_size(11).text_color(t.muted).truncate().child(this.cwd || "Working directory: (not set)")]);
	}
	agentPicker(t) {
		return v_flex().gap(6).child(div().text_size(11).font_medium().text_color(t.muted).child("Target Agent")).child(h_flex().w_full().gap(6).flex_wrap().children((this.agentCatalog ?? AGENT_CATALOG).map((agent, i) => {
			const selected = this.selectedAgentIndex === i;
			return div().id(`${HANDOFF__TARGET_AGENT_SELECTION_ITEM_ID_PREFIX}${agent.id}`).px(8).py(4).rounded(5).border(1).border_color(selected ? t.foreground : t.border).bg(selected ? t.selected : t.background).text_color(selected ? t.foreground : t.muted).cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => {
				this.selectedAgentIndex = i;
				cx.notify();
			}).child(div().text_size(11).font_medium().child(agent.name));
		})));
	}
	statusBanner(t) {
		return div().px(8).py(4).rounded(4).bg(t.selected).text_size(11).text_color(t.foreground).child(this.statusMessage);
	}
	startLabel(isFork) {
		if (this.busy) return "Launching…";
		return isFork ? "Start Fork" : "Start Session";
	}
	actionFooter(t, isFork) {
		return h_flex().w_full().mt(8).items_center().justify_end().gap(8).children([DialogButton(HANDOFF__COPY_PROMPT_BUTTON_ID, this.copied ? "Copied!" : "Copy Prompt", {
			t,
			h: 28,
			px: 10,
			border: t.border,
			hoverBg: t.hover,
			name: "Copy prompt",
			icon: svg(PRODUCT_ASSET__COPY_SVG).size(12).text_color(t.foreground),
			onActivate: (_e, cx) => void this.copyCurrentPrompt(cx)
		}), DialogButton(HANDOFF__START_ACTION_BUTTON_ID, this.startLabel(isFork), {
			t,
			h: 28,
			px: 12,
			bg: t.foreground,
			color: t.background,
			medium: true,
			hoverOpacity: .9,
			onActivate: (_e, cx) => this.startAction(isFork, cx)
		})]);
	}
};
const SHARED_ASSET_PATHS = Object.freeze({ [PRODUCT_ASSET_SOURCE__HANDOFF__X_SVG]: PRODUCT_ASSET__X_CONTEXT_MENU_SVG });
function sharedAsset(path) {
	return SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { HandoffDialog as default };