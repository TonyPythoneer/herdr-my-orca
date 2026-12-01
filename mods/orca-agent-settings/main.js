import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { FREEBUFF__AGENT_NAME, FREEBUFF__APP_ID, FREEBUFF__HOMEPAGE, FREEBUFF__ICON_PATH, FREEBUFF__RUN, FREEBUFF__TERMINAL_LABEL } from "./freebuff.js";
import { LAYOUT__AGENT_SETTINGS_PAGE_ID, LAYOUT__CENTER_STACK_ID, LAYOUT__TERMINALS_PAGE_ID } from "./layout-ids.js";
import { AGENT_SETTINGS__STATUS_POLL_INTERVAL_MS } from "./agent-settings-timeouts.js";
import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "./keyboard.js";
import { SPECS } from "./agent-launch-specs.js";
import { SettingsToggleSwitch } from "./settings-toggle-switch.js";
import { ADD_PROVIDER_SELECTION_KEY, GLOBAL_SELECTION_KEY, PROVIDER_SELECTION_KEY_PREFIX } from "./agent-settings-selection.js";
import { AGENT_SETTINGS__AGENT_AVAILABILITY_SWITCH_ID_PREFIX, AGENT_SETTINGS__AGENT_CATALOG_LIST_ID_PREFIX } from "./agent-settings-page-ids.js";
import { AGENT_SETTINGS__LIST_ITEM_HEIGHT_PX, AGENT_SETTINGS__PERMISSION_NOTICE_DURATION_MS, AGENT_SETTINGS__SAVED_NOTICE_DURATION_MS } from "./agent-settings-page-layout.js";
import { AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX, AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID, AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX } from "./agent-settings-ids.js";
import { argsToText, createRunOverrideReader, defaultRun, draftRun, formatArgv, homepageFor, isBuiltinAgent, parseManagerConfig, programsTextError, programsUpdate, readRunOverride, serializeManagerConfig, writeRunOverride, writeRunOverrides } from "./state.js";
import { listViewportHeight } from "./list-viewport-height.js";
import { PERMISSION_LABELS, permissionChoices, readPermission, reconcilePermissions, supportsPermissions, withPermission } from "./permissions.js";
import { defaultPermissionNotice, planDefaultPermission } from "./permission-plan.js";
import { addProviderRecord, deleteProviderRecord, testProviderModels, updateProviderRecord } from "./provider-operations.js";
import { activeSessions, runNpmUninstall, uninstallCommand } from "./install.js";
import { errorText, sameRun, tail } from "./util.js";
import { empty, monoFont } from "./parts.js";
import { logoIcon } from "./logo-icon.js";
import { permissionsCardView, settingsPageView } from "./page-view.js";
import { modelProvidersView, providerCardView, providersPageView } from "./provider-view.js";
import { agentCommandEditorForm, agentSettingsListItem, agentUninstallSection } from "./views.js";
import { agentPermissionItems, defaultPermissionItems, permissionRow } from "./permission-menu.js";
import { linkInfo, parseProviderFile, recordLink, validateHost } from "./codex-provider.js";
import { agentListRows } from "./agent-settings-sidebar.js";
import { createAgentConfigClass } from "./agent-config-view.js";
import "./agent-launch.js";
import { copyText } from "./clip.js";
import { applyFreshInstalled, checkFreshlyInstalled, readDiskInventory, splitInventory } from "./inventory.js";
import { LITELLM_MODES, readLiteLLMGatewayStatus, saveRemoteLiteLLMSettings, setLiteLLMGatewayMode, toggleLiteLLMGateway } from "./litellm.js";
import { downloadProviderIcon, resolveProviderIconUrl } from "./provider-icon.js";
import { loginShellPath, npmInstallStatus } from "./install-status.js";
import { MANAGER_PATH, PROGRAMS_PATH, PROVIDERS_PATH, ownedProviderIcon, readProgramsText, readSettingsFile, readSettingsText, removeSettingsFile, writeSettingsText } from "./persistence.js";
import { View, div } from "gpui-kit";
import { Button, InputState, Link, ScrollHandle, Scrollbar, TextareaState, h_flex, v_flex } from "gpui-base";
import { checking, props, run, setShared, settings, shared, terminals, theme } from "herdr";

                                                         
function loadedRunError(programsError, loaded, result) {
	if (programsError || !loaded) return null;
	return "error" in result ? result.error : null;
}
const Harness = createAgentConfigClass();
const CACHE_KEY = "agent-manager.inventory.v1";
const INSTALL_IDENTITY = [
	"path",
	"real",
	"npm",
	"root"
];
const SESSION_STARTED_MESSAGE = "A session started while you were confirming. Close it before uninstalling.";
const LIST_ITEM_MOVES = {
	down: (at, count) => (at + 1) % count,
	up: (at, count) => at <= 0 ? count - 1 : at - 1,
	home: () => 0,
	end: (_at, count) => count - 1
};
function isListItemMove(key) {
	return Object.hasOwn(LIST_ITEM_MOVES, key);
}
const listItemMove = (key) => isListItemMove(key) ? LIST_ITEM_MOVES[key] : null;
function hasStringKey(value) {
	return value !== null && typeof value === "object" && "key" in value && typeof value.key === "string";
}
var AgentManager = class extends View {
	timers = [];
	closed = false;
	init(_props, cx) {
		this.closed = false;
		this.timers = [];
		this.handle = cx.focus_handle();
		this.width = 0;
		this.agents = null;
		this.programsText = void 0;
		this.managerText = void 0;
		this.programsError = null;
		this.managerError = null;
		this.writeError = null;
		this.disabled =                 new Set();
		this.permissions = {
			default: "own",
			overrides: {}
		};
		this.herdrEnv = true;
		this.herdrEnvSaving = false;
		this.permissionOpen = null;
		this.permissionNotice = null;
		this.expanded =                 new Set();
		this.editors =                 new Map();
		this.focusKey = null;
		this.installedScroll = ScrollHandle.new();
		this.availableScroll = ScrollHandle.new();
		this.sidebarSelection = GLOBAL_SELECTION_KEY;
		this.harnesses =                 new Map();
		this.harnessPending =                 new Set();
		this.typing = false;
		this.loading = true;
		this.refreshing = false;
		this.detectionError = null;
		this.freshWarning = null;
		this.lastChecked = null;
		this.pendingProgramsText = void 0;
		this.externalConflict = false;
		this.savedKey = null;
		this.shell = null;
		this.refreshGen = 0;
		this.action = null;
		this.uninstall = null;
		this.initProviders(props, cx);
	}
	initProviders(routeProps, cx) {
		this.initProviderInputs(cx);
		this.initProviderState(routeProps, cx);
	}
	initProviderInputs(cx) {
		this.providers = {};
		this.providersError = null;
		this.litellmEnabled = false;
		this.litellmMode = "local";
		this.litellmBusy = false;
		this.litellmError = null;
		this.litellmStatus = null;
		this.litellmCheckedAt = null;
		this.litellmHasApiKey = false;
		this.litellmReplaceKey = false;
		this.litellmRemoteDirty = false;
		this.litellmHost = InputState.new({ placeholder: "https://litellm.example.com" });
		this.litellmApiKey = InputState.new({ placeholder: "LiteLLM API key" });
		this.litellmApiKey.set_masked(true);
		for (const input of [this.litellmHost, this.litellmApiKey]) {
			input.on("change", (_event, inputCx) => {
				if (this.litellmLoadingHost) return;
				this.litellmRemoteDirty = true;
				this.litellmError = null;
				inputCx.notify();
			});
			input.on("focus", (_event, inputCx) => {
				this.typing = true;
				inputCx.notify();
			});
			input.on("blur", (_event, inputCx) => {
				this.typing = false;
				inputCx.notify();
			});
		}
	}
	initProviderState(routeProps, cx) {
		this.cards =                 new Map();
		this.selectedProviderId = null;
		this.selectedProviderBeforeAdd = null;
		this.providerHealth =                 new Map();
		this.providerChecks =                 new Set();
		this.adding = null;
		this.addRequested = false;
		this.providerText = void 0;
		this.providerWrittenAt = 0;
		const expand = routeProps()?.expand;
		if (typeof expand === "string") {
			this.sidebarSelection = expand;
			this.focusKey = expand;
		}
		this.providersPage = routeProps()?.page === "providers";
		if (this.providersPage) {
			if (!checking()) {
				setShared("agent-manager.open-agent", { key: "providers" });
				run(HERDR__COMMAND_ID.layoutSelect, {
					stack: LAYOUT__CENTER_STACK_ID,
					child: LAYOUT__AGENT_SETTINGS_PAGE_ID
				});
			}
			return;
		}
		this.restoreCache();
		if (checking()) return;
		this.newProviderCard = this.makeCard(null, null);
		cx.spawn(async (taskCx) => {
			this.applyProviders(await readSettingsFile(PROVIDERS_PATH));
			await this.readLiteLLMStatus();
			taskCx.notify();
		});
		this.refresh(cx);
		this.timers.push(cx.timer.every(AGENT_SETTINGS__STATUS_POLL_INTERVAL_MS, (tickCx) => {
			if (!this.closed) this.poll(tickCx);
		}));
	}
	close() {
		this.closed = true;
		for (const timer of this.timers) timer.cancel();
		this.timers = [];
	}
	after(cx, delay, callback) {
		const timer = cx.timer.after(delay, () => {
			this.timers = this.timers.filter((active) => active !== timer);
			if (!this.closed) callback();
		});
		this.timers.push(timer);
	}
	restoreCache() {
		try {
			const rows = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
			if (!Array.isArray(rows)) return;
			const usable = rows.filter((row) => row && typeof row.key === "string" && Array.isArray(row.run));
			if (usable.length) {
				this.agents = usable;
				this.loading = false;
				this.fromCache = true;
			}
		} catch {}
	}
	cache() {
		try {
			localStorage.setItem(CACHE_KEY, JSON.stringify(this.agents ?? []));
		} catch {}
	}
	applyPrograms(text) {
		if (text === void 0 || text === this.programsText) return false;
		this.programsText = text;
		this.programsError = programsTextError(text);
		return true;
	}
	applyManager(text) {
		if (text === void 0 || text === this.managerText) return false;
		this.managerText = text;
		const parsed = parseManagerConfig(text);
		this.managerError = "error" in parsed ? parsed.error : null;
		if (!("error" in parsed)) {
			this.disabled = parsed.disabled;
			this.permissions = parsed.permissions;
			this.herdrEnv = parsed.herdrEnv;
		}
		this.writeError = null;
		return true;
	}
	rowInfo(agent, readOverride = (key) => readRunOverride(this.programsText, key)) {
		const loaded = this.programsText !== void 0;
		const parsed = loaded ? readOverride(agent.key) : { run: null };
		const override = "error" in parsed ? null : parsed.run;
		const builtin = defaultRun(agent.key);
		const effectiveRun = override ?? (loaded ? builtin ?? agent.run : agent.run) ?? agent.run;
		const supports = supportsPermissions(agent.key);
		return {
			override,
			customized: override !== null,
			run: effectiveRun,
			defaultCmd: builtin,
			builtin: isBuiltinAgent(agent.key),
			homepage: homepageFor(agent.key),
			entryError: loadedRunError(this.programsError, loaded, parsed),
			supports,
			permission: supports ? readPermission(agent.key, effectiveRun) : "own"
		};
	}
	allRows() {
		const seen =                 new Set();
		const readOverride = this.programsText === void 0 ? void 0 : createRunOverrideReader(this.programsText);
		const base = (this.agents ?? []).filter((agent) => {
			if (!isBuiltinAgent(agent.key) || seen.has(agent.key)) return false;
			seen.add(agent.key);
			return true;
		}).map((agent) => ({
			...agent,
			...this.rowInfo(agent, readOverride)
		}));
		const split = splitInventory(base, this.disabled);
		const all = [...split.installed, ...split.available];
		const overrides = this.programsError ? this.permissions.overrides : reconcilePermissions(all, this.permissions);
		const annotate = (row) => ({
			...row,
			permissionOverride: Object.prototype.hasOwnProperty.call(overrides, row.key)
		});
		return {
			installed: split.installed.map(annotate),
			available: split.available.map(annotate),
			all: all.map(annotate)
		};
	}
	currentPermissions(rows) {
		if (this.programsError) return {
			default: this.permissions.default,
			overrides: this.permissions.overrides
		};
		return {
			default: this.permissions.default,
			overrides: reconcilePermissions(rows ?? this.allRows().all, this.permissions)
		};
	}
	refresh(cx) {
		if (this.refreshing) return;
		this.refreshing = true;
		this.detectionError = null;
		this.freshWarning = null;
		this.writeError = null;
		const gen = ++this.refreshGen;
		cx.spawn((taskCx) => this.runRefresh(taskCx, gen));
	}
	async runRefresh(cx, gen) {
		try {
			const disk = await readDiskInventory();
			if (gen !== this.refreshGen) return;
			this.applyDiskRead(disk);
			const fresh = await this.checkFreshlyInstalled();
			if (gen !== this.refreshGen) return;
			if (fresh) {
				this.agents = applyFreshInstalled(this.agents, fresh);
				this.freebuffInstalled = fresh.get(FREEBUFF__APP_ID);
			}
			if (this.agents) this.cache();
			this.syncEditorsSafely();
			if (!this.externalConflict) this.shareInventory();
		} finally {
			if (gen === this.refreshGen) {
				this.loading = false;
				this.refreshing = false;
				this.lastChecked = Date.now();
				cx.notify();
			}
		}
	}
	applyDiskRead({ known, failure, programs, manager }) {
		if (!this.persisting) {
			this.adoptProgramsUpdate(programsUpdate(this.programsText ?? void 0, programs ?? void 0, this.anyDirty()));
			this.applyManager(manager);
		}
		if (known) {
			this.agents = known;
			this.fromCache = false;
			this.cache();
		}
		if (failure) this.detectionError = `Could not detect installed agents: ${errorText(failure)}`;
		if (failure && !this.agents) this.loading = false;
	}
	async checkFreshlyInstalled() {
		if (!this.agents?.length) return null;
		try {
			const fresh = await checkFreshlyInstalled(this.allRows().all, await this.shellPath());
			this.freshWarning = null;
			return fresh;
		} catch (error) {
			this.freshWarning = `Fresh install check failed (${errorText(error)}); showing Herdr's cached answer.`;
			return null;
		}
	}
	adoptProgramsUpdate(update) {
		if (update.kind === "apply") {
			this.applyPrograms(update.text);
			this.pendingProgramsText = void 0;
			this.externalConflict = false;
		} else if (update.kind === "conflict") {
			this.pendingProgramsText = update.text;
			this.externalConflict = true;
		}
	}
	async shellPath() {
		if (!this.shell) this.shell = await loginShellPath();
		return this.shell;
	}
	poll(cx) {
		if (this.refreshing || this.persisting || this.herdrEnvSaving) return;
		cx.spawn((taskCx) => this.readOutsideChanges(taskCx));
	}
	async readOutsideChanges(cx) {
		const programs = await readSettingsFile(PROGRAMS_PATH);
		const manager = await readSettingsFile(MANAGER_PATH);
		if (this.persisting) return;
		const update = programsUpdate(this.programsText ?? void 0, programs ?? void 0, this.anyDirty());
		this.adoptProgramsUpdate(update);
		if (update.kind === "apply") {
			this.writeError = null;
			this.syncEditors();
			this.refresh(cx);
		}
		const managerChanged = this.applyManager(manager);
		const changed = update.kind !== "none" || managerChanged;
		if (changed && !this.externalConflict) this.shareInventory();
		if (changed || this.externalConflict) cx.notify();
	}
	shareInventory() {
		if (!this.agents) return;
		try {
			setShared("agent-manager.inventory", {
				at: Date.now(),
				agents: this.allRows().all,
				disabled: [...this.disabled],
				herdrEnv: this.herdrEnv,
				unofficial: this.unofficialRows()
			});
		} catch {}
	}
	syncEditors() {
		const rows = this.allRows().all;
		for (const key of this.expanded) {
			const row = rows.find((candidate) => candidate.key === key);
			if (row && !this.editors.has(key)) this.ensureEditor(row);
		}
		for (const row of rows) {
			const editor = this.editors.get(row.key);
			if (!editor || editor.dirty) continue;
			this.loadEditorRun(editor, row.run);
			editor.error = null;
			editor.conflict = false;
		}
	}
	loadEditorRun(editor, command) {
		editor.originalArgs = command.slice(1);
		editor.command.set_value(command[0] ?? "");
		editor.args.set_value(argsToText(command.slice(1)));
	}
	syncEditorsSafely() {
		try {
			this.syncEditors();
		} catch {}
	}
	anyDirty() {
		for (const editor of this.editors.values()) if (editor.dirty) return true;
		return false;
	}
	ensureEditor(row) {
		const found = this.editors.get(row.key);
		if (found) return found;
		const command = InputState.new({
			value: row.run[0] ?? "",
			placeholder: "claude, or /full/path/to/claude"
		});
		const args = TextareaState.new({
			value: argsToText(row.run.slice(1)),
			rows: 3
		});
		args.set_soft_wrap(false);
		const editor = {
			command,
			args,
			originalArgs: row.run.slice(1),
			dirty: false,
			error: null,
			conflict: false,
			force: false
		};
		const changed = (_event, eventCx) => {
			const draft = draftRun(command.value(), args.value(), editor.originalArgs);
			const current = this.agents?.find((candidate) => candidate.key === row.key);
			const effective = current ? this.rowInfo(current).run : row.run;
			editor.dirty = "error" in draft || !sameRun("run" in draft ? draft.run : [], effective);
			editor.error = null;
			eventCx.notify();
		};
		command.on("change", changed);
		args.on("change", changed);
		command.on("submit", (_event, eventCx) => this.save(row, eventCx));
		const typing = (_event, eventCx) => {
			this.typing = true;
			eventCx.notify();
		};
		const stopped = (_event, eventCx) => {
			this.typing = false;
			eventCx.notify();
		};
		command.on("focus", typing);
		command.on("blur", stopped);
		args.on("focus", typing);
		args.on("blur", stopped);
		this.editors.set(row.key, editor);
		return editor;
	}
	toggleExpand(row, cx) {
		this.permissionOpen = null;
		if (this.expanded.has(row.key)) this.expanded.delete(row.key);
		else {
			this.expanded.add(row.key);
			this.ensureEditor(row);
		}
		this.focusKey = row.key;
		this.handle.focus();
		cx.notify();
	}
	cancelEdit(row, cx) {
		const editor = this.editors.get(row.key);
		if (!editor) return;
		this.loadEditorRun(editor, row.run);
		editor.dirty = false;
		editor.error = null;
		editor.conflict = false;
		editor.force = false;
		this.writeError = null;
		if (!this.anyDirty()) {
			this.externalConflict = false;
			this.pendingProgramsText = void 0;
		}
		cx.notify();
	}
	reloadAllFromDisk(rows, cx) {
		if (this.pendingProgramsText !== void 0) this.applyPrograms(this.pendingProgramsText);
		this.pendingProgramsText = void 0;
		this.externalConflict = false;
		for (const [key, editor] of this.editors) {
			editor.dirty = false;
			editor.conflict = false;
			editor.force = false;
			editor.error = null;
			const row = rows.find((candidate) => candidate.key === key);
			if (row) {
				editor.command.set_value(row.run[0] ?? "");
				editor.args.set_value(argsToText(row.run.slice(1)));
			}
		}
		this.writeError = null;
		this.syncEditors();
		cx.notify();
	}
	reloadRow(row, cx) {
		if (!this.editors.get(row.key)) return;
		if (this.pendingProgramsText !== void 0 && !this.anyOtherDirty(row.key)) {
			this.applyPrograms(this.pendingProgramsText);
			this.pendingProgramsText = void 0;
			this.externalConflict = false;
		}
		this.cancelEdit(row, cx);
		this.syncEditors();
		cx.notify();
	}
	anyOtherDirty(exceptKey) {
		for (const [key, editor] of this.editors) if (key !== exceptKey && editor.dirty) return true;
		return false;
	}
	async save(row, cx) {
		const editor = this.editors.get(row.key);
		if (!editor) return;
		const validated = draftRun(editor.command.value(), editor.args.value(), editor.originalArgs);
		if ("error" in validated) {
			editor.error = validated.error;
			cx.notify();
			return;
		}
		if (!editor.dirty) return;
		await this.writeRun(row, validated.run, cx);
	}
	async reset(row, cx) {
		if (!row.builtin || !row.defaultCmd) return;
		await this.writeRun(row, null, cx);
	}
	async writeRun(row, newRun, cx) {
		const editor = this.editors.get(row.key);
		if (!editor) return;
		this.writeError = null;
		const latest = await readSettingsText(PROGRAMS_PATH, this.programsText);
		if (latest !== this.programsText && !editor.force) {
			editor.conflict = true;
			this.pendingProgramsText = latest;
			this.externalConflict = true;
			this.writeError = "programs.json changed on disk. Review the file, then reload or overwrite.";
			cx.notify();
			return;
		}
		const base = latest === void 0 ? this.programsText : latest;
		const written = writeRunOverride(base, row.key, newRun);
		if ("error" in written) {
			editor.error = written.error;
			cx.notify();
			return;
		}
		try {
			await writeSettingsText(PROGRAMS_PATH, written.text, base ?? null);
		} catch (error) {
			editor.conflict = true;
			this.pendingProgramsText = base;
			this.externalConflict = true;
			this.writeError = `Could not save programs.json: ${errorText(error)}. Your edit is kept.`;
			cx.notify();
			return;
		}
		this.programsText = written.text;
		this.programsError = null;
		this.pendingProgramsText = void 0;
		this.externalConflict = false;
		editor.dirty = false;
		editor.error = null;
		editor.conflict = false;
		editor.force = false;
		this.loadEditorRun(editor, newRun ?? defaultRun(row.key) ?? row.run);
		this.savedKey = row.key;
		this.after(cx, AGENT_SETTINGS__SAVED_NOTICE_DURATION_MS, () => {
			if (this.savedKey === row.key) {
				this.savedKey = null;
				cx.notify();
			}
		});
		this.refreshing = false;
		this.refresh(cx);
	}
	async recheckAgent(key) {
		const fresh = await checkFreshlyInstalled(this.allRows().all, await this.shellPath());
		if (!fresh) throw new Error("There is no executable to check.");
		this.agents = applyFreshInstalled(this.agents, fresh);
		this.cache();
		this.lastChecked = Date.now();
		this.syncEditorsSafely();
		this.shareInventory();
		const row = this.agents.find((agent) => agent.key === key);
		return Boolean(row?.installed);
	}
	requestUninstall(row, cx) {
		if (this.action?.phase === "running" || this.uninstall?.phase === "checking") return;
		this.uninstall = {
			key: row.key,
			phase: "checking",
			message: ""
		};
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				const running = activeSessions(terminals(), row.key, row.run);
				if (running.length) {
					this.uninstall = {
						key: row.key,
						phase: "error",
						message: `Close ${running.length} active ${row.name} session${running.length === 1 ? "" : "s"} first. Uninstalling while a session runs can break it.`
					};
					return;
				}
				const status = await npmInstallStatus(row, await this.shellPath(), await readProgramsText());
				if (!status.method) {
					this.uninstall = {
						key: row.key,
						phase: "error",
						message: "No verified automatic uninstall is available for this CLI. Use its official install guide."
					};
					return;
				}
				if (!status.path) {
					this.uninstall = {
						key: row.key,
						phase: "error",
						message: "The executable is not on PATH, so the installation method cannot be verified. Use the official install guide to remove it."
					};
					return;
				}
				if (!status.managed) {
					this.uninstall = {
						key: row.key,
						phase: "error",
						message: "This executable does not belong to the expected npm package in the global root. Herdr will not guess at another uninstall method; use the official install guide."
					};
					return;
				}
				this.uninstall = {
					key: row.key,
					phase: "confirm",
					status,
					message: ""
				};
			} catch (error) {
				this.uninstall = {
					key: row.key,
					phase: "error",
					message: errorText(error)
				};
			} finally {
				taskCx.notify();
			}
		});
	}
	cancelUninstall(cx) {
		this.uninstall = null;
		cx.notify();
	}
	confirmUninstall(row, cx) {
		const request = this.uninstall;
		if (!request || request.key !== row.key || request.phase !== "confirm") return;
		if (this.action?.phase === "running") return;
		if (activeSessions(terminals(), row.key, [request.status.path]).length) {
			this.uninstall = {
				...request,
				phase: "error",
				message: SESSION_STARTED_MESSAGE
			};
			cx.notify();
			return;
		}
		const command = uninstallCommand(request.status.method);
		if (!command) return;
		this.uninstall = {
			...request,
			phase: "running"
		};
		this.setUninstallAction(row, "running", `Uninstalling ${request.status.method.package}…`);
		cx.notify();
		cx.spawn((taskCx) => this.runUninstall(row, request, command, taskCx));
	}
	setUninstallAction(row, phase, message) {
		this.action = {
			key: row.key,
			kind: "uninstall",
			phase,
			message
		};
	}
	async runUninstall(row, request, command, cx) {
		let removed = false;
		try {
			const status = await npmInstallStatus(row, await this.shellPath(), await readProgramsText());
			const stale = this.staleUninstallMessage(row, request, status);
			if (stale) {
				this.action = null;
				this.uninstall = {
					...request,
					phase: "error",
					message: stale
				};
				return;
			}
			if (!status.managed) throw new Error("The installation changed. Check it again before uninstalling.");
			const result = await runNpmUninstall(status.npm, command);
			if (result.code !== 0) {
				const detail = tail(result.stderr || result.stdout);
				this.setUninstallAction(row, "error", `npm exited ${result.code}${detail ? `: ${detail}` : "."}`);
				this.uninstall = {
					...request,
					phase: "error",
					message: "The CLI was not removed."
				};
				return;
			}
			removed = true;
			this.finishUninstall(row, request, await this.recheckAgent(row.key));
		} catch (error) {
			const message = removed ? "npm finished, but the executable could not be rechecked." : "Could not complete the uninstall.";
			this.setUninstallAction(row, removed ? "warning" : "error", `${message} ${errorText(error)}`);
			this.uninstall = {
				...request,
				phase: "error",
				message
			};
		} finally {
			cx.notify();
		}
	}
	staleUninstallMessage(row, request, status) {
		const confirmed = request.status;
		if (!status.managed || INSTALL_IDENTITY.some((field) => status[field] !== confirmed[field])) return "The installation changed. Check it again before uninstalling.";
		if (activeSessions(terminals(), row.key, [status.path]).length) return SESSION_STARTED_MESSAGE;
		return null;
	}
	finishUninstall(row, request, stillInstalled) {
		if (stillInstalled) {
			this.setUninstallAction(row, "warning", "npm finished, but the executable is still detected. It may have another copy on PATH.");
			this.uninstall = {
				...request,
				phase: "error",
				message: "The executable is still detected."
			};
		} else {
			this.setUninstallAction(row, "done", "Uninstalled. Its command override and settings were left untouched.");
			this.uninstall = null;
		}
	}
	toggleEnabled(row, cx) {
		if (!row.installed || this.herdrEnvSaving) return;
		if (this.managerError) return;
		cx.spawn(async (taskCx) => {
			const latest = await readSettingsText(MANAGER_PATH, this.managerText);
			const base = latest === void 0 ? this.managerText : latest;
			const parsed = parseManagerConfig(base);
			if ("error" in parsed) {
				this.managerError = parsed.error;
				taskCx.notify();
				return;
			}
			const next = new Set(parsed.disabled);
			if (next.has(row.key)) next.delete(row.key);
			else next.add(row.key);
			const text = serializeManagerConfig(next, parsed.permissions, parsed.herdrEnv);
			try {
				await writeSettingsText(MANAGER_PATH, text, base ?? null);
			} catch (error) {
				this.writeError = `Could not save agent-manager.json: ${errorText(error)}`;
				taskCx.notify();
				return;
			}
			this.managerText = text;
			this.managerError = null;
			this.disabled = next;
			this.permissions = parsed.permissions;
			this.herdrEnv = parsed.herdrEnv;
			this.writeError = null;
			this.shareInventory();
			taskCx.notify();
		});
	}
	setHerdrEnv(enabled, cx) {
		if (this.herdrEnvSaving || this.persisting || this.managerError || this.herdrEnv === enabled) return;
		this.herdrEnvSaving = true;
		cx.spawn(async (taskCx) => {
			try {
				const latest = await readSettingsText(MANAGER_PATH, this.managerText);
				const base = latest === void 0 ? this.managerText : latest;
				const parsed = parseManagerConfig(base);
				if ("error" in parsed) {
					this.managerError = parsed.error;
					return;
				}
				const text = serializeManagerConfig(parsed.disabled, parsed.permissions, enabled);
				await writeSettingsText(MANAGER_PATH, text, base ?? null);
				this.managerText = text;
				this.disabled = parsed.disabled;
				this.permissions = parsed.permissions;
				this.herdrEnv = enabled;
				this.managerError = null;
				this.writeError = null;
				this.shareInventory();
			} catch (error) {
				this.writeError = `Could not save agent-manager.json: ${errorText(error)}`;
			} finally {
				this.herdrEnvSaving = false;
				taskCx.notify();
			}
		});
	}
	permissionBlocked(cx) {
		if (!this.anyDirty()) return false;
		this.flashPermission("Save or cancel your command edits first: a permission change rewrites the same command.", "blocked", cx);
		return true;
	}
	flashPermission(text, tone, cx, retry = null) {
		this.permissionNotice = {
			text,
			tone,
			retry
		};
		cx.notify();
		this.after(cx, AGENT_SETTINGS__PERMISSION_NOTICE_DURATION_MS, () => {
			if (this.permissionNotice?.text === text && !this.permissionNotice.retry) {
				this.permissionNotice = null;
				cx.notify();
			}
		});
	}
	permissionReady(cx) {
		if (this.herdrEnvSaving) {
			this.flashPermission("Wait for the agent environment setting to save first.", "blocked", cx);
			return false;
		}
		if (this.programsError) {
			this.flashPermission("programs.json is invalid; fix it before changing permissions.", "blocked", cx);
			return false;
		}
		if (this.managerError) {
			this.flashPermission("agent-manager.json is invalid; fix it before changing permissions.", "blocked", cx);
			return false;
		}
		return true;
	}
	setPermissionMenu(id, open, cx) {
		if (open) this.permissionOpen = id;
		else if (this.permissionOpen === id) this.permissionOpen = null;
		this.permissionActive = -1;
		cx.notify();
	}
	permissionMenuItems() {
		const rows = this.allRows().all;
		if (this.permissionOpen === "default") return defaultPermissionItems(this, rows.filter((row) => row.supports));
		const row = rows.find((candidate) => candidate.key === this.permissionOpen);
		return row ? agentPermissionItems(this, row) : [];
	}
	onPermissionKey(key, cx) {
		const items = this.permissionMenuItems();
		if (!items.length) return false;
		const at = this.permissionActive ?? -1;
		if (key === "down") this.permissionActive = (at + 1) % items.length;
		else if (key === "up") this.permissionActive = at <= 0 ? items.length - 1 : at - 1;
		else if (key === "enter" && at >= 0) {
			this.permissionOpen = null;
			items[at].onPick(cx);
		} else if (key === "escape") this.permissionOpen = null;
		else return false;
		cx.notify();
		return true;
	}
	async writePrograms(runs, cx) {
		if (!runs || runs.size === 0) return true;
		const latest = await readSettingsText(PROGRAMS_PATH, this.programsText);
		const base = latest === void 0 ? this.programsText : latest;
		const written = writeRunOverrides(base, [...runs]);
		if ("error" in written) {
			this.flashPermission(written.error, "blocked", cx);
			return false;
		}
		try {
			await writeSettingsText(PROGRAMS_PATH, written.text, base ?? null);
		} catch (error) {
			this.flashPermission(`Could not save programs.json: ${errorText(error)}. Nothing was changed.`, "blocked", cx);
			return false;
		}
		if (!this.pendingPermissions) this.programsText = written.text;
		this.programsError = null;
		this.pendingProgramsText = void 0;
		this.externalConflict = false;
		this.writeError = null;
		return true;
	}
	async writePermissions(next, cx) {
		const latest = await readSettingsText(MANAGER_PATH, this.managerText);
		const base = latest === void 0 ? this.managerText : latest;
		const parsed = parseManagerConfig(base);
		if ("error" in parsed) {
			this.writeError = `agent-manager.json is invalid: ${parsed.error}`;
			return false;
		}
		const text = serializeManagerConfig(parsed.disabled, next, parsed.herdrEnv);
		try {
			await writeSettingsText(MANAGER_PATH, text, base ?? null);
		} catch (error) {
			this.flashPermission(`Could not save agent-manager.json: ${errorText(error)}. The command change is kept.`, "blocked", cx);
			return false;
		}
		this.managerText = text;
		this.managerError = null;
		this.disabled = parsed.disabled;
		this.herdrEnv = parsed.herdrEnv;
		if (!this.pendingPermissions) this.permissions = next;
		this.writeError = null;
		return true;
	}
	applyPermissionChange(runs, permissions, cx) {
		if (runs.size > 0) {
			const written = writeRunOverrides(this.programsText, [...runs]);
			if ("error" in written) {
				this.flashPermission(written.error, "blocked", cx);
				return false;
			}
			this.applyPrograms(written.text);
		}
		this.permissions = permissions;
		this.pendingRuns ??=                 new Map();
		for (const [key, command] of runs) this.pendingRuns.set(key, command);
		this.pendingPermissions = permissions;
		this.persisting = (this.persisting ?? 0) + 1;
		return true;
	}
	persistPermissions(cx, retry) {
		const flush = async () => {
			const runs = this.pendingRuns ??                 new Map();
			const permissions = this.pendingPermissions;
			if (!permissions) return true;
			this.pendingRuns =                 new Map();
			this.pendingPermissions = null;
			return await this.writePrograms(runs, cx) && await this.writePermissions(permissions, cx);
		};
		const done = (this.writeChain ?? Promise.resolve()).then(flush);
		this.writeChain = done.then(() => {}, () => {});
		return done.then(async (ok) => {
			this.persisting -= 1;
			if (!ok) this.persistFailed = true;
			if (this.persisting > 0) return ok;
			if (this.persistFailed) {
				this.persistFailed = false;
				await this.reloadFromDisk(cx);
				if (this.permissionNotice) this.permissionNotice.retry = retry;
			}
			try {
				this.syncEditors();
				this.shareInventory();
			} catch {}
			cx.notify();
			return ok;
		});
	}
	async reloadFromDisk(cx) {
		const [programs, manager] = await Promise.all([readSettingsFile(PROGRAMS_PATH), readSettingsFile(MANAGER_PATH)]);
		if (programs !== void 0) {
			this.programsText = void 0;
			this.applyPrograms(programs);
		}
		if (manager !== void 0) {
			this.managerText = void 0;
			this.applyManager(manager);
		}
		cx.notify();
	}
	async setDefaultPermission(choice, cx) {
		this.permissionOpen = null;
		if (!this.permissionReady(cx) || this.permissionBlocked(cx)) return false;
		const plan = planDefaultPermission(this.allRows().all.filter((row) => row.supports), choice);
		if (!this.applyPermissionChange(plan.runs, {
			default: choice,
			overrides: {}
		}, cx)) return false;
		this.flashPermission(defaultPermissionNotice(plan), "muted", cx);
		return this.persistPermissions(cx, (retryCx) => this.setDefaultPermission(choice, retryCx));
	}
	async setAgentPermission(row, choice, cx) {
		this.permissionOpen = null;
		if (!this.permissionReady(cx) || this.permissionBlocked(cx)) return false;
		const permissions = this.currentPermissions();
		const target = choice === "default" ? permissions.default : choice;
		if (!(permissionChoices(row.key) ?? []).includes(target)) return false;
		const next = withPermission(row.key, row.run, target);
		const runs = next && !sameRun(next, row.run) ?                 new Map([[row.key, next]]) :                 new Map();
		const overrides = { ...permissions.overrides };
		if (choice === "default") delete overrides[row.key];
		else overrides[row.key] = choice;
		if (!this.applyPermissionChange(runs, {
			default: permissions.default,
			overrides
		}, cx)) return false;
		this.flashPermission(`${row.name} now uses ${PERMISSION_LABELS[target].toLowerCase()}.`, "muted", cx);
		return this.persistPermissions(cx, (retryCx) => {
			const fresh = this.allRows().all.find((candidate) => candidate.key === row.key) ?? row;
			return this.setAgentPermission(fresh, choice, retryCx);
		});
	}
	makeCard(id, record) {
		const card = {
			id,
			retired: false,
			open: false,
			touched: false,
			testing: false,
			status: null,
			replacing: false,
			reveal: false,
			autoName: "",
			iconWork: Promise.resolve(),
			name: InputState.new({ placeholder: "Name" }),
			host: InputState.new({ placeholder: "http://127.0.0.1:8000/v1" }),
			key: InputState.new({ placeholder: "API key" }),
			link: InputState.new({ placeholder: "https://github.com/owner/repo" }),
			fetched: {
				link: "",
				path: ""
			}
		};
		card.key.set_masked(true);
		this.fillCard(card, record);
		for (const input of [
			card.name,
			card.host,
			card.key,
			card.link
		]) {
			input.on("change", (_event, cx) => {
				card.touched = true;
				card.status = null;
				cx.notify();
			});
			input.on("focus", (_event, cx) => {
				this.typing = true;
				cx.notify();
			});
			input.on("blur", (_event, cx) => {
				this.typing = false;
				cx.notify();
			});
			input.on("submit", (_event, cx) => this.saveCard(card, cx));
		}
		card.link.on("blur", (_event, cx) => this.linkChanged(card, cx));
		return card;
	}
	fillCard(card, record) {
		card.name.set_value(record?.name ?? "");
		card.host.set_value(record?.host ?? "");
		card.key.set_value("");
		const link = recordLink(record);
		card.link.set_value(link);
		const info = linkInfo(link);
		card.fetched = {
			link: "error" in info ? "" : info.link,
			path: record?.iconPath ?? ""
		};
	}
	applyProviders(text, readAt = Date.now()) {
		if (text === void 0 || text === this.providerText || readAt <= this.providerWrittenAt) return false;
		this.providerText = text;
		const parsed = parseProviderFile(text);
		this.providers = "error" in parsed ? {} : parsed.providers;
		this.providersError = "error" in parsed ? parsed.error : null;
		this.reconcileProviderCards();
		return true;
	}
	reconcileProviderCards() {
		for (const id of [...this.cards.keys()]) if (!Object.hasOwn(this.providers, id)) {
			this.cards.delete(id);
			this.providerHealth.delete(id);
		}
		if (this.selectedProviderId && !Object.hasOwn(this.providers, this.selectedProviderId)) this.selectedProviderId = null;
		for (const [id, record] of Object.entries(this.providers)) {
			const card = this.cards.get(id);
			if (!card) this.cards.set(id, this.makeCard(id, record));
			else if (!card.touched) this.fillCard(card, record);
		}
		if (!this.selectedProviderId && this.sidebarSelection === "providers" && !this.adding) this.selectedProviderId = Object.keys(this.providers)[0] ?? null;
	}
	providerHealthState(id) {
		return this.providerHealth.get(id) ?? (this.providers[id]?.verifiedAt ? {
			state: "healthy",
			checkedAt: this.providers[id].verifiedAt,
			models: this.providers[id].models
		} : {
			state: "unknown",
			models: this.providers[id]?.models ?? []
		});
	}
	selectProvider(id, cx) {
		this.selectedProviderId = id;
		if (id) this.refreshProviderHealth(id, cx);
		cx?.notify();
	}
	async refreshProviderHealth(id, cx) {
		const record = this.providers[id];
		if (!record || this.providerChecks.has(id)) return;
		this.providerChecks.add(id);
		const previous = this.providerHealthState(id);
		this.providerHealth.set(id, {
			...previous,
			state: "checking"
		});
		cx?.notify();
		const result = await testProviderModels(record.host, record.apiKey);
		this.providerChecks.delete(id);
		if (this.providers[id] !== record) return;
		this.providerHealth.set(id, result.ok ? {
			state: "healthy",
			checkedAt: (                new Date()).toISOString(),
			models: result.models
		} : {
			state: "unhealthy",
			checkedAt: (                new Date()).toISOString(),
			models: previous.models ?? record.models ?? [],
			error: result.error
		});
		cx?.notify();
	}
	showCardStatus(card, cx, tone, text) {
		card.status = {
			tone,
			text
		};
		cx?.notify();
	}
	async linkChanged(card, cx) {
		const info = linkInfo(card.link.value());
		if ("error" in info) return this.showCardStatus(card, cx, "blocked", info.error);
		const name = card.name.value().trim();
		if (info.name && (name === "" || name === card.autoName)) {
			card.name.set_value(info.name);
			card.autoName = info.name;
		}
		card.status = info.iconUrl ? {
			tone: "muted",
			text: "Finding the icon…"
		} : null;
		cx?.notify();
		await this.refreshIcon(card, info);
		if (card.status?.text === "Finding the icon…") card.status = null;
		cx?.notify();
	}
	readCardInput(card) {
		const host = validateHost(card.host.value());
		if ("error" in host) return { error: host.error };
		const previous = card.id ? this.providers[card.id] : null;
		const key = card.key.value().trim() || previous?.apiKey || "";
		if (!key) return { error: "Enter the API key." };
		const info = linkInfo(card.link.value());
		if ("error" in info) return { error: info.error };
		const name = card.name.value().trim() || info.name || new URL(host.host).hostname;
		return {
			host: host.host,
			key,
			info,
			name
		};
	}
	async saveCard(card, cx) {
		if (card.testing || card.retired) return;
		const input = this.readCardInput(card);
		if ("error" in input) return this.showCardStatus(card, cx, "blocked", input.error);
		card.testing = true;
		card.status = null;
		cx?.notify();
		try {
			const verdict = await testProviderModels(input.host, input.key);
			if (!verdict.ok) {
				this.showCardStatus(card, cx, "blocked", verdict.error);
				return;
			}
			await this.refreshIcon(card, input.info);
			const saved = await this.saveProvider(card, {
				name: input.name,
				host: input.host,
				key: input.key,
				link: input.info.link,
				models: verdict.models,
				modelInfo: verdict.modelInfo ?? {}
			});
			if (saved) this.adoptSavedCard(card, saved);
		} catch (error) {
			this.showCardStatus(card, cx, "blocked", errorText(error) || "Could not save provider.");
		} finally {
			card.testing = false;
			cx?.notify();
		}
	}
	adoptSavedCard(card, saved) {
		if (!card.id) {
			const wasActiveDraft = this.adding === card && this.sidebarSelection === "providers";
			if (this.adding === card) this.adding = null;
			this.cards.set(saved.id, card);
			card.id = saved.id;
			if (this.newProviderCard === card) this.newProviderCard = this.makeCard(null, null);
			if (wasActiveDraft) {
				this.selectedProviderId = saved.id;
				this.selectedProviderBeforeAdd = null;
			}
		}
		this.providerHealth.set(card.id, {
			state: "healthy",
			checkedAt: saved.record.verifiedAt,
			models: saved.record.models
		});
		card.touched = false;
		card.replacing = false;
		card.reveal = false;
		card.key.set_masked(true);
		card.key.set_value("");
		card.status = saved.error ? {
			tone: "blocked",
			text: saved.error
		} : {
			tone: "done",
			text: `Saved · ${saved.record.models.length} models`
		};
	}
	async saveProvider(card, input) {
		const iconPath = card.fetched.link === input.link ? card.fetched.path : "";
		const saved = card.id === null ? await addProviderRecord(input, iconPath) : await updateProviderRecord(card.id, input, iconPath);
		if (!saved.ok) {
			this.showCardStatus(card, void 0, "blocked", saved.error);
			return;
		}
		this.applyProviderMutation(saved);
		return {
			id: saved.id,
			record: saved.record,
			error: null
		};
	}
	async deleteProvider(card, cx) {
		if (card.testing) return;
		const id = card.id;
		if (!id) return this.showCardStatus(card, cx, "blocked", "No provider is saved.");
		const removed = await deleteProviderRecord(id, card.fetched.path);
		if (!removed.ok) return this.showCardStatus(card, cx, "blocked", removed.error);
		this.applyProviderMutation(removed);
		this.providerHealth.delete(id);
		if (this.selectedProviderId === id) this.selectedProviderId = Object.keys(this.providers)[0] ?? null;
		this.cards.delete(id);
		cx?.notify();
	}
	applyProviderMutation(mutation) {
		this.providerText = mutation.text;
		this.providerWrittenAt = Date.now();
		this.providers = mutation.providers;
	}
	refreshIcon(card, info) {
		if (card.retired) return Promise.resolve();
		card.iconWork = card.iconWork.then(() => this.updateIconPreview(card, info));
		return card.iconWork;
	}
	async previewIconPath(card, info) {
		let iconUrl = info.iconUrl;
		if (iconUrl) try {
			iconUrl = await resolveProviderIconUrl(info);
		} catch {
			iconUrl = info.iconUrl;
		}
		if (card.retired) return null;
		const path = iconUrl ? await downloadProviderIcon(iconUrl) : null;
		if (card.retired) return path;
		if (path || !info.iconUrl || iconUrl === info.iconUrl) return path;
		return downloadProviderIcon(info.iconUrl);
	}
	async updateIconPreview(card, info) {
		if (card.retired || card.fetched.link === info.link) return;
		const path = await this.previewIconPath(card, info);
		if (card.retired) {
			const retiredIcon = ownedProviderIcon(path);
			if (retiredIcon) await removeSettingsFile(retiredIcon);
			return;
		}
		const old = ownedProviderIcon(card.fetched.path);
		const savedIcon = card.id ? this.providers[card.id]?.iconPath : void 0;
		if (old && old !== ownedProviderIcon(savedIcon)) await removeSettingsFile(old);
		card.fetched = {
			link: info.link,
			path: path ?? ""
		};
	}
	handleKeyDown(event, cx) {
		if (this.typing) return false;
		const key = String(event.key ?? "");
		if (this.permissionOpen && this.onPermissionKey(key, cx)) return true;
		const rows = [
			{ key: GLOBAL_SELECTION_KEY },
			...agentListRows(this.allRows().all),
			...this.unofficialRows(),
			{ key: "providers" }
		];
		const at = Math.max(0, rows.findIndex((row) => row.key === this.sidebarSelection));
		const move = listItemMove(key);
		if (move) this.selectSidebarRow(rows[move(at, rows.length)].key, cx);
		else if (key === "enter") this.selectSidebarRow(rows[at].key, cx);
		else if (key === "space" || key === " ") {
			if (rows[at].installed) this.toggleEnabled(rows[at], cx);
		} else if (key.toLowerCase() === "r") this.refresh(cx);
		else return false;
		return true;
	}
	applyRowKey(key, { rows, at, current }, cx) {
		const move = listItemMove(key);
		if (move) this.focusKey = rows[move(at, rows.length)].key;
		else if (key === "space" || key === " ") this.toggleEnabled(current, cx);
		else if (key.toLowerCase() === "r") this.refresh(cx);
		else if (key === "escape") return this.expanded.delete(current.key);
		else return false;
		return true;
	}
	scrollToFocus() {
		const split = this.allRows();
		const installedIndex = split.installed.findIndex((row) => row.key === this.focusKey);
		if (installedIndex >= 0) {
			this.installedScroll.scroll_to_item(installedIndex);
			return;
		}
		const availableIndex = split.available.findIndex((row) => row.key === this.focusKey);
		if (availableIndex >= 0) this.availableScroll.scroll_to_item(availableIndex);
	}
	button(id, label, t, onActivate, options = {}) {
		return Button.new(id).disabled(Boolean(options.disabled)).h(options.height ?? 28).px(options.px ?? 10).gap(6).flex_none().items_center().justify_center().rounded(6).border_1().border_color(options.primary ? t.accent : t.border).bg(options.primary ? t.solid : "#00000000").text_size(options.size ?? 12).font_medium().text_color(options.primary ? t.solid_foreground : options.color ?? t.foreground).when(!options.disabled, (el) => el.cursor_pointer().hover((s) => s.bg(options.primary ? t.solid : t.hover))).when(options.disabled, (el) => el.opacity(.45)).role("button").accessibility_label(label).tooltip(label).when(!options.disabled, (el) => el.on_click((event, cx) => onActivate(event, cx))).child(label);
	}
	toggle(row, t) {
		const installed = Boolean(row.installed);
		const on = installed && row.enabled;
		const verb = on ? "Disable" : "Enable";
		return SettingsToggleSwitch(`${AGENT_SETTINGS__AGENT_AVAILABILITY_SWITCH_ID_PREFIX}${row.key}`, installed ? `${row.name} availability` : `${row.name} is unavailable; not installed`, {
			t,
			checked: on,
			disabled: !installed,
			tooltip: installed ? `${verb} ${row.name}` : `Install ${row.name} first; this switch is unavailable until its CLI is installed`,
			onActivate: (_event, cx) => {
				cx.stop_propagation();
				this.toggleEnabled(row, cx);
			}
		});
	}
	catalog(rows, t, listName) {
		const viewport = listViewportHeight(rows.length, rows.some((row) => this.expanded.has(row.key)));
		const id = `${AGENT_SETTINGS__AGENT_CATALOG_LIST_ID_PREFIX}${listName}`;
		const list = v_flex().id(id).track_scroll(listName === "installed" ? this.installedScroll : this.availableScroll).w_full().pl(10).pr(18).when(viewport, (el) => el.absolute().inset_0().overflow_y_scroll()).children(rows.map((row, index) => this.row(row, t, index === rows.length - 1)));
		return div().w_full().flex_none().relative().rounded(10).border_1().border_color(t.border).bg(t.surface).overflow_hidden().when(viewport, (el) => el.h(viewport ?? 0).on_scroll_wheel((_e, cx) => cx.stop_propagation())).child(list).when(viewport, (el) => el.child(Scrollbar.vertical(id).absolute().inset_0()));
	}
	unofficialRow(t, installed) {
		const enabled = Boolean(installed) && !this.disabled.has("freebuff");
		const row = {
			key: FREEBUFF__APP_ID,
			name: FREEBUFF__AGENT_NAME,
			installed,
			enabled
		};
		const mono = monoFont();
		return div().w_full().flex_none().rounded(10).border_1().border_color(t.border).bg(t.surface).child(h_flex().w_full().h(56 - 12).my(6).px(18).gap(12).items_center().child(h_flex().w(32).h(32).flex_none().items_center().justify_center().rounded(8).border_1().border_color(t.border).child(logoIcon({
			name: FREEBUFF__TERMINAL_LABEL,
			icon: FREEBUFF__ICON_PATH
		}, 18, t))).child(v_flex().flex_1().min_w(0).gap(3).child(div().text_size(13).font_medium().text_color(t.foreground).child(FREEBUFF__TERMINAL_LABEL)).child(div().min_w(0).truncate().font_family(mono).text_size(11).text_color(t.muted).child(FREEBUFF__TERMINAL_LABEL))).child(this.toggle(row, t)));
	}
	commandLine(row, t, quiet) {
		const mono = monoFont();
		const effective = formatArgv(row.run);
		const commandText = () => div().min_w(0).truncate().font_family(mono).text_size(11).text_color(t.muted);
		if (!row.customized || !row.defaultCmd) return commandText().when(quiet, (el) => el.opacity(.45)).child(effective);
		const effectiveCommandText = commandText().child(effective);
		return h_flex().min_w(0).gap(6).when(quiet, (el) => el.opacity(.45)).child(div().flex_none().font_family(mono).text_size(11).text_color(t.dim).line_through().child(formatArgv(row.defaultCmd))).when(row.override, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("→")).child(effectiveCommandText));
	}
	row(row, t, last = false) {
		return agentSettingsListItem(this, row, t, last);
	}
	providersView() {
		return providersPageView(this);
	}
	providerCard(card, t) {
		return providerCardView(this, card, t);
	}
	modelProvidersCard(t) {
		return modelProvidersView(this, t);
	}
	async readLiteLLMStatus() {
		try {
			const status = await readLiteLLMGatewayStatus();
			this.litellmStatus = status;
			this.litellmEnabled = status.enabled === true;
			this.litellmMode = status.mode === "remote" || status.mode === "quickstart" ? status.mode : "local";
			this.litellmHasApiKey = status.mode === "remote" && status.hasApiKey === true;
			if (!this.litellmRemoteDirty && status.mode === "remote") {
				this.litellmLoadingHost = true;
				this.litellmHost.set_value(status.host ?? "");
				this.litellmLoadingHost = false;
			}
		} catch {
			this.litellmStatus = { error: "Could not read LiteLLM status." };
		} finally {
			this.litellmCheckedAt = Date.now();
		}
	}
	async refreshLiteLLMStatus(cx) {
		if (this.litellmBusy) return;
		this.litellmBusy = true;
		this.litellmError = null;
		cx.notify();
		await this.readLiteLLMStatus();
		this.litellmBusy = false;
		cx.notify();
	}
	async setLiteLLMMode(mode, cx) {
		if (this.litellmBusy || this.litellmEnabled || !LITELLM_MODES.includes(mode) || mode === this.litellmMode) return;
		this.litellmBusy = true;
		this.litellmError = null;
		cx.notify();
		try {
			await setLiteLLMGatewayMode(mode);
			this.litellmMode = mode;
			await this.readLiteLLMStatus();
		} catch (error) {
			this.litellmError = errorText(error) || "Could not save LiteLLM mode.";
		} finally {
			this.litellmBusy = false;
			cx.notify();
		}
	}
	async saveRemoteLiteLLM(cx) {
		if (this.litellmBusy) return;
		const { host, apiKey, problem } = this.remoteInputs();
		if (problem) {
			this.litellmError = problem;
			cx.notify();
			return;
		}
		this.litellmBusy = true;
		this.litellmError = null;
		cx.notify();
		try {
			this.applyRemoteStatus(await saveRemoteLiteLLMSettings(host, apiKey));
		} catch (error) {
			this.litellmError = errorText(error) || "Could not save existing LiteLLM settings.";
		} finally {
			this.litellmBusy = false;
			cx.notify();
		}
	}
	remoteInputs() {
		const host = this.litellmHost.value().trim();
		const apiKey = this.litellmApiKey.value();
		return {
			host,
			apiKey,
			problem: !host || this.litellmReplaceKey && !apiKey || !this.litellmHasApiKey && !apiKey ? "Enter the existing LiteLLM host and API key." : null
		};
	}
	applyRemoteStatus(status) {
		this.litellmMode = "remote";
		this.litellmEnabled = status.enabled === true;
		this.litellmStatus = status;
		this.litellmHasApiKey = status.hasApiKey === true;
		this.litellmReplaceKey = false;
		this.litellmApiKey.set_value("");
		this.litellmRemoteDirty = false;
	}
	async toggleLiteLLM(cx) {
		if (this.litellmBusy) return;
		const problem = this.litellmEnableError();
		if (problem) {
			this.litellmError = problem;
			cx.notify();
			return;
		}
		this.litellmBusy = true;
		this.litellmError = null;
		cx.notify();
		try {
			const saved = await toggleLiteLLMGateway(!this.litellmEnabled);
			this.litellmEnabled = saved.enabled === true;
			this.litellmMode = saved.mode === "remote" || saved.mode === "quickstart" ? saved.mode : "local";
		} catch (error) {
			this.litellmError = errorText(error) || "Could not save LiteLLM setting.";
		} finally {
			this.litellmBusy = false;
			cx.notify();
		}
	}
	litellmEnableError() {
		if (this.litellmEnabled) return null;
		if (this.litellmMode === "remote") return this.remoteEnableError();
		if (this.litellmMode === "local") return this.localEnableError();
		if (this.litellmMode === "quickstart") return this.quickstartEnableError();
		return null;
	}
	remoteEnableError() {
		if (this.litellmRemoteDirty) return "Save and check the existing server before enabling LiteLLM.";
		const remote = this.litellmStatus?.remote;
		if (!remote?.healthy) return "Save and check a reachable existing server before enabling it.";
		if (remote.models.length === 0) return "The existing server advertises no models. Add one before enabling it.";
		return null;
	}
	localEnableError() {
		if (this.litellmStatus?.local?.usable) return null;
		return this.litellmStatus?.local?.quickstart?.usable ? "A local LiteLLM Gateway is running. Switch to Quickstart before enabling it." : "Install or repair the pinned local LiteLLM version before enabling it.";
	}
	quickstartEnableError() {
		const remote = this.litellmStatus?.remote;
		if (!remote?.healthy) return remote?.error ?? "Start the LiteLLM quickstart on this Mac, then check it again.";
		if (remote.models.length === 0) return "The quickstart advertises no models. Add one in its Admin UI before enabling it.";
		return null;
	}
	cancelNewCard(card, cx) {
		if (card.testing) {
			if (this.adding === card) {
				this.adding = null;
				this.selectedProviderId = this.selectedProviderBeforeAdd;
				this.selectedProviderBeforeAdd = null;
			}
			return false;
		}
		const isCurrentDraft = this.newProviderCard === card;
		card.retired = true;
		this.adding = null;
		this.selectedProviderId = this.selectedProviderBeforeAdd;
		this.selectedProviderBeforeAdd = null;
		if (isCurrentDraft) {
			this.newProviderCard = null;
			cx.spawn(async (taskCx) => {
				const cleanup = (async () => {
					await card.iconWork.catch(() => {});
					const path = ownedProviderIcon(card.fetched.path);
					if (path) await removeSettingsFile(path);
				})();
				await taskCx.sleep(1);
				this.newProviderCard = this.makeCard(null, null);
				if (this.addRequested) {
					this.addRequested = false;
					this.adding = this.newProviderCard;
					this.adding.open = true;
					this.selectedProviderId = null;
					this.sidebarSelection = "providers";
				}
				taskCx.notify();
				await cleanup;
			});
		}
		cx.notify();
		return true;
	}
	showTerminals() {
		run(HERDR__COMMAND_ID.layoutSelect, {
			stack: LAYOUT__CENTER_STACK_ID,
			child: LAYOUT__TERMINALS_PAGE_ID
		});
	}
	permissionsCard(rows, t) {
		return permissionsCardView(this, rows, t);
	}
	editor(row, editor, t) {
		return agentCommandEditorForm(this, row, editor, t);
	}
	uninstallSection(row, t) {
		return agentUninstallSection(this, row, t);
	}
	unofficialRows() {
		const agent = this.agents?.find((a) => a.key === FREEBUFF__APP_ID);
		const runOverride = this.programsText === void 0 ? null : readRunOverride(this.programsText, FREEBUFF__APP_ID);
		const configured = runOverride && !("error" in runOverride) ? runOverride.run : null;
		const installed = typeof this.freebuffInstalled === "boolean" ? this.freebuffInstalled : agent?.installed;
		return [{
			key: FREEBUFF__APP_ID,
			name: FREEBUFF__AGENT_NAME,
			icon: FREEBUFF__ICON_PATH,
			homepage: FREEBUFF__HOMEPAGE,
			run: configured ?? agent?.run ?? [...FREEBUFF__RUN],
			installed,
			enabled: Boolean(installed) && !this.disabled.has("freebuff"),
			supports: false,
			permission: "own",
			permissionOverride: false
		}];
	}
	selectSidebarRow(key, cx) {
		this.sidebarSelection = key;
		this.focusKey = key === "global" ? null : key;
		this.permissionOpen = null;
		this.handle?.focus();
		cx.notify();
	}
	harnessFor(row, cx) {
		if (this.harnesses.has(row.key)) return this.harnesses.get(row.key) ?? null;
		if (this.harnessPending.has(row.key) || checking()) return null;
		this.harnessPending.add(row.key);
		cx.spawn(async (taskCx) => {
			try {
				await taskCx.sleep(1);
				const controller = new Harness();
				controller.settingsContext = {
					key: row.key,
					name: row.name,
					argv: row.run,
					icon: row.icon,
					tint: row.tint
				};
				controller.init({}, taskCx);
				this.harnesses.set(row.key, controller);
			} catch (e) {
				this.harnesses.set(row.key, { initError: errorText(e) });
			} finally {
				this.harnessPending.delete(row.key);
				taskCx.notify();
			}
		});
		return null;
	}
	readonlyCommand(argv, t) {
		const previewArgv = this.herdrEnv ? [
			"env",
			"HERDR_ENV=1",
			...argv
		] : argv;
		const command = formatArgv(previewArgv);
		return v_flex().w_full().gap(6).child(h_flex().items_center().gap(8).child(div().flex_1().font_semibold().text_color(t.foreground).child("Preview command")).child(this.button(AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID, "Copy", t, (_e, cx) => copyText(command, cx), {
			height: 24,
			px: 8
		}))).child(div().w_full().p(10).rounded(8).border_1().border_color(t.border).bg(t.surface).font_family(settings()?.font_family ?? "JetBrains Mono").text_size(11).text_color(t.foreground).child(command)).child(div().text_size(10).text_color(this.herdrEnv ? t.done : t.dim).child(this.herdrEnv ? "HERDR_ENV=1" : "HERDR_ENV: not set"));
	}
	installationStatus(row) {
		if (row.installed === void 0) return "Installation not yet verified";
		if (!row.installed) return "Not installed";
		return row.enabled ? "Installed · Enabled" : "Installed · Disabled";
	}
	agentDetailHeader(row, t) {
		const status = this.installationStatus(row);
		const guide = () => row.homepage ? Link.new(`${AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`).href(row.homepage).tooltip("Open installation guide").child(div().px(12).h(30).flex().items_center().rounded(7).border_1().border_color(t.border).text_color(t.accent).child("Install")) : div().text_size(12).text_color(t.muted).child("No verified installation guide is available for this CLI.");
		return v_flex().id(`${AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX}${row.key}`).w_full().gap(14).child(h_flex().items_center().gap(12).child(div().size(52).rounded_full().bg(t.surface).flex().items_center().justify_center().child(logoIcon(row, 32, t))).child(v_flex().flex_1().gap(4).child(div().text_size(20).font_semibold().text_color(t.foreground).child(row.name)).child(div().text_size(11).text_color(t.muted).child(status + (row.key === "freebuff" ? " · Unofficial" : " · Official")))).when(row.installed === false, (el) => el.child(guide())));
	}
	agentDetail(row, t, cx) {
		const detail = this.agentDetailHeader(row, t);
		if (!row.installed) return detail.child(v_flex().gap(8).p(16).rounded(8).border_1().border_color(t.border).bg(t.surface).child(div().text_size(13).text_color(t.foreground).child(row.installed === void 0 ? "Refresh to verify this CLI." : "Install this CLI to configure its harness.")).when(row.installed === false, (el) => el.child(div().text_size(11).text_color(t.muted).child("After installation, Refresh to recheck the executable."))));
		return this.agentConfiguration(detail.child(this.agentAvailability(row, t)), row, t, cx);
	}
	agentAvailability(row, t) {
		return v_flex().w_full().gap(10).p(12).rounded(8).border_1().border_color(t.border).bg(t.surface).child(h_flex().items_center().gap(10).child(v_flex().flex_1().gap(4).child(div().font_semibold().text_color(t.foreground).child("Show in Start an agent menu")).child(div().text_size(11).text_color(t.muted).child("Disable without uninstalling the CLI."))).child(this.toggle(row, t))).when(row.supports, (el) => el.child(permissionRow(this.permissions, row, t))).when(Boolean(this.permissionNotice), (el) => el.child(div().text_size(11).text_color(this.permissionNotice?.tone === "blocked" ? t.blocked : t.muted).child(this.permissionNotice?.text ?? "")));
	}
	agentConfiguration(body, row, t, cx) {
		if (row.entryError || this.programsError) return body.child(empty("Fix programs.json before previewing the command.", t));
		if (row.key !== "freebuff") body = body.child(this.uninstallSection(row, t));
		if (Object.hasOwn(SPECS, row.key)) return body.child(this.harnessView(row, t, cx));
		return body.child(div().text_size(12).text_color(t.muted).child("This agent has no dedicated harness options. Its configured command is used unchanged.")).child(this.readonlyCommand(row.run, t));
	}
	harnessView(row, t, cx) {
		const harness = this.harnessFor(row, cx);
		if (!harness) return empty("Loading harness settings…", t);
		if ("initError" in harness) return empty(harness.initError, t);
		const settingsContext = harness.settingsContext;
		if (!settingsContext) return empty("Harness settings are unavailable.", t);
		settingsContext.herdrEnv = this.herdrEnv;
		return harness.renderSettings(t, cx, {
			argv: row.run,
			format: formatArgv,
			copy: copyText,
			enabled: row.enabled
		});
	}
	isAddProviderRequest(key) {
		return key === "provider-action:add" || key === `${"provider:"}add` && !Object.hasOwn(this.providers, "add");
	}
	openRequestedAgent(key, cx) {
		const addProvider = this.isAddProviderRequest(key);
		if (!addProvider && this.adding) {
			const draft = this.adding;
			if (!this.cancelNewCard(draft, cx)) this.adding = null;
		}
		if (addProvider) this.openProviderAdd();
		else if (key.startsWith("provider:")) this.openProvider(key.slice(PROVIDER_SELECTION_KEY_PREFIX.length));
		else this.openAgent(key);
		this.focusKey = this.sidebarSelection === "global" || this.sidebarSelection === "providers" ? null : this.sidebarSelection;
		this.permissionOpen = null;
		const prior = this.harnesses.get(this.sidebarSelection);
		if (prior && ("initError" in prior || !Object.values(prior.editors ?? {}).some((editor) => editor.dirty))) this.harnesses.delete(key);
		setShared("agent-manager.open-agent", null);
	}
	openProviderAdd() {
		this.sidebarSelection = "providers";
		if (!this.adding && !this.addRequested) this.selectedProviderBeforeAdd = this.selectedProviderId;
		this.addRequested = true;
		this.selectedProviderId = null;
		if (this.newProviderCard) {
			this.adding ??= this.newProviderCard;
			this.adding.open = true;
			this.addRequested = false;
		}
	}
	openProvider(id) {
		this.addRequested = false;
		this.sidebarSelection = "providers";
		this.selectedProviderId = Object.hasOwn(this.providers, id) ? id : Object.keys(this.providers)[0] ?? null;
		this.adding = null;
		this.selectedProviderBeforeAdd = null;
	}
	openAgent(key) {
		this.addRequested = false;
		this.sidebarSelection = key;
		if (key === "providers") this.selectedProviderId = Object.keys(this.providers)[0] ?? null;
	}
	toggleRequestedAgent(key, cx) {
		setShared("agent-manager.toggle-agent", null);
		const row = [...this.allRows().all, ...this.unofficialRows()].find((candidate) => candidate.key === key);
		if (row) this.toggleEnabled(row, cx);
	}
	syncSharedState() {
		let selectedKey = this.sidebarSelection;
		if (this.sidebarSelection === "providers") selectedKey = this.adding || !this.selectedProviderId ? ADD_PROVIDER_SELECTION_KEY : `${PROVIDER_SELECTION_KEY_PREFIX}${this.selectedProviderId}`;
		const selected = shared("agent-manager.selected");
		if (!hasStringKey(selected) || selected.key !== selectedKey) setShared("agent-manager.selected", { key: selectedKey });
		if (shared("agent-manager.litellm-enabled") !== this.litellmEnabled) setShared("agent-manager.litellm-enabled", this.litellmEnabled);
		const providerRows = Object.entries(this.providers).map(([id, record]) => ({
			id,
			name: record.name,
			iconPath: record.iconPath,
			health: this.providerHealthState(id).state
		}));
		if (JSON.stringify(shared("agent-manager.providers") ?? []) !== JSON.stringify(providerRows)) setShared("agent-manager.providers", providerRows);
	}
	render(cx) {
		if (this.providersPage) return this.providersView();
		const requestedAgent = shared("agent-manager.open-agent");
		if (hasStringKey(requestedAgent)) this.openRequestedAgent(requestedAgent.key, cx);
		const toggle = shared("agent-manager.toggle-agent");
		if (hasStringKey(toggle)) this.toggleRequestedAgent(toggle.key, cx);
		this.syncSharedState();
		return settingsPageView(this, theme(), cx);
	}
};

export { AgentManager as default };
