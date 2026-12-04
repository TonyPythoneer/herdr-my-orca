import { View, div, image, svg } from "gpui-kit";
import { Input, InputState, h_flex, v_flex } from "gpui-base";
import { agents, exec, layout, props, run, shared, spaces, theme } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG = `mods/${APP_PREFIX}-assets/agent-working-spinner.svg`;
const PRODUCT_ASSET__ARCHIVE_RESTORE_SVG = `mods/${APP_PREFIX}-assets/archive-restore.svg`;
const PRODUCT_ASSET__CIRCLE_CHECK_SVG = `mods/${APP_PREFIX}-assets/circle-check.svg`;
const PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG = `mods/${APP_PREFIX}-assets/message-circle-question.svg`;
const PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG = `mods/${APP_PREFIX}-assets/search--right-sidebar-agents.svg`;
const PRODUCT_ASSET__X_FILES_SVG = `mods/${APP_PREFIX}-assets/x--files.svg`;

// src/config/definitions/ui-ids/agent-sessions-ids.ts
const AGENT_SESSIONS__SEARCH_CLEAR_BUTTON_ID = "agent-sessions--search-clear-button";
const AGENT_SESSIONS__ROOT_ID = "agent-sessions--root";
const AGENT_SESSIONS__LIVE_AGENTS_LIST_ID = "agent-sessions--live-agents-list";
const AGENT_SESSIONS__LIVE_AGENT_ID_PREFIX = "agent-sessions--live-agent-item-";
const AGENT_SESSIONS__SESSION_HISTORY_ID_PREFIX = "agent-sessions--session-history-item-";
const AGENT_SESSIONS__SCOPE_TOGGLE_ID_PREFIX = "agent-sessions--scope-toggle-";

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/config/definitions/layout-ids.ts
const LAYOUT__RIGHT_SIDEBAR_ID = "right-sidebar";

// src/declarative-ui/definitions/right-sidebar/right-sidebar-motion.ts
const RIGHT_SIDEBAR_OPEN_KEY = "right-sidebar.openPx";
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const CONTENT_OVERLAY_FADE_START = .15;
const CONTENT_OVERLAY_FADE_SPAN = .85;
const STABILIZED_TOLERANCE_PX = .5;
const MAX_ALPHA = 255;
const ALPHA_HEX_DIGITS = 2;
function find(node, id) {
	if (node?.id === id) return node;
	for (const child of node?.children ?? []) {
		const result = find(child, id);
		if (result) return result;
	}
	return null;
}
function contentOverlayAlpha(k) {
	const cover = Math.max(0, Math.min(1, 1 - (k - CONTENT_OVERLAY_FADE_START) / CONTENT_OVERLAY_FADE_SPAN));
	return Math.round(cover * MAX_ALPHA).toString(16).padStart(ALPHA_HEX_DIGITS, "0");
}
function contentOverlayColor(surface, alpha) {
	return HEX_COLOR.test(surface) ? `${surface}${alpha}` : surface;
}
function rightSidebarFrame(inner) {
	if (props()?.overlay) return inner;
	const open = shared(RIGHT_SIDEBAR_OPEN_KEY);
	const px = find(layout(), LAYOUT__RIGHT_SIDEBAR_ID)?.size?.px;
	if (!(open > 0) || !(px > 0) || px >= open - STABILIZED_TOLERANCE_PX) return inner;
	const k = px / open;
	return div().size_full().overflow_hidden().relative().child(div().w(open).h_full().relative().left(px - open + (1 - k) * 28).child(inner)).child(div().absolute().top(0).left(0).right(0).bottom(0).bg(contentOverlayColor(themeColor(theme().surface), contentOverlayAlpha(k))));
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

// src/config/system-settings/session-history.ts
const SESSION_HISTORY__SCAN_TIMEOUT_MS = 15e3;
const SESSION_HISTORY__RESCAN_INTERVAL_MS = 6e4;
const SESSION_HISTORY__REPAINT_INTERVAL_MS = 1e3;
const SESSION_HISTORY__HEAD_BYTES = 65536;
const SESSION_HISTORY__TAIL_BYTES = 16384;
const SESSION_HISTORY__PROJECT_SCOPE_CACHE_STORAGE_KEY = "git.cache.v2";

// src/services/agent-sessions/omp-session-history.ts
const ROLE$1 = {
	user: "user",
	assistant: "assistant"
};
const TITLE_SOURCE = {
	user: "user",
	auto: "auto"
};
const RECORD = {
	session: "session",
	sessionInfo: "session_info",
	title: "title",
	titleChange: "title_change",
	message: "message",
	modelChange: "model_change"
};
const OMP_LABEL$1 = "OMP";
function resumeOmpSession(session) {
	const args = { argv: [AGENT.omp, "--resume=" + session.path] };
	if (session.cwd) args.folder = session.cwd;
	run(HERDR__COMMAND_ID.terminalOpen, args);
}
const OMP_LIST = `
root="\${OMP_CODING_AGENT_DIR:-\${PI_CODING_AGENT_DIR:-$HOME/.omp/agent}}"
case "$root" in */sessions) ;; *) root="$root/sessions" ;; esac
if stat -L -c '%y' "$root" >/dev/null 2>&1; then
  stat_option=-c; format='%d:%i:%s:%y:%z'
else
  stat_option=-f; format='%d:%i:%z:%.9Fm:%.9Fc'
fi
paths=$(ls -1t "$root"/*/*.jsonl 2>/dev/null | head -n ${12})
[ -n "$paths" ] || exit 0
while IFS= read -r path; do set -- "$@" "$path"; done <<EOF
$paths
EOF
versions=$(stat -L "$stat_option" "$format" "$@" 2>/dev/null) || versions=
for path do
  IFS= read -r version || version=
  printf '%s\\0%s\\0' "$path" "$version"
done <<EOF
$versions
EOF
`;
const OMP_READ = `head -c ${SESSION_HISTORY__HEAD_BYTES} "$1"; printf "\\n"; tail -c ${SESSION_HISTORY__TAIL_BYTES} "$1" | tail -n 2`;
function sessionIdFromFileName(fileName) {
	const name = fileName.replace(/\.jsonl$/, "");
	const match = name.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
	return match ? match[0] : name;
}
function partText(part) {
	if (typeof part === "string") return part;
	if (part === null || typeof part !== "object" && typeof part !== "function") return "";
	return "text" in part && typeof part.text === "string" ? part.text : "";
}
function messageText(content) {
	if (typeof content === "string") return content.trim();
	if (!Array.isArray(content)) return "";
	return content.map(partText).join(" ").trim();
}
const TITLE_RECORD_TYPES = /* @__PURE__ */ new Set([
	RECORD.session,
	RECORD.sessionInfo,
	RECORD.title,
	RECORD.titleChange
]);
function titleSourceOf(record) {
	if (record.type === RECORD.sessionInfo) return TITLE_SOURCE.user;
	const raw = record.source ?? record.titleSource;
	if (raw === void 0) return TITLE_SOURCE.auto;
	return raw === TITLE_SOURCE.user || raw === TITLE_SOURCE.auto ? raw : null;
}
function titleCandidate(record) {
	if (!TITLE_RECORD_TYPES.has(record.type ?? "")) return null;
	if (record.type === RECORD.title && record.v !== 1) return null;
	const value = String((record.type === RECORD.sessionInfo ? record.name : record.title) ?? "").trim();
	const source = titleSourceOf(record);
	if (!value || source === null) return null;
	const stamp = record.type === RECORD.title ? record.updatedAt : record.timestamp;
	const parsed = stamp ? Date.parse(stamp) : NaN;
	return {
		title: value,
		source,
		at: Number.isFinite(parsed) ? parsed : null
	};
}
function foldTitle(current, record) {
	const next = titleCandidate(record);
	if (!next) return current;
	if (current?.source === TITLE_SOURCE.user && next.source !== TITLE_SOURCE.user) return current;
	if (current?.source === next.source && current.at !== null && next.at !== null && next.at < current.at) return current;
	return next;
}
function foldTimeline(acc, timestamp) {
	const parsed = timestamp ? Date.parse(timestamp) : NaN;
	if (!Number.isFinite(parsed)) return;
	if (acc.createdAt === null || parsed < acc.createdAt) acc.createdAt = parsed;
	if (acc.updatedAt === null || parsed > acc.updatedAt) acc.updatedAt = parsed;
}
function foldSessionRecord(acc, record) {
	if (typeof record.id === "string" && record.id.trim()) acc.sessionId = record.id.trim();
	if (acc.cwd === null && typeof record.cwd === "string" && record.cwd.trim()) acc.cwd = record.cwd.trim();
}
function foldMessage(acc, message) {
	const role = message.role;
	if (role !== ROLE$1.user && role !== ROLE$1.assistant) return;
	const text = messageText(message.content);
	if (role === ROLE$1.user) acc.firstUserMessageTitle ??= text;
	else acc.model = message.model || acc.model;
	if (text) acc.preview = {
		role,
		text
	};
}
function foldRecord(acc, record) {
	foldTimeline(acc, record.timestamp);
	acc.named = foldTitle(acc.named, record);
	if (record.type === RECORD.session) foldSessionRecord(acc, record);
	else if (record.type === RECORD.modelChange) acc.model = record.modelId || record.model || acc.model;
	else if (record.type === RECORD.message && record.message) foldMessage(acc, record.message);
}
function parseRecordLine(line) {
	if (line.charAt(0) !== "{") return null;
	try {
		const record = JSON.parse(line);
		return record && typeof record === "object" ? record : null;
	} catch {
		return null;
	}
}
function parseOmpSession(path, content) {
	const acc = {
		sessionId: sessionIdFromFileName(path.slice(path.lastIndexOf("/") + 1)),
		cwd: null,
		named: null,
		model: null,
		createdAt: null,
		updatedAt: null,
		firstUserMessageTitle: null,
		preview: null
	};
	for (const line of content.split("\n")) {
		const record = parseRecordLine(line);
		if (record) foldRecord(acc, record);
	}
	return {
		id: acc.sessionId,
		path,
		cwd: acc.cwd,
		title: acc.named?.title || acc.firstUserMessageTitle || `${OMP_LABEL$1} ${acc.sessionId.slice(0, 8)}`,
		model: typeof acc.model === "string" ? acc.model : null,
		updatedAt: acc.updatedAt ?? acc.createdAt,
		preview: acc.preview
	};
}
async function scanSessionHistory(cache) {
	const listing = await exec("sh", ["-c", OMP_LIST], { timeout: SESSION_HISTORY__SCAN_TIMEOUT_MS });
	if (listing.code !== 0) throw new Error("Failed to list OMP session history");
	const entries = listing.stdout.split("\0");
	const listed = /* @__PURE__ */ new Map();
	for (let index = 0; index + 2 < entries.length; index += 2) if (entries[index]) listed.set(entries[index], entries[index + 1]);
	for (const path of cache.keys()) if (!listed.has(path)) cache.delete(path);
	return (await Promise.all([...listed].map(async ([path, version]) => {
		const cached = version ? cache.get(path) : void 0;
		if (cached?.version === version) return cached.session;
		try {
			const read = await exec("sh", [
				"-c",
				OMP_READ,
				"read",
				path
			], { timeout: SESSION_HISTORY__SCAN_TIMEOUT_MS });
			if (read.code === 0) {
				const session = parseOmpSession(path, read.stdout);
				if (version) cache.set(path, {
					version,
					session
				});
				return session;
			}
		} catch {}
		return parseOmpSession(path, "");
	}))).sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0));
}

// src/services/agent-sessions/live-agent-discovery.ts
function focusLiveAgent(address) {
	run(HERDR__COMMAND_ID.agentFocus, { terminal: address });
}
function discoverLiveAgents() {
	return agents() ?? [];
}
function discoverSpaces() {
	return spaces() ?? [];
}
function liveAgents(all, scope, activeSpace, allSpaces, isSameProject) {
	if (scope === "workspace" && activeSpace) return all.filter((agent) => agent.space === activeSpace.id);
	if (scope === "project") return all.filter((agent) => isSameProject(allSpaces.find((space) => space.id === agent.space)));
	return all;
}

// src/services/agent-sessions/session-scope.ts
const SCOPE = {
	workspace: "workspace",
	project: "project",
	all: "all"
};
function inFolder(root, path) {
	return Boolean(root && path && (path === root || path.startsWith(root + "/") || root.startsWith(path + "/")));
}
function gitCache() {
	try {
		return JSON.parse(localStorage.getItem("git.cache.v2") ?? "{}") ?? {};
	} catch {
		return {};
	}
}
function addRepoPaths(paths, cache, repo) {
	if (!repo) return;
	for (const g of Object.values(cache)) {
		if (g?.repo !== repo) continue;
		if (g.top) paths.add(g.top);
		for (const wt of g.worktrees ?? []) if (wt.path) paths.add(wt.path);
	}
}
function findActiveGit(cache, activeSpace, projectFolder) {
	return cache[JSON.stringify([activeSpace.machine ?? null, projectFolder])] ?? Object.values(cache).find((g) => g?.top === projectFolder || (g?.worktrees ?? []).some((wt) => wt.path === projectFolder)) ?? null;
}
function resolveProjectScope(activeSpace, sp) {
	if (!activeSpace) return {
		projectFolder: null,
		projectPaths: /* @__PURE__ */ new Set(),
		isSameProject: () => false
	};
	const projectFolder = activeSpace.folder ?? null;
	const cache = gitCache();
	const activeRepo = findActiveGit(cache, activeSpace, projectFolder)?.repo ?? null;
	const projectPaths = /* @__PURE__ */ new Set();
	if (projectFolder) projectPaths.add(projectFolder);
	addRepoPaths(projectPaths, cache, activeRepo);
	const sharesRepo = (space) => cache[JSON.stringify([space.machine ?? null, space.folder])]?.repo === activeRepo || Boolean(space.folder && projectPaths.has(space.folder));
	const isSameProject = (space) => {
		if (!space) return false;
		if (space.id === activeSpace.id) return true;
		if (activeRepo && sharesRepo(space)) return true;
		return Boolean(projectFolder && space.folder && inFolder(projectFolder, space.folder));
	};
	for (const s of sp) if (s.folder && isSameProject(s)) projectPaths.add(s.folder);
	return {
		projectFolder,
		projectPaths,
		isSameProject
	};
}
function effectiveScopeOf(scope, workspaceAvailable, projectAvailable) {
	if (scope === SCOPE.workspace && !workspaceAvailable) return projectAvailable ? SCOPE.project : SCOPE.all;
	if (scope === SCOPE.project && !projectAvailable) return SCOPE.all;
	return scope;
}
function scopedHistory(history, scope, activeSpace, projectPaths) {
	if (scope === SCOPE.workspace && activeSpace?.folder) return history.filter((s) => inFolder(activeSpace.folder, s.cwd));
	if (scope === SCOPE.project && projectPaths) {
		const paths = [...projectPaths];
		return history.filter((s) => s.cwd && paths.some((p) => inFolder(p, s.cwd)));
	}
	return history;
}
function searchedHistory(history, query) {
	if (!query) return history;
	return history.filter((s) => [
		s.title,
		s.cwd || "",
		s.model || "",
		AGENT.omp
	].some((value) => value.toLowerCase().includes(query)));
}

// src/config/ui-settings/right-sidebar-agents-layout.ts
const RIGHT_SIDEBAR_AGENTS__STATUS_ICON_SIZE_PX = 10;
const RIGHT_SIDEBAR_AGENTS__IDLE_DOT_SIZE_PX = 6;
const RIGHT_SIDEBAR_AGENTS__ROW_TITLE_FONT_SIZE_PX = 13;
const RIGHT_SIDEBAR_AGENTS__ROW_TITLE_LINE_HEIGHT_PX = 20;
const RIGHT_SIDEBAR_AGENTS__AGENT_META_MARGIN_TOP_PX = 4;
const RIGHT_SIDEBAR_AGENTS__AGENT_META_GAP_PX = 6;
const RIGHT_SIDEBAR_AGENTS__META_FONT_SIZE_PX = 11;
const RIGHT_SIDEBAR_AGENTS__META_LINE_HEIGHT_PX = 16;
const RIGHT_SIDEBAR_AGENTS__PROGRAM_ICON_FRAME_SIZE_PX = 16;
const RIGHT_SIDEBAR_AGENTS__PROGRAM_ICON_SIZE_PX = 14;
const RIGHT_SIDEBAR_AGENTS__PREVIEW_MARGIN_TOP_PX = 2;
const RIGHT_SIDEBAR_AGENTS__PREVIEW_FONT_SIZE_PX = 12;
const RIGHT_SIDEBAR_AGENTS__PREVIEW_LINE_HEIGHT_PX = 16;
const RIGHT_SIDEBAR_AGENTS__COUNT_BAR_HEIGHT_PX = 32;
const RIGHT_SIDEBAR_AGENTS__COUNT_BAR_PADDING_LEFT_PX = 12;
const RIGHT_SIDEBAR_AGENTS__COUNT_BAR_PADDING_RIGHT_PX = 6;
const RIGHT_SIDEBAR_AGENTS__COUNT_FONT_SIZE_PX = 12;
const RIGHT_SIDEBAR_AGENTS__ROW_PADDING_X_PX = 12;
const RIGHT_SIDEBAR_AGENTS__ROW_PADDING_Y_PX = 8;
const RIGHT_SIDEBAR_AGENTS__ROW_GAP_PX = 6;
const RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_HEIGHT_PX = 32;
const RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_GAP_PX = 6;
const RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_PADDING_X_PX = 12;
const RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_PADDING_X_PX = 6;
const RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_PADDING_Y_PX = 2;
const RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_RADIUS_PX = 4;
const RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_FONT_SIZE_PX = 11;
const RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_HEIGHT_PX = 24;
const RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_RADIUS_PX = 4;
const RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_PADDING_X_PX = 6;
const RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_FONT_SIZE_PX = 11;
const RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_GROUP_PADDING_PX = 2;
const RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_GROUP_GAP_PX = 2;
const RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_GROUP_RADIUS_PX = 6;
const RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_HEIGHT_PX = 30;
const RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_PADDING_X_PX = 8;
const RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_GAP_PX = 6;
const RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_RADIUS_PX = 6;
const RIGHT_SIDEBAR_AGENTS__SEARCH_ICON_SIZE_PX = 13;
const RIGHT_SIDEBAR_AGENTS__SEARCH_INPUT_FONT_SIZE_PX = 12;
const RIGHT_SIDEBAR_AGENTS__SEARCH_CLEAR_BUTTON_SIZE_PX = 18;
const RIGHT_SIDEBAR_AGENTS__SEARCH_CLEAR_BUTTON_RADIUS_PX = 4;
const RIGHT_SIDEBAR_AGENTS__CLEAR_ICON_SIZE_PX = 12;
const RIGHT_SIDEBAR_AGENTS__CONTROLS_PADDING_X_PX = 10;
const RIGHT_SIDEBAR_AGENTS__CONTROLS_PADDING_Y_PX = 8;
const RIGHT_SIDEBAR_AGENTS__CONTROLS_GAP_PX = 8;
const RIGHT_SIDEBAR_AGENTS__CONTROLS_TITLE_FONT_SIZE_PX = 12;
const RIGHT_SIDEBAR_AGENTS__CONTROLS_DESCRIPTION_FONT_SIZE_PX = 11;
const RIGHT_SIDEBAR_AGENTS__EMPTY_STATE_PADDING_X_PX = 16;
const RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_MARGIN_BOTTOM_PX = 12;
const RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_SIZE_PX = 28;
const RIGHT_SIDEBAR_AGENTS__EMPTY_TITLE_FONT_SIZE_PX = 14;
const RIGHT_SIDEBAR_AGENTS__LOADING_PADDING_X_PX = 12;
const RIGHT_SIDEBAR_AGENTS__LOADING_PADDING_Y_PX = 12;
const RIGHT_SIDEBAR_AGENTS__LOADING_GAP_PX = 6;
const RIGHT_SIDEBAR_AGENTS__LOADING_FONT_SIZE_PX = 11;
const RIGHT_SIDEBAR_AGENTS__LOADING_ICON_SIZE_PX = 14;
const RIGHT_SIDEBAR_AGENTS__ERROR_PADDING_X_PX = 12;
const RIGHT_SIDEBAR_AGENTS__ERROR_PADDING_Y_PX = 8;
const RIGHT_SIDEBAR_AGENTS__ERROR_FONT_SIZE_PX = 11;
const RIGHT_SIDEBAR_AGENTS__NO_LIVE_AGENTS_PADDING_X_PX = 12;
const RIGHT_SIDEBAR_AGENTS__NO_LIVE_AGENTS_PADDING_Y_PX = 6;
const RIGHT_SIDEBAR_AGENTS__NO_LIVE_AGENTS_FONT_SIZE_PX = 11;
const RIGHT_SIDEBAR_AGENTS__FADE_FOREGROUND_OPACITY = .8;
const RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BACKGROUND_OPACITY = .6;
const RIGHT_SIDEBAR_AGENTS__SCOPE_ACTIVE_BACKGROUND_OPACITY = .1;
const RIGHT_SIDEBAR_AGENTS__SCOPE_GROUP_BACKGROUND_OPACITY = .4;
const RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_OPACITY = .5;
const RIGHT_SIDEBAR_AGENTS__UNAVAILABLE_SCOPE_OPACITY = .4;
const RIGHT_SIDEBAR_AGENTS__STATUS_SPINNER_INTERVAL_MS = 1e3;
const RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_BACKGROUND_OPACITY = .4;
const RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BORDER_WIDTH_PX = 1;
const RIGHT_SIDEBAR_AGENTS__LIVE_AGENT_ROW_BORDER_WIDTH_PX = 1;
const RIGHT_SIDEBAR_AGENTS__SESSION_ROW_BORDER_WIDTH_PX = 1;
const RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_BORDER_WIDTH_PX = 1;
const RIGHT_SIDEBAR_AGENTS__CONTROLS_BORDER_WIDTH_PX = 1;

// src/composables/right-sidebar/agent-session-coordination.ts
var AgentSessionCoordination = class {
	timers = [];
	seen = "";
	history = [];
	historyLoading = false;
	historyError = null;
	generation = 0;
	closed = true;
	historyCache = /* @__PURE__ */ new Map();
	start(cx) {
		this.closed = false;
		this.generation++;
		this.seen = "";
		this.history = [];
		this.historyLoading = false;
		this.historyError = null;
		this.historyCache = /* @__PURE__ */ new Map();
		this.timers = [cx.timer.every(SESSION_HISTORY__REPAINT_INTERVAL_MS, (tickCx) => {
			if (this.closed) return;
			const now = discoverLiveAgents().map((agent) => `${agent.address}:${agent.status}`).join(",");
			if (now === this.seen) return;
			this.seen = now;
			tickCx.notify();
		})];
		this.refreshHistory(cx);
		this.timers.push(cx.timer.every(SESSION_HISTORY__RESCAN_INTERVAL_MS, (tickCx) => this.refreshHistory(tickCx)));
	}
	refreshHistory(cx) {
		if (this.closed || this.historyLoading) return;
		const generation = this.generation;
		const cache = this.historyCache;
		this.historyLoading = true;
		cx.spawn(async (jobCx) => {
			try {
				const history = await scanSessionHistory(cache);
				if (generation === this.generation) {
					this.history = history;
					this.historyError = null;
				}
			} catch (e) {
				if (generation === this.generation) this.historyError = e instanceof Error ? e.message : String(e);
			} finally {
				if (generation === this.generation) {
					this.historyLoading = false;
					jobCx.notify();
				}
			}
		});
	}
	close() {
		this.closed = true;
		this.generation++;
		for (const timer of this.timers) timer.cancel();
		this.timers = [];
	}
};

// src/declarative-ui/definitions/right-sidebar/native-right-sidebar-agents.ts
const ROLE = {
	user: "user",
	assistant: "assistant"
};
const TRANSPARENT = "#00000000";
const SEPARATOR = "·";
const AGENT_LABEL = "Agent";
const OMP_LABEL = "OMP";
const UNKNOWN_FOLDER = "unknown folder";
const PREVIEW_EMPTY = "No conversation preview available";
const ICON = {
	spinner: PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG,
	blocked: PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG,
	done: PRODUCT_ASSET__CIRCLE_CHECK_SVG,
	search: PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG,
	clear: PRODUCT_ASSET__X_FILES_SVG,
	empty: PRODUCT_ASSET__ARCHIVE_RESTORE_SVG
};
function agentsTheme() {
	const raw = theme();
	return {
		foreground: themeColor(raw.foreground),
		muted: themeColor(raw.muted),
		dim: themeColor(raw.dim),
		border: themeColor(raw.border),
		hover: themeColor(raw.hover),
		working: themeColor(raw.working),
		blocked: themeColor(raw.blocked),
		done: themeColor(raw.done),
		idle: themeColor(raw.idle),
		raised: themeColor(raw.raised),
		background: themeColor(raw.background),
		input: themeColor(raw.input)
	};
}
function fade(color, factor) {
	if (!color || typeof color !== "string") return TRANSPARENT;
	const alpha = color.length === 9 ? parseInt(color.slice(7), 16) : 255;
	return themeColor(color.slice(0, 7) + Math.round(alpha * factor).toString(16).padStart(2, "0"));
}
function icon(p, size, color) {
	if (!p?.icon) return null;
	return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}
function title(a) {
	return a.title?.trim() || a.app || a.program?.name || AGENT_LABEL;
}
function stateDot(status, t) {
	const box = div().size(10).flex_none().flex().items_center().justify_center();
	if (status === "working") return box.child(svg(ICON.spinner).size(10).flex_none().text_color(t.working).spin(RIGHT_SIDEBAR_AGENTS__STATUS_SPINNER_INTERVAL_MS));
	if (status === "blocked") return box.child(svg(ICON.blocked).size(10).flex_none().text_color(t.blocked));
	if (status === "done") return box.child(svg(ICON.done).size(10).flex_none().text_color(t.done));
	return box.child(div().size(6).rounded_full().flex_none().bg(themeColor(`${t.idle}66`)));
}
function separator(t) {
	return div().flex_none().text_color(t.dim).child(SEPARATOR);
}
function rowTitle(text, t) {
	return div().min_w(0).truncate().text_size(13).font_medium().line_height(`${20}px`).text_color(t.foreground).child(text);
}
function agentMeta(a, t) {
	return h_flex().mt(4).gap(6).items_center().text_size(11).line_height(`${16}px`).text_color(t.muted).child(h_flex().size(16).flex_none().items_center().justify_center().child(icon(a.program, 14, t.muted))).child(stateDot(a.status, t)).child(div().min_w(0).truncate().child(a.app || a.program?.name || "agent")).child(separator(t)).child(div().min_w(0).truncate().child(a.space_name || a.space)).child(separator(t)).child(div().min_w(0).truncate().child(a.tab_name || `tab ${a.tab_index}`));
}
function previewRow(preview, t) {
	const line = h_flex().mt(2).w_full().min_w(0).text_size(12).line_height(`${16}px`).text_color(t.muted);
	if (!preview) return line.child(div().min_w(0).truncate().child(PREVIEW_EMPTY));
	return line.child(div().flex_none().font_medium().text_color(fade(t.foreground, RIGHT_SIDEBAR_AGENTS__FADE_FOREGROUND_OPACITY)).child(preview.role === ROLE.user ? "You" : AGENT_LABEL)).child(div().flex_1().min_w(0).truncate().child(`: ${preview.text}`));
}
function sessionMeta(s, t) {
	const line = h_flex().mt(4).gap(6).items_center().text_size(11).line_height(`${16}px`).text_color(t.muted).child(div().flex_none().child(OMP_LABEL)).child(separator(t)).child(div().flex_none().child(ago(s.updatedAt)));
	return (s.model ? line.child(separator(t)).child(div().min_w(0).truncate().child(s.model)) : line).child(separator(t)).child(div().min_w(0).truncate().child(s.cwd || UNKNOWN_FOLDER));
}
function ago(ms) {
	if (ms === null || !Number.isFinite(ms)) return "Unknown time";
	const diff = Date.now() - ms;
	if (diff < 6e4) return "Just now";
	const minutes = Math.floor(diff / 6e4);
	if (minutes < 60) return `${minutes}m ago`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.floor(hours / 24);
	if (days < 30) return `${days}d ago`;
	const months = Math.floor(days / 30);
	if (months < 12) return `${months}mo ago`;
	return `${Math.floor(months / 12)}y ago`;
}
function countLabel(shown, loaded) {
	if (shown !== loaded) return `${shown} of ${loaded} sessions`;
	return `${shown} session${shown === 1 ? "" : "s"}`;
}
function countBar(shown, loaded, t) {
	return h_flex().h(32).flex_none().items_center().pl(12).pr(6).border_b(1).border_color(t.border).bg(fade(t.raised, RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BACKGROUND_OPACITY)).child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().child(countLabel(shown, loaded)));
}
function noLiveAgentsLine(t) {
	return h_flex().px(12).py(6).text_size(11).text_color(t.muted).child("No live agents");
}
function errorLine(message, t) {
	return v_flex().px(12).py(8).text_size(11).text_color(t.blocked).child(message);
}
function loadingLine(t) {
	return h_flex().px(12).py(12).gap(6).items_center().text_size(11).text_color(t.muted).child(svg(ICON.spinner).size(14).flex_none().text_color(t.working).spin(RIGHT_SIDEBAR_AGENTS__STATUS_SPINNER_INTERVAL_MS)).child("Scanning sessions");
}
var RightSidebarAgents = class extends View {
	coordination = new AgentSessionCoordination();
	scope = SCOPE.workspace;
	search;
	init(_props, cx) {
		this.scope = SCOPE.workspace;
		this.search = InputState.new({ placeholder: "Search sessions" });
		this.search.on("change", (_e, changeCx) => changeCx.notify());
		this.coordination.start(cx);
	}
	resume(session) {
		resumeOmpSession(session);
	}
	row(a, t) {
		return h_flex().id(`${AGENT_SESSIONS__LIVE_AGENT_ID_PREFIX}${a.address}`).w_full().min_w(0).flex_none().px(12).py(8).gap(6).items_start().border_b(1).border_color(t.border).cursor_pointer().hover((s) => s.bg(t.hover)).role("button").accessibility_label(`${title(a)} — ${a.status}`).on_click(() => focusLiveAgent(a.address)).child(v_flex().flex_1().min_w(0).child(rowTitle(title(a), t)).child(agentMeta(a, t)));
	}
	historyRow(s, t) {
		return h_flex().id(`${AGENT_SESSIONS__SESSION_HISTORY_ID_PREFIX}${s.path}`).w_full().min_w(0).flex_none().px(12).py(8).gap(6).items_start().border_b(1).border_color(t.border).cursor_pointer().hover((st) => st.bg(t.hover)).role("button").accessibility_label(`Resume ${s.title}`).on_click(() => this.resume(s)).child(v_flex().flex_1().min_w(0).child(rowTitle(s.title, t)).child(previewRow(s.preview, t)).child(sessionMeta(s, t)));
	}
	groupHeader(label, count, t) {
		return h_flex().w_full().h(32).flex_none().items_center().gap(6).px(12).border_t(1).border_b(1).border_color(t.border).bg(fade(t.raised, RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BACKGROUND_OPACITY)).child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().child(label)).child(div().flex_none().px(6).py(2).rounded(4).border_1().border_color(t.border).bg(t.background).text_size(11).font_semibold().child(String(count)));
	}
	agentSessionScopeToggleGroup(scope, workspaceAvailable, projectAvailable, t) {
		const seg = (key, label, available) => {
			const active = scope === key;
			return div().id(`${AGENT_SESSIONS__SCOPE_TOGGLE_ID_PREFIX}${key}`).flex_1().min_w(0).h(24).flex().items_center().justify_center().rounded(4).px(6).text_size(11).font_medium().when(active, (e) => e.bg(fade(t.foreground, RIGHT_SIDEBAR_AGENTS__SCOPE_ACTIVE_BACKGROUND_OPACITY)).text_color(t.foreground).border_1().border_color(t.border)).when(!active && available, (e) => e.text_color(t.muted).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))).when(!available, (e) => e.text_color(t.dim).opacity(RIGHT_SIDEBAR_AGENTS__UNAVAILABLE_SCOPE_OPACITY)).on_click((_e, clickCx) => {
				if (!available || this.scope === key) return;
				this.scope = key;
				clickCx.notify();
			}).child(label);
		};
		return h_flex().w_full().p(2).gap(2).rounded(6).border_1().border_color(t.border).bg(fade(t.raised, RIGHT_SIDEBAR_AGENTS__SCOPE_GROUP_BACKGROUND_OPACITY)).child(seg(SCOPE.workspace, "Workspace", workspaceAvailable)).child(seg(SCOPE.project, "Project", projectAvailable)).child(seg(SCOPE.all, "All", true));
	}
	searchBar(t) {
		const q = this.search.value();
		return h_flex().w_full().h(30).px(8).gap(6).items_center().rounded(6).border_1().border_color(t.border).bg(fade(t.input, RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_BACKGROUND_OPACITY)).child(svg(ICON.search).size(13).flex_none().text_color(t.muted)).child(Input.new(this.search).flex_1().min_w(0).text_size(12).text_color(t.foreground).bg(TRANSPARENT)).when(Boolean(q), (e) => e.child(div().id(AGENT_SESSIONS__SEARCH_CLEAR_BUTTON_ID).size(18).flex_none().flex().items_center().justify_center().rounded(4).cursor_pointer().text_color(t.muted).hover((s) => s.text_color(t.foreground).bg(t.hover)).on_click((_e, clickCx) => {
			this.search.set_value("");
			clickCx.notify();
		}).child(svg(ICON.clear).size(12))));
	}
	controls(t, scope, workspaceAvailable, projectAvailable) {
		return v_flex().flex_none().px(10).py(8).gap(8).border_b(1).border_color(t.border).child(v_flex().w_full().min_w(0).child(div().truncate().text_size(12).font_semibold().child("Agent Session History")).child(div().truncate().text_size(11).text_color(t.muted).child("Resume past sessions"))).child(this.agentSessionScopeToggleGroup(scope, workspaceAvailable, projectAvailable, t)).child(this.searchBar(t));
	}
	close() {
		this.coordination.close();
	}
	render() {
		return rightSidebarFrame(this.renderBody());
	}
	renderBody() {
		const t = agentsTheme();
		const sp = discoverSpaces();
		const activeSpace = sp.find((s) => s.active);
		const workspaceAvailable = Boolean(activeSpace);
		const { projectFolder, projectPaths, isSameProject } = resolveProjectScope(activeSpace, sp);
		const projectAvailable = Boolean(projectFolder);
		const effectiveScope = effectiveScopeOf(this.scope, workspaceAvailable, projectAvailable);
		const filtered = liveAgents(discoverLiveAgents(), effectiveScope, activeSpace, sp, isSameProject);
		const history = searchedHistory(scopedHistory(this.coordination.history, effectiveScope, activeSpace, projectAvailable ? projectPaths : null), this.search.value().trim().toLowerCase());
		return v_flex().id(AGENT_SESSIONS__ROOT_ID).size_full().min_h(0).overflow_hidden().text_color(t.foreground).child(this.controls(t, effectiveScope, workspaceAvailable, projectAvailable)).child(countBar(history.length, this.coordination.history.length, t)).child(this.sessionList(t, filtered, history));
	}
	emptyState(t) {
		return v_flex().size_full().items_center().justify_center().px(16).text_color(t.muted).child(div().mb(12).opacity(RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_OPACITY).child(svg(ICON.empty).size(28))).child(div().text_size(14).font_medium().text_center().child(this.coordination.history.length ? "No sessions match the current filters" : "No agent sessions found"));
	}
	sessionList(t, filtered, history) {
		return v_flex().id(AGENT_SESSIONS__LIVE_AGENTS_LIST_ID).flex_1().min_h(0).overflow_y_scrollbar().child(this.groupHeader("Live agents", filtered.length, t)).children(filtered.map((a) => this.row(a, t))).when(!filtered.length, (el) => el.child(noLiveAgentsLine(t))).child(this.groupHeader("Past sessions", history.length, t)).when(Boolean(this.coordination.historyError), (el) => el.child(errorLine(this.coordination.historyError ?? "", t))).when(this.coordination.historyLoading && !this.coordination.history.length, (el) => el.child(loadingLine(t))).children(history.map((s) => this.historyRow(s, t))).when(!this.coordination.historyLoading && !history.length, (el) => el.child(this.emptyState(t)));
	}
};

export { RightSidebarAgents as default };