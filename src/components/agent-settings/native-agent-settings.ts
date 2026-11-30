import {
  ADD_PROVIDER_SELECTION_KEY,
  PROVIDER_SELECTION_KEY_PREFIX,
} from "../../config/definitions/agent-settings-selection.js";
import { View, div, type Context, type NativeElement } from "gpui-kit";
import {
  AGENT_MANAGER_FILE,
  LITELLM_GATEWAY_SCRIPT,
} from "../../config/definitions/agent-launch-storage.js";
import {
  Button,
  v_flex,
  h_flex,
  InputState,
  TextareaState,
  ScrollHandle,
  Scrollbar,
  Link,
  type ColorTokens,
} from "gpui-base";
import {
  appHome,
  checking,
  exec,
  knownAgents,
  props,
  readTextFile,
  run,
  shared,
  setShared,
  terminals,
  theme,
  settings,
  writeTextFile,
} from "herdr";
import {
  AGENT_SETTINGS__AGENT_AVAILABILITY_SWITCH_ID_PREFIX,
  AGENT_SETTINGS__AGENT_CATALOG_LIST_ID_PREFIX,
} from "../../config/definitions/ui-ids/agent-settings-page-ids.js";
import {
  AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX,
  AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX,
} from "../../config/definitions/ui-ids/agent-settings-ids.js";
import {
  LIST_ROW_HEIGHT,
  applyFreshInstalled,
  argsToText,
  checkArgs,
  checkCommands,
  commandCheckScript,
  commandPathScript,
  createRunOverrideReader,
  defaultRun,
  draftRun,
  formatArgv,
  homepageFor,
  isBuiltinAgent,
  listViewportHeight,
  parseCommandCheck,
  parseCommandPath,
  parseManagerConfig,
  programsTextError,
  programsUpdate,
  readRunOverride,
  serializeManagerConfig,
  splitInventory,
  writeRunOverride,
  writeRunOverrides,
  type ProgramsUpdate,
} from "../../services/agent-settings/state.js";
import {
  PERMISSION_LABELS,
  permissionChoices,
  readPermission,
  reconcilePermissions,
  supportsPermissions,
  withPermission,
  type Permissions,
  type PermissionChoice,
} from "../../services/agent-settings/permissions.js";
import {
  defaultPermissionNotice,
  planDefaultPermission,
} from "../../services/agent-settings/permission-plan.js";
import {
  activeSessions,
  installMethodFor,
  npmManaged,
  uninstallCommand,
} from "../../services/agent-settings/install.js";
import { errorText, sameRun, tail } from "../../services/agent-settings/run-summary.js";
import { icon, monoFont, empty, type PartsTheme } from "./parts.js";
import { settingsPageView, permissionsCardView } from "./page-view.js";
import { modelProvidersView, providerCardView, providersPageView } from "./provider-view.js";
import { agentSettingsListItem, agentCommandEditorForm, agentUninstallSection } from "./views.js";
import { agentPermissionItems, defaultPermissionItems, permissionRow } from "./permission-menu.js";
import {
  PROVIDER_FILE,
  judgeModels,
  linkInfo,
  iconFromHtml,
  parseProviderFile,
  recordLink,
  serializeProviderFile,
  slugId,
  validateHost,
  writeProviderFile,
} from "../../services/model-providers/codex-provider.js";

import { railRows } from "./agent-settings-sidebar.js";
import { createAgentConfigClass } from "../agent-launch/agent-config-view.js";
import { SPECS } from "../../services/agent-launch/agent-launch.js";
import { copyText } from "../../services/desktop/clip.js";
import type {
  AgentToggleRow,
  AgentEditor,
  AgentRowInfo,
  AgentRows,
  AgentSettingRow,
  AgentSettingsState,
  DiskRead,
  LiteLLMStatus,
  KnownAgent,
  NpmStatus,
  PermissionNotice,
  ProviderInput,
  ProviderCard,
  ProviderLinkInfo,
  ProviderHealth,
  ProviderRecord,
  ProviderSaveInput,
  SavedProvider,
  ConfirmUninstallRequest,
  UnofficialAgentRow,
} from "./agent-settings-types.js";
const LITELLM_MODES = ["local", "remote", "quickstart"] as const;
function litellmErrorDetail(
  result: { stdout?: string } | null | undefined,
  fallback: string,
): string {
  try {
    return JSON.parse(result?.stdout ?? "").error ?? fallback;
  } catch {
    return fallback;
  }
}

function loadedRunError(
  programsError: string | null,
  loaded: boolean,
  result: { error: string } | { run: string[] | null },
): string | null {
  if (programsError || !loaded) return null;
  return "error" in result ? result.error : null;
}

const Harness = createAgentConfigClass();

const PROGRAMS = `${appHome()}/programs.json`;
const MANAGER = `${appHome()}/${AGENT_MANAGER_FILE}`;

const PROVIDERS = `${appHome()}/${PROVIDER_FILE}`;
const ICON_DIR = "provider-icons";

const ownedIcon = (path: string | null | undefined): string | null => {
  const prefix = `${appHome()}/${ICON_DIR}/`;
  const rest = String(path ?? "").slice(prefix.length);
  return String(path ?? "").startsWith(prefix) &&
    rest !== "" &&
    !rest.includes("/") &&
    rest !== ".."
    ? (path ?? null)
    : null;
};

const readFile = (path: string): Promise<string | null | undefined> =>
  readTextFile(path).catch(() => undefined);

const MAGIC_PROBE_BYTES = 8;

const removeFile = (path: string): Promise<unknown> =>
  exec("rm", ["-f", path]).catch(() => undefined);

const ICON_MAX_BYTES = 256 * 1024;

const ICO_MAGIC = "00000100";
const IMAGE_MAGIC = ["89504e47", "ffd8ff", ICO_MAGIC];
const CACHE_KEY = "agent-manager.inventory.v1";
const TERMINALS_PAGE = "terminals";
const POLL_MS = 4000;

const SHELL_PROBE_MS = 5000;
const INSTALL_CHECK_MS = 30000;
const COMMAND_PATH_MS = 10000;
const REAL_PATH_MS = 5000;
const NPM_ROOT_MS = 15000;
const UNINSTALL_MS = 10 * 60_000;

const CURL_MAX_SECONDS = 5;
const CURL_TIMEOUT_MS = CURL_MAX_SECONDS * 1000;

const ICON_HTML_MAX_BYTES = 1024 * 1024;
const SAVED_NOTICE_MS = 2200;
const PERMISSION_NOTICE_MS = 6000;

const INSTALL_IDENTITY = ["path", "real", "npm", "root"] as const;
const SESSION_STARTED_MESSAGE =
  "A session started while you were confirming. Close it before uninstalling.";

const ROW_MOVES: Record<"down" | "up" | "home" | "end", (at: number, count: number) => number> = {
  down: (at, count) => (at + 1) % count,
  up: (at, count) => (at <= 0 ? count - 1 : at - 1),
  home: () => 0,
  end: (_at, count) => count - 1,
};

function isRowMove(key: string): key is keyof typeof ROW_MOVES {
  return Object.hasOwn(ROW_MOVES, key);
}

const rowMove = (key: string): ((at: number, count: number) => number) | null =>
  isRowMove(key) ? ROW_MOVES[key] : null;

function hasStringKey(value: unknown): value is { key: string } {
  return (
    value !== null && typeof value === "object" && "key" in value && typeof value.key === "string"
  );
}

export default class AgentManager extends View {
  declare handle: AgentSettingsState["handle"];
  declare width: AgentSettingsState["width"];
  declare agents: AgentSettingsState["agents"];
  declare programsText: AgentSettingsState["programsText"];
  declare managerText: AgentSettingsState["managerText"];
  declare programsError: AgentSettingsState["programsError"];
  declare managerError: AgentSettingsState["managerError"];
  declare writeError: AgentSettingsState["writeError"];
  declare disabled: AgentSettingsState["disabled"];
  declare permissions: AgentSettingsState["permissions"];
  declare herdrEnv: AgentSettingsState["herdrEnv"];
  declare herdrEnvSaving: AgentSettingsState["herdrEnvSaving"];
  declare permissionOpen: AgentSettingsState["permissionOpen"];
  declare permissionNotice: AgentSettingsState["permissionNotice"];
  declare expanded: AgentSettingsState["expanded"];
  declare editors: AgentSettingsState["editors"];
  declare focusKey: AgentSettingsState["focusKey"];
  declare installedScroll: AgentSettingsState["installedScroll"];
  declare availableScroll: AgentSettingsState["availableScroll"];
  declare railSelection: AgentSettingsState["railSelection"];
  declare harnesses: AgentSettingsState["harnesses"];
  declare harnessPending: AgentSettingsState["harnessPending"];
  declare typing: AgentSettingsState["typing"];
  declare loading: AgentSettingsState["loading"];
  declare refreshing: AgentSettingsState["refreshing"];
  declare detectionError: AgentSettingsState["detectionError"];
  declare freshWarning: AgentSettingsState["freshWarning"];
  declare lastChecked: AgentSettingsState["lastChecked"];
  declare pendingProgramsText: AgentSettingsState["pendingProgramsText"];
  declare externalConflict: AgentSettingsState["externalConflict"];
  declare savedKey: AgentSettingsState["savedKey"];
  declare shell: AgentSettingsState["shell"];
  declare refreshGen: AgentSettingsState["refreshGen"];
  declare action: AgentSettingsState["action"];
  declare uninstall: AgentSettingsState["uninstall"];
  declare providers: AgentSettingsState["providers"];
  declare providersError: AgentSettingsState["providersError"];
  declare litellmEnabled: AgentSettingsState["litellmEnabled"];
  declare litellmMode: AgentSettingsState["litellmMode"];
  declare litellmBusy: AgentSettingsState["litellmBusy"];
  declare litellmError: AgentSettingsState["litellmError"];
  declare litellmStatus: AgentSettingsState["litellmStatus"];
  declare litellmCheckedAt: AgentSettingsState["litellmCheckedAt"];
  declare litellmHasApiKey: AgentSettingsState["litellmHasApiKey"];
  declare litellmReplaceKey: AgentSettingsState["litellmReplaceKey"];
  declare litellmRemoteDirty: AgentSettingsState["litellmRemoteDirty"];
  declare litellmHost: AgentSettingsState["litellmHost"];
  declare litellmApiKey: AgentSettingsState["litellmApiKey"];
  declare litellmLoadingHost: AgentSettingsState["litellmLoadingHost"];
  declare cards: AgentSettingsState["cards"];
  declare selectedProviderId: AgentSettingsState["selectedProviderId"];
  declare selectedProviderBeforeAdd: AgentSettingsState["selectedProviderBeforeAdd"];
  declare providerHealth: AgentSettingsState["providerHealth"];
  declare providerChecks: AgentSettingsState["providerChecks"];
  declare adding: AgentSettingsState["adding"];
  declare addRequested: AgentSettingsState["addRequested"];
  declare providerText: AgentSettingsState["providerText"];
  declare providerWrittenAt: AgentSettingsState["providerWrittenAt"];
  declare providersPage: AgentSettingsState["providersPage"];
  declare newProviderCard: AgentSettingsState["newProviderCard"];
  declare freebuffInstalled: AgentSettingsState["freebuffInstalled"];
  declare fromCache: AgentSettingsState["fromCache"];
  declare pendingPermissions: AgentSettingsState["pendingPermissions"];
  declare pendingRuns: AgentSettingsState["pendingRuns"] | undefined;
  declare permissionActive: AgentSettingsState["permissionActive"];
  declare persistFailed: AgentSettingsState["persistFailed"];
  declare persisting: AgentSettingsState["persisting"];
  declare writeChain: AgentSettingsState["writeChain"] | undefined;

  init(_props: unknown, cx: Context) {
    this.handle = cx.focus_handle();
    this.width = 0;
    this.agents = null;
    this.programsText = undefined;
    this.managerText = undefined;
    this.programsError = null;
    this.managerError = null;
    this.writeError = null;
    this.disabled = new Set();

    this.permissions = { default: "own", overrides: {} };
    this.herdrEnv = true;
    this.herdrEnvSaving = false;
    this.permissionOpen = null;
    this.permissionNotice = null;
    this.expanded = new Set();
    this.editors = new Map();
    this.focusKey = null;
    this.installedScroll = ScrollHandle.new();
    this.availableScroll = ScrollHandle.new();
    this.railSelection = "global";
    this.harnesses = new Map();
    this.harnessPending = new Set();
    this.typing = false;
    this.loading = true;
    this.refreshing = false;
    this.detectionError = null;
    this.freshWarning = null;
    this.lastChecked = null;
    this.pendingProgramsText = undefined;
    this.externalConflict = false;
    this.savedKey = null;
    this.shell = null;
    this.refreshGen = 0;
    this.action = null;
    this.uninstall = null;
    this.initProviders(props, cx);
  }

  initProviders(routeProps: typeof props, cx: Context) {
    this.initProviderInputs(cx);
    this.initProviderState(routeProps, cx);
  }

  initProviderInputs(cx: Context): void {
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

  initProviderState(routeProps: typeof props, cx: Context): void {
    this.cards = new Map();
    this.selectedProviderId = null;
    this.selectedProviderBeforeAdd = null;
    this.providerHealth = new Map();
    this.providerChecks = new Set();
    this.adding = null;
    this.addRequested = false;
    this.providerText = undefined;
    this.providerWrittenAt = 0;

    const expand = routeProps()?.expand;
    if (typeof expand === "string") {
      this.railSelection = expand;
      this.focusKey = expand;
    }

    this.providersPage = routeProps()?.page === "providers";
    if (this.providersPage) {
      if (!checking()) {
        setShared("agent-manager.open-agent", { key: "providers" });
        run("layout.select", { stack: "center-stack", child: "agent-settings" });
      }
      return;
    }
    this.restoreCache();
    if (checking()) return;
    this.newProviderCard = this.makeCard(null, null);
    cx.spawn(async (taskCx) => {
      this.applyProviders(await readFile(PROVIDERS));
      await this.readLiteLLMStatus();
      taskCx.notify();
    });
    this.refresh(cx);
    cx.timer.every(POLL_MS, (tickCx) => this.poll(tickCx));
  }

  restoreCache(): void {
    try {
      const rows = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
      if (!Array.isArray(rows)) return;
      const usable = rows.filter(
        (row) => row && typeof row.key === "string" && Array.isArray(row.run),
      );
      if (usable.length) {
        this.agents = usable;
        this.loading = false;
        this.fromCache = true;
      }
    } catch {}
  }

  cache(): void {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(this.agents ?? []));
    } catch {}
  }

  applyPrograms(text: string | null | undefined): boolean {
    if (text === undefined || text === this.programsText) return false;
    this.programsText = text;
    this.programsError = programsTextError(text);
    return true;
  }

  applyManager(text: string | null | undefined): boolean {
    if (text === undefined || text === this.managerText) return false;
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

  rowInfo(
    agent: KnownAgent,
    readOverride: (key: string) => ReturnType<typeof readRunOverride> = (key: string) =>
      readRunOverride(this.programsText, key),
  ): AgentRowInfo & { run: string[] } {
    const loaded = this.programsText !== undefined;
    const parsed = loaded ? readOverride(agent.key) : { run: null };
    const override = "error" in parsed ? null : parsed.run;
    const builtin = defaultRun(agent.key);

    const effectiveRun = override ?? (loaded ? (builtin ?? agent.run) : agent.run) ?? agent.run;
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
      permission: supports ? readPermission(agent.key, effectiveRun) : "own",
    };
  }

  allRows(): AgentRows {
    const seen = new Set<string>();
    const readOverride =
      this.programsText === undefined ? undefined : createRunOverrideReader(this.programsText);
    const base = (this.agents ?? [])
      .filter((agent) => {
        if (!isBuiltinAgent(agent.key) || seen.has(agent.key)) return false;
        seen.add(agent.key);
        return true;
      })
      .map((agent) => ({ ...agent, ...this.rowInfo(agent, readOverride) }));
    const split = splitInventory(base, this.disabled);
    const all = [...split.installed, ...split.available];

    const overrides = this.programsError
      ? this.permissions.overrides
      : reconcilePermissions(all, this.permissions);
    const annotate = (row: Omit<AgentSettingRow, "permissionOverride">): AgentSettingRow => ({
      ...row,
      permissionOverride: Object.prototype.hasOwnProperty.call(overrides, row.key),
    });
    return {
      installed: split.installed.map(annotate),
      available: split.available.map(annotate),
      all: all.map(annotate),
    };
  }

  currentPermissions(rows?: AgentSettingRow[]): Permissions {
    if (this.programsError)
      return { default: this.permissions.default, overrides: this.permissions.overrides };
    return {
      default: this.permissions.default,
      overrides: reconcilePermissions(rows ?? this.allRows().all, this.permissions),
    };
  }

  refresh(cx: Context): void {
    if (this.refreshing) return;
    this.refreshing = true;
    this.detectionError = null;
    this.freshWarning = null;
    this.writeError = null;
    const gen = ++this.refreshGen;
    cx.spawn((taskCx) => this.runRefresh(taskCx, gen));
  }

  async runRefresh(cx: Context, gen: number): Promise<void> {
    try {
      const disk = await this.readDisk();
      if (gen !== this.refreshGen) return;
      this.applyDiskRead(disk);
      const fresh = await this.probeFresh();
      if (gen !== this.refreshGen) return;
      if (fresh) {
        this.agents = applyFreshInstalled(this.agents, fresh);
        this.freebuffInstalled = fresh.get("freebuff");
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

  async readDisk(): Promise<DiskRead> {
    const disk: DiskRead = { known: null, failure: null, programs: undefined, manager: undefined };
    try {
      [disk.known, disk.programs, disk.manager] = await Promise.all([
        knownAgents().catch((error) => {
          disk.failure = error;
          return null;
        }),
        readFile(PROGRAMS),
        readFile(MANAGER),
      ]);
    } catch (error) {
      disk.failure = error;
    }
    return disk;
  }

  applyDiskRead({ known, failure, programs, manager }: DiskRead): void {
    if (!this.persisting) {
      this.adoptProgramsUpdate(
        programsUpdate(this.programsText ?? undefined, programs ?? undefined, this.anyDirty()),
      );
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

  async probeFresh(): Promise<Map<string, boolean> | null> {
    if (!this.agents?.length) return null;
    try {
      const fresh = await this.freshInstallCheck();
      this.freshWarning = null;
      return fresh;
    } catch (error) {
      this.freshWarning = `Fresh install check failed (${errorText(error)}); showing Herdr's cached answer.`;
      return null;
    }
  }

  adoptProgramsUpdate(update: ProgramsUpdate): void {
    if (update.kind === "apply") {
      this.applyPrograms(update.text);
      this.pendingProgramsText = undefined;
      this.externalConflict = false;
    } else if (update.kind === "conflict") {
      this.pendingProgramsText = update.text;
      this.externalConflict = true;
    }
  }

  async shellPath(): Promise<string> {
    if (this.shell) return this.shell;
    try {
      const result = await exec("/bin/sh", ["-c", 'printf %s "${SHELL:-/bin/sh}"'], {
        timeout: SHELL_PROBE_MS,
      });
      const path = result.code === 0 ? result.stdout.trim() : "";
      this.shell = path.startsWith("/") ? path : "/bin/sh";
    } catch {
      this.shell = "/bin/sh";
    }
    return this.shell;
  }

  async freshInstallCheck(): Promise<Map<string, boolean> | null> {
    const rows = this.allRows().all;
    const commands = [...checkCommands(rows), "freebuff"];
    if (rows.length === 0) return null;
    const shell = await this.shellPath();
    const script = commandCheckScript(shell);
    const attempt = async (interactive: boolean): Promise<Map<string, boolean>> => {
      const result = await exec(shell, checkArgs(shell, script, commands, interactive), {
        timeout: INSTALL_CHECK_MS,
      });
      if (result.code !== 0)
        throw new Error(result.stderr.trim() || `${shell} exited ${result.code}`);
      const answers = parseCommandCheck(result.stdout, commands.length);
      return new Map<string, boolean>([
        ...rows.map((row, index): [string, boolean] => [row.key, answers[index]]),
        ["freebuff", answers[rows.length]],
      ]);
    };
    try {
      return await attempt(true);
    } catch (first) {
      try {
        return await attempt(false);
      } catch {
        throw first;
      }
    }
  }

  poll(cx: Context): void {
    if (this.refreshing || this.persisting || this.herdrEnvSaving) return;
    cx.spawn((taskCx) => this.readOutsideChanges(taskCx));
  }

  async readOutsideChanges(cx: Context): Promise<void> {
    const programs = await readFile(PROGRAMS);
    const manager = await readFile(MANAGER);

    if (this.persisting) return;
    const update = programsUpdate(
      this.programsText ?? undefined,
      programs ?? undefined,
      this.anyDirty(),
    );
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

  shareInventory(): void {
    if (!this.agents) return;
    try {
      setShared("agent-manager.inventory", {
        at: Date.now(),
        agents: this.allRows().all,
        disabled: [...this.disabled],
        herdrEnv: this.herdrEnv,

        unofficial: this.unofficialRows(),
      });
    } catch {}
  }

  syncEditors(): void {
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

  loadEditorRun(editor: AgentEditor, command: readonly string[]): void {
    editor.originalArgs = command.slice(1);
    editor.command.set_value(command[0] ?? "");
    editor.args.set_value(argsToText(command.slice(1)));
  }

  syncEditorsSafely(): void {
    try {
      this.syncEditors();
    } catch {}
  }

  anyDirty(): boolean {
    for (const editor of this.editors.values()) if (editor.dirty) return true;
    return false;
  }

  ensureEditor(row: AgentSettingRow): AgentEditor {
    const found = this.editors.get(row.key);
    if (found) return found;
    const command = InputState.new({
      value: row.run[0] ?? "",
      placeholder: "claude, or /full/path/to/claude",
    });
    const args = TextareaState.new({ value: argsToText(row.run.slice(1)), rows: 3 });
    args.set_soft_wrap(false);
    const editor = {
      command,
      args,
      originalArgs: row.run.slice(1),
      dirty: false,
      error: null,
      conflict: false,
      force: false,
    };
    const changed = (_event: unknown, eventCx: Context) => {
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
    const typing = (_event: unknown, eventCx: Context) => {
      this.typing = true;
      eventCx.notify();
    };
    const stopped = (_event: unknown, eventCx: Context) => {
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

  toggleExpand(row: AgentSettingRow, cx: Context): void {
    this.permissionOpen = null;
    if (this.expanded.has(row.key)) {
      this.expanded.delete(row.key);
    } else {
      this.expanded.add(row.key);
      this.ensureEditor(row);
    }
    this.focusKey = row.key;
    this.handle.focus();
    cx.notify();
  }

  cancelEdit(row: AgentSettingRow, cx: Context): void {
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
      this.pendingProgramsText = undefined;
    }
    cx.notify();
  }

  reloadAllFromDisk(rows: AgentSettingRow[], cx: Context): void {
    if (this.pendingProgramsText !== undefined) this.applyPrograms(this.pendingProgramsText);
    this.pendingProgramsText = undefined;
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

  reloadRow(row: AgentSettingRow, cx: Context): void {
    const editor = this.editors.get(row.key);
    if (!editor) return;
    if (this.pendingProgramsText !== undefined && !this.anyOtherDirty(row.key)) {
      this.applyPrograms(this.pendingProgramsText);
      this.pendingProgramsText = undefined;
      this.externalConflict = false;
    }
    this.cancelEdit(row, cx);
    this.syncEditors();
    cx.notify();
  }

  anyOtherDirty(exceptKey: string): boolean {
    for (const [key, editor] of this.editors) if (key !== exceptKey && editor.dirty) return true;
    return false;
  }

  async save(row: AgentSettingRow, cx: Context): Promise<void> {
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

  async reset(row: AgentSettingRow, cx: Context): Promise<void> {
    if (!row.builtin || !row.defaultCmd) return;
    await this.writeRun(row, null, cx);
  }

  async writeRun(row: AgentSettingRow, newRun: string[] | null, cx: Context): Promise<void> {
    const editor = this.editors.get(row.key);
    if (!editor) return;
    this.writeError = null;
    const latest = await readTextFile(PROGRAMS).catch(() => this.programsText);
    if (latest !== this.programsText && !editor.force) {
      editor.conflict = true;
      this.pendingProgramsText = latest;
      this.externalConflict = true;
      this.writeError = "programs.json changed on disk. Review the file, then reload or overwrite.";
      cx.notify();
      return;
    }
    const base = latest === undefined ? this.programsText : latest;
    const written = writeRunOverride(base, row.key, newRun);
    if ("error" in written) {
      editor.error = written.error;
      cx.notify();
      return;
    }
    try {
      await writeTextFile(PROGRAMS, written.text, base ?? null);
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
    this.pendingProgramsText = undefined;
    this.externalConflict = false;
    editor.dirty = false;
    editor.error = null;
    editor.conflict = false;
    editor.force = false;

    this.loadEditorRun(editor, newRun ?? defaultRun(row.key) ?? row.run);
    this.savedKey = row.key;
    cx.timer.after(SAVED_NOTICE_MS, () => {
      if (this.savedKey === row.key) {
        this.savedKey = null;
        cx.notify();
      }
    });

    this.refreshing = false;
    this.refresh(cx);
  }

  async commandPath(command: string): Promise<string | null> {
    try {
      const shell = await this.shellPath();
      const result = await exec(
        shell,
        checkArgs(shell, commandPathScript(shell), [command], false),
        { timeout: COMMAND_PATH_MS },
      );
      return result.code === 0 ? parseCommandPath(result.stdout) : null;
    } catch {
      return null;
    }
  }

  async realPath(path: string | null | undefined): Promise<string | null> {
    if (!path?.startsWith("/")) return null;
    const result = await exec("realpath", [path], { timeout: REAL_PATH_MS });
    return result.code === 0 ? parseCommandPath(result.stdout) : null;
  }

  async npmStatusFor(row: AgentSettingRow): Promise<NpmStatus> {
    const method = installMethodFor(row.key);
    if (!method) return { method: null, managed: false };
    const override = readRunOverride(await readTextFile(PROGRAMS), row.key);
    if ("error" in override) throw new Error(override.error);
    const executable = (override.run ?? row.defaultCmd ?? row.run)[0];
    const path = await this.commandPath(executable);
    if (!path) return { method, path: null, managed: false };
    const npm = await this.commandPath("npm");
    if (!npm) return { method, path, managed: false };
    const global = await exec(npm, ["root", "-g"], { timeout: NPM_ROOT_MS });
    const [real, root] = await Promise.all([
      this.realPath(path),
      this.realPath(global.code === 0 ? global.stdout.trim() : null),
    ]);
    const managed = npmManaged(path, real, root, method.package);
    if (managed && root && real) return { method, path, npm, root, real, managed: true };
    return { method, path, npm, root, real, managed: false };
  }

  async recheckAgent(key: string): Promise<boolean> {
    const fresh = await this.freshInstallCheck();
    if (!fresh) throw new Error("There is no executable to check.");
    this.agents = applyFreshInstalled(this.agents, fresh);
    this.cache();
    this.lastChecked = Date.now();
    this.syncEditorsSafely();
    this.shareInventory();
    const row = this.agents.find((agent) => agent.key === key);
    return Boolean(row?.installed);
  }

  requestUninstall(row: AgentSettingRow, cx: Context): void {
    if (this.action?.phase === "running" || this.uninstall?.phase === "checking") return;
    this.uninstall = { key: row.key, phase: "checking", message: "" };
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        const running = activeSessions(terminals(), row.key, row.run);
        if (running.length) {
          this.uninstall = {
            key: row.key,
            phase: "error",
            message: `Close ${running.length} active ${row.name} session${running.length === 1 ? "" : "s"} first. Uninstalling while a session runs can break it.`,
          };
          return;
        }
        const status = await this.npmStatusFor(row);
        if (!status.method) {
          this.uninstall = {
            key: row.key,
            phase: "error",
            message:
              "No verified automatic uninstall is available for this CLI. Use its official install guide.",
          };
          return;
        }
        if (!status.path) {
          this.uninstall = {
            key: row.key,
            phase: "error",
            message:
              "The executable is not on PATH, so the installation method cannot be verified. Use the official install guide to remove it.",
          };
          return;
        }
        if (!status.managed) {
          this.uninstall = {
            key: row.key,
            phase: "error",
            message:
              "This executable does not belong to the expected npm package in the global root. Herdr will not guess at another uninstall method; use the official install guide.",
          };
          return;
        }
        this.uninstall = {
          key: row.key,
          phase: "confirm",
          status,
          message: "",
        };
      } catch (error) {
        this.uninstall = { key: row.key, phase: "error", message: errorText(error) };
      } finally {
        taskCx.notify();
      }
    });
  }

  cancelUninstall(cx: Context): void {
    this.uninstall = null;
    cx.notify();
  }

  confirmUninstall(row: AgentSettingRow, cx: Context): void {
    const request = this.uninstall;
    if (!request || request.key !== row.key || request.phase !== "confirm") return;
    if (this.action?.phase === "running") return;
    if (activeSessions(terminals(), row.key, [request.status.path]).length) {
      this.uninstall = { ...request, phase: "error", message: SESSION_STARTED_MESSAGE };
      cx.notify();
      return;
    }
    const command = uninstallCommand(request.status.method);
    if (!command) return;
    this.uninstall = { ...request, phase: "running" };
    this.setUninstallAction(row, "running", `Uninstalling ${request.status.method.package}…`);
    cx.notify();
    cx.spawn((taskCx) => this.runUninstall(row, request, command, taskCx));
  }

  setUninstallAction(row: AgentSettingRow, phase: string, message: string): void {
    this.action = { key: row.key, kind: "uninstall", phase, message };
  }

  async runUninstall(
    row: AgentSettingRow,
    request: ConfirmUninstallRequest,
    command: { executable: string; args: string[] },
    cx: Context,
  ): Promise<void> {
    let removed = false;
    try {
      const status = await this.npmStatusFor(row);
      const stale = this.staleUninstallMessage(row, request, status);
      if (stale) {
        this.action = null;
        this.uninstall = { ...request, phase: "error", message: stale };
        return;
      }
      if (!status.managed)
        throw new Error("The installation changed. Check it again before uninstalling.");
      const result = await exec(status.npm, command.args, { timeout: UNINSTALL_MS });
      if (result.code !== 0) {
        const detail = tail(result.stderr || result.stdout);
        this.setUninstallAction(
          row,
          "error",
          `npm exited ${result.code}${detail ? `: ${detail}` : "."}`,
        );
        this.uninstall = { ...request, phase: "error", message: "The CLI was not removed." };
        return;
      }
      removed = true;
      this.finishUninstall(row, request, await this.recheckAgent(row.key));
    } catch (error) {
      const message = removed
        ? "npm finished, but the executable could not be rechecked."
        : "Could not complete the uninstall.";
      this.setUninstallAction(row, removed ? "warning" : "error", `${message} ${errorText(error)}`);
      this.uninstall = { ...request, phase: "error", message };
    } finally {
      cx.notify();
    }
  }

  staleUninstallMessage(
    row: AgentSettingRow,
    request: ConfirmUninstallRequest,
    status: NpmStatus,
  ): string | null {
    const confirmed = request.status;
    if (!status.managed || INSTALL_IDENTITY.some((field) => status[field] !== confirmed[field])) {
      return "The installation changed. Check it again before uninstalling.";
    }
    if (activeSessions(terminals(), row.key, [status.path]).length) return SESSION_STARTED_MESSAGE;
    return null;
  }

  finishUninstall(
    row: AgentSettingRow,
    request: ConfirmUninstallRequest,
    stillInstalled: boolean,
  ): void {
    if (stillInstalled) {
      this.setUninstallAction(
        row,
        "warning",
        "npm finished, but the executable is still detected. It may have another copy on PATH.",
      );
      this.uninstall = { ...request, phase: "error", message: "The executable is still detected." };
    } else {
      this.setUninstallAction(
        row,
        "done",
        "Uninstalled. Its command override and settings were left untouched.",
      );
      this.uninstall = null;
    }
  }

  toggleEnabled(row: Pick<AgentToggleRow, "key"> & { installed?: boolean }, cx: Context): void {
    if (!row.installed || this.herdrEnvSaving) return;
    if (this.managerError) return;
    cx.spawn(async (taskCx) => {
      const latest = await readTextFile(MANAGER).catch(() => this.managerText);
      const base = latest === undefined ? this.managerText : latest;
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
        await writeTextFile(MANAGER, text, base ?? null);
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

  setHerdrEnv(enabled: boolean, cx: Context): void {
    if (this.herdrEnvSaving || this.persisting || this.managerError || this.herdrEnv === enabled)
      return;
    this.herdrEnvSaving = true;
    cx.spawn(async (taskCx) => {
      try {
        const latest = await readTextFile(MANAGER).catch(() => this.managerText);
        const base = latest === undefined ? this.managerText : latest;
        const parsed = parseManagerConfig(base);
        if ("error" in parsed) {
          this.managerError = parsed.error;
          return;
        }
        const text = serializeManagerConfig(parsed.disabled, parsed.permissions, enabled);
        await writeTextFile(MANAGER, text, base ?? null);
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

  permissionBlocked(cx: Context): boolean {
    if (!this.anyDirty()) return false;
    this.flashPermission(
      "Save or cancel your command edits first: a permission change rewrites the same command.",
      "blocked",
      cx,
    );
    return true;
  }

  flashPermission(
    text: string,
    tone: PermissionNotice["tone"],
    cx: Context,
    retry: PermissionNotice["retry"] = null,
  ): void {
    this.permissionNotice = { text, tone, retry };
    cx.notify();
    cx.timer.after(PERMISSION_NOTICE_MS, () => {
      if (this.permissionNotice?.text === text && !this.permissionNotice.retry) {
        this.permissionNotice = null;
        cx.notify();
      }
    });
  }

  permissionReady(cx: Context): boolean {
    if (this.herdrEnvSaving) {
      this.flashPermission("Wait for the agent environment setting to save first.", "blocked", cx);
      return false;
    }
    if (this.programsError) {
      this.flashPermission(
        "programs.json is invalid; fix it before changing permissions.",
        "blocked",
        cx,
      );
      return false;
    }
    if (this.managerError) {
      this.flashPermission(
        "agent-manager.json is invalid; fix it before changing permissions.",
        "blocked",
        cx,
      );
      return false;
    }
    return true;
  }

  setPermissionMenu(id: string, open: boolean, cx: Context): void {
    if (open) this.permissionOpen = id;
    else if (this.permissionOpen === id) this.permissionOpen = null;
    this.permissionActive = -1;
    cx.notify();
  }

  permissionMenuItems(): ReturnType<typeof defaultPermissionItems> {
    const rows = this.allRows().all;
    if (this.permissionOpen === "default")
      return defaultPermissionItems(
        this,
        rows.filter((row) => row.supports),
      );
    const row = rows.find((candidate) => candidate.key === this.permissionOpen);
    return row ? agentPermissionItems(this, row) : [];
  }

  onPermissionKey(key: string, cx: Context): boolean {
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

  async writePrograms(runs: ReadonlyMap<string, string[]> | null, cx: Context): Promise<boolean> {
    if (!runs || runs.size === 0) return true;
    const latest = await readTextFile(PROGRAMS).catch(() => this.programsText);
    const base = latest === undefined ? this.programsText : latest;
    const written = writeRunOverrides(base, [...runs]);
    if ("error" in written) {
      this.flashPermission(written.error, "blocked", cx);
      return false;
    }
    try {
      await writeTextFile(PROGRAMS, written.text, base ?? null);
    } catch (error) {
      this.flashPermission(
        `Could not save programs.json: ${errorText(error)}. Nothing was changed.`,
        "blocked",
        cx,
      );
      return false;
    }

    if (!this.pendingPermissions) this.programsText = written.text;
    this.programsError = null;
    this.pendingProgramsText = undefined;
    this.externalConflict = false;
    this.writeError = null;
    return true;
  }

  async writePermissions(next: Permissions, cx: Context): Promise<boolean> {
    const latest = await readTextFile(MANAGER).catch(() => this.managerText);
    const base = latest === undefined ? this.managerText : latest;
    const parsed = parseManagerConfig(base);
    if ("error" in parsed) {
      this.writeError = `agent-manager.json is invalid: ${parsed.error}`;
      return false;
    }
    const text = serializeManagerConfig(parsed.disabled, next, parsed.herdrEnv);
    try {
      await writeTextFile(MANAGER, text, base ?? null);
    } catch (error) {
      this.flashPermission(
        `Could not save agent-manager.json: ${errorText(error)}. The command change is kept.`,
        "blocked",
        cx,
      );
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

  applyPermissionChange(
    runs: ReadonlyMap<string, string[]>,
    permissions: Permissions,
    cx: Context,
  ): boolean {
    if (runs.size > 0) {
      const written = writeRunOverrides(this.programsText, [...runs]);
      if ("error" in written) {
        this.flashPermission(written.error, "blocked", cx);
        return false;
      }
      this.applyPrograms(written.text);
    }
    this.permissions = permissions;
    this.pendingRuns ??= new Map();
    for (const [key, command] of runs) this.pendingRuns.set(key, command);
    this.pendingPermissions = permissions;
    this.persisting = (this.persisting ?? 0) + 1;
    return true;
  }

  persistPermissions(cx: Context, retry: (cx: Context) => Promise<boolean>): Promise<boolean> {
    const flush = async () => {
      const runs = this.pendingRuns ?? new Map();
      const permissions = this.pendingPermissions;
      if (!permissions) return true;
      this.pendingRuns = new Map();
      this.pendingPermissions = null;
      return (await this.writePrograms(runs, cx)) && (await this.writePermissions(permissions, cx));
    };
    const done = (this.writeChain ?? Promise.resolve()).then(flush);
    this.writeChain = done.then(
      () => {},
      () => {},
    );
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

  async reloadFromDisk(cx: Context): Promise<void> {
    const [programs, manager] = await Promise.all([readFile(PROGRAMS), readFile(MANAGER)]);
    if (programs !== undefined) {
      this.programsText = undefined;
      this.applyPrograms(programs);
    }
    if (manager !== undefined) {
      this.managerText = undefined;
      this.applyManager(manager);
    }
    cx.notify();
  }

  async setDefaultPermission(choice: PermissionChoice, cx: Context): Promise<boolean> {
    this.permissionOpen = null;
    if (!this.permissionReady(cx) || this.permissionBlocked(cx)) return false;
    const plan = planDefaultPermission(
      this.allRows().all.filter((row) => row.supports),
      choice,
    );

    if (!this.applyPermissionChange(plan.runs, { default: choice, overrides: {} }, cx))
      return false;
    this.flashPermission(defaultPermissionNotice(plan), "muted", cx);
    return this.persistPermissions(cx, (retryCx) => this.setDefaultPermission(choice, retryCx));
  }

  async setAgentPermission(
    row: AgentSettingRow,
    choice: PermissionChoice | "default",
    cx: Context,
  ): Promise<boolean> {
    this.permissionOpen = null;
    if (!this.permissionReady(cx) || this.permissionBlocked(cx)) return false;
    const permissions = this.currentPermissions();
    const target = choice === "default" ? permissions.default : choice;
    if (!(permissionChoices(row.key) ?? []).includes(target)) return false;
    const next = withPermission(row.key, row.run, target);
    const runs = next && !sameRun(next, row.run) ? new Map([[row.key, next]]) : new Map();
    const overrides = { ...permissions.overrides };
    if (choice === "default") delete overrides[row.key];
    else overrides[row.key] = choice;
    if (!this.applyPermissionChange(runs, { default: permissions.default, overrides }, cx))
      return false;
    this.flashPermission(
      `${row.name} now uses ${PERMISSION_LABELS[target].toLowerCase()}.`,
      "muted",
      cx,
    );
    return this.persistPermissions(cx, (retryCx) => {
      const fresh = this.allRows().all.find((candidate) => candidate.key === row.key) ?? row;
      return this.setAgentPermission(fresh, choice, retryCx);
    });
  }

  makeCard(id: string | null, record: ProviderRecord | null): ProviderCard {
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
      fetched: { link: "", path: "" },
    };
    card.key.set_masked(true);
    this.fillCard(card, record);
    for (const input of [card.name, card.host, card.key, card.link]) {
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

  fillCard(card: ProviderCard, record: ProviderRecord | null): void {
    card.name.set_value(record?.name ?? "");
    card.host.set_value(record?.host ?? "");
    card.key.set_value("");
    const link = recordLink(record);
    card.link.set_value(link);
    const info = linkInfo(link);

    card.fetched = { link: "error" in info ? "" : info.link, path: record?.iconPath ?? "" };
  }

  applyProviders(text: string | null | undefined, readAt = Date.now()): boolean {
    if (text === undefined || text === this.providerText || readAt <= this.providerWrittenAt)
      return false;
    this.providerText = text;
    const parsed = parseProviderFile(text);
    this.providers = "error" in parsed ? {} : parsed.providers;
    this.providersError = "error" in parsed ? parsed.error : null;
    this.reconcileProviderCards();
    return true;
  }

  reconcileProviderCards(): void {
    for (const id of [...this.cards.keys()]) {
      if (!Object.hasOwn(this.providers, id)) {
        this.cards.delete(id);
        this.providerHealth.delete(id);
      }
    }
    if (this.selectedProviderId && !Object.hasOwn(this.providers, this.selectedProviderId))
      this.selectedProviderId = null;
    for (const [id, record] of Object.entries(this.providers)) {
      const card = this.cards.get(id);
      if (!card) this.cards.set(id, this.makeCard(id, record));
      else if (!card.touched) this.fillCard(card, record);
    }
    if (!this.selectedProviderId && this.railSelection === "providers" && !this.adding)
      this.selectedProviderId = Object.keys(this.providers)[0] ?? null;
  }

  providerHealthState(id: string): ProviderHealth {
    return (
      this.providerHealth.get(id) ??
      (this.providers[id]?.verifiedAt
        ? {
            state: "healthy",
            checkedAt: this.providers[id].verifiedAt,
            models: this.providers[id].models,
          }
        : { state: "unknown", models: this.providers[id]?.models ?? [] })
    );
  }

  selectProvider(id: string | null, cx?: Context): void {
    this.selectedProviderId = id;
    if (id) this.refreshProviderHealth(id, cx);
    cx?.notify();
  }

  async refreshProviderHealth(id: string, cx?: Context): Promise<void> {
    const record = this.providers[id];
    if (!record || this.providerChecks.has(id)) return;
    this.providerChecks.add(id);
    const previous = this.providerHealthState(id);
    this.providerHealth.set(id, { ...previous, state: "checking" });
    cx?.notify();
    const result = await this.testProvider(record.host, record.apiKey);
    this.providerChecks.delete(id);
    if (this.providers[id] !== record) return;
    this.providerHealth.set(
      id,
      result.ok
        ? { state: "healthy", checkedAt: new Date().toISOString(), models: result.models }
        : {
            state: "unhealthy",
            checkedAt: new Date().toISOString(),
            models: previous.models ?? record.models ?? [],
            error: result.error,
          },
    );
    cx?.notify();
  }

  showCardStatus(card: ProviderCard, cx: Context | undefined, tone: string, text: string): void {
    card.status = { tone, text };
    cx?.notify();
  }

  async linkChanged(card: ProviderCard, cx: Context): Promise<void> {
    const info = linkInfo(card.link.value());
    if ("error" in info) return this.showCardStatus(card, cx, "blocked", info.error);
    const name = card.name.value().trim();
    if (info.name && (name === "" || name === card.autoName)) {
      card.name.set_value(info.name);
      card.autoName = info.name;
    }
    card.status = info.iconUrl ? { tone: "muted", text: "Finding the icon…" } : null;
    cx?.notify();
    await this.refreshIcon(card, info);
    if (card.status?.text === "Finding the icon…") card.status = null;
    cx?.notify();
  }

  readCardInput(card: ProviderCard): ProviderInput {
    const host = validateHost(card.host.value());
    if ("error" in host) return { error: host.error };
    const previous = card.id ? this.providers[card.id] : null;

    const key = card.key.value().trim() || previous?.apiKey || "";
    if (!key) return { error: "Enter the API key." };
    const info = linkInfo(card.link.value());
    if ("error" in info) return { error: info.error };
    const name = card.name.value().trim() || info.name || new URL(host.host).hostname;
    return { host: host.host, key, info, name };
  }

  async saveCard(card: ProviderCard, cx: Context): Promise<void> {
    if (card.testing || card.retired) return;
    const input = this.readCardInput(card);
    if ("error" in input) return this.showCardStatus(card, cx, "blocked", input.error);
    card.testing = true;
    card.status = null;
    cx?.notify();
    try {
      const verdict = await this.testProvider(input.host, input.key);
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
        modelInfo: verdict.modelInfo ?? {},
      });
      if (saved) this.adoptSavedCard(card, saved);
    } catch (error) {
      this.showCardStatus(card, cx, "blocked", errorText(error) || "Could not save provider.");
    } finally {
      card.testing = false;
      cx?.notify();
    }
  }

  adoptSavedCard(card: ProviderCard, saved: SavedProvider): void {
    if (!card.id) {
      const wasActiveDraft = this.adding === card && this.railSelection === "providers";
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
      models: saved.record.models,
    });
    card.touched = false;
    card.replacing = false;
    card.reveal = false;
    card.key.set_masked(true);
    card.key.set_value("");
    card.status = saved.error
      ? { tone: "blocked", text: saved.error }
      : { tone: "done", text: `Saved · ${saved.record.models.length} models` };
  }

  async testProvider(
    host: string | undefined,
    key: string | undefined,
  ): Promise<ReturnType<typeof judgeModels>> {
    if (/[\r\n]/.test(String(key))) return judgeModels(0, "");
    const made = await exec("mktemp", ["-d", `${appHome()}/.provider-test.XXXXXX`], {
      timeout: CURL_TIMEOUT_MS,
    }).catch(() => null);
    const dir = String(made?.stdout ?? "").trim();
    if (made?.code !== 0 || !dir.startsWith(`${appHome()}/.provider-test.`))
      return judgeModels(0, "");
    const headers = `${dir}/headers`;
    try {
      await writeTextFile(headers, `Authorization: Bearer ${key}\n`, null);
      const privateFile = await exec("chmod", ["600", headers], { timeout: CURL_TIMEOUT_MS });
      if (privateFile.code !== 0) return judgeModels(0, "");
      const result = await exec(
        "curl",
        [
          "-q",
          "-sS",
          "--max-time",
          String(CURL_MAX_SECONDS),
          "-w",
          "\n%{http_code}",
          "-H",
          `@${headers}`,
          `${host}/models`,
        ],
        { timeout: CURL_TIMEOUT_MS },
      );
      const text = result.stdout ?? "";
      const cut = text.lastIndexOf("\n");
      const status = Number(text.slice(cut + 1).trim());
      return judgeModels(Number.isFinite(status) ? status : 0, text.slice(0, cut));
    } catch {
      return judgeModels(0, "");
    } finally {
      await exec("rm", ["-rf", dir]).catch(() => {});
    }
  }

  async saveProvider(
    card: ProviderCard,
    { name, host, key, link, models, modelInfo }: ProviderSaveInput,
  ): Promise<SavedProvider | undefined> {
    const text = await readTextFile(PROVIDERS).catch(() => null);
    const parsed = parseProviderFile(text);
    if ("error" in parsed) {
      this.showCardStatus(card, undefined, "blocked", parsed.error);
      return;
    }
    const id = card.id ?? slugId(name, Object.keys(parsed.providers));
    const previous = Object.hasOwn(parsed.providers, id) ? parsed.providers[id] : null;

    const iconPath = card.fetched.link === link ? card.fetched.path : "";
    const record = {
      name,
      host,
      apiKey: key,
      link,
      iconPath,
      verifiedAt: new Date().toISOString(),
      models,
      modelInfo,

      selectedModel: previous?.selectedModel ?? {},
    };
    parsed.providers[id] = record;
    const next = serializeProviderFile(parsed.providers);
    try {
      await writeProviderFile({ appHome, exec, writeTextFile }, next, text);
    } catch {
      this.showCardStatus(card, undefined, "blocked", "Could not write model-providers.json.");
      return;
    }
    this.providerText = next;
    this.providerWrittenAt = Date.now();
    this.providers = parsed.providers;

    const stale = ownedIcon(previous?.iconPath);
    if (stale && stale !== iconPath) await removeFile(stale);
    return { id, record, error: null };
  }

  async deleteProvider(card: ProviderCard, cx: Context): Promise<void> {
    if (card.testing) return;
    const text = await readTextFile(PROVIDERS).catch(() => null);
    const parsed = parseProviderFile(text);
    if ("error" in parsed) return this.showCardStatus(card, cx, "blocked", parsed.error);
    const id = card.id;
    if (!id) return this.showCardStatus(card, cx, "blocked", "No provider is saved.");
    const record = Object.hasOwn(parsed.providers, id) ? parsed.providers[id] : null;
    if (!record) return this.showCardStatus(card, cx, "blocked", "No provider is saved.");
    delete parsed.providers[id];
    const next = serializeProviderFile(parsed.providers);
    try {
      await writeProviderFile({ appHome, exec, writeTextFile }, next, text);
    } catch {
      return this.showCardStatus(card, cx, "blocked", "Could not write model-providers.json.");
    }
    this.providerText = next;
    this.providerWrittenAt = Date.now();
    this.providers = parsed.providers;
    this.providerHealth.delete(id);
    if (this.selectedProviderId === id)
      this.selectedProviderId = Object.keys(this.providers)[0] ?? null;

    for (const path of new Set([record.iconPath, card.fetched.path])) {
      const stale = ownedIcon(path);
      if (stale) await removeFile(stale);
    }
    this.cards.delete(id);
    cx?.notify();
  }

  async resolveIconUrl(info: ProviderLinkInfo): Promise<string> {
    const url = new URL(info.link);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "github.com") {
      const html = await this.fetchIconHtml(info.link);
      const m = html.match(
        /<img[^>]+data-component="Avatar"[^>]+data-testid="github-avatar"[^>]*src="([^"]+)"/i,
      );
      if (m) return m[1];
      return info.iconUrl;
    }
    const html = await this.fetchIconHtml(url.origin);
    const fromHtml = iconFromHtml(html, url.origin);
    if (fromHtml) return fromHtml;
    return info.iconUrl;
  }

  async fetchIconHtml(url: string): Promise<string> {
    try {
      const result = await exec(
        "curl",
        [
          "-q",
          "-fsL",
          "--proto",
          "=https",
          "--proto-redir",
          "=https",
          "--max-time",
          String(CURL_MAX_SECONDS),
          "--max-filesize",
          String(ICON_HTML_MAX_BYTES),
          url,
        ],
        { timeout: CURL_TIMEOUT_MS },
      );
      return result.code === 0 ? (result.stdout ?? "") : "";
    } catch {
      return "";
    }
  }

  refreshIcon(card: ProviderCard, info: ProviderLinkInfo): Promise<void> {
    if (card.retired) return Promise.resolve();
    card.iconWork = card.iconWork.then(() => this.updateIconPreview(card, info));
    return card.iconWork;
  }

  async previewIconPath(card: ProviderCard, info: ProviderLinkInfo): Promise<string | null> {
    let iconUrl = info.iconUrl;
    if (iconUrl) {
      try {
        iconUrl = await this.resolveIconUrl(info);
      } catch {
        iconUrl = info.iconUrl;
      }
    }
    if (card.retired) return null;
    const path = iconUrl ? await this.fetchProviderIcon(iconUrl) : null;
    if (card.retired) return path;
    if (path || !info.iconUrl || iconUrl === info.iconUrl) return path;
    return this.fetchProviderIcon(info.iconUrl);
  }

  async updateIconPreview(card: ProviderCard, info: ProviderLinkInfo): Promise<void> {
    if (card.retired || card.fetched.link === info.link) return;
    const path = await this.previewIconPath(card, info);
    if (card.retired) {
      const retiredIcon = ownedIcon(path);
      if (retiredIcon) await removeFile(retiredIcon);
      return;
    }

    const old = ownedIcon(card.fetched.path);
    const savedIcon = card.id ? this.providers[card.id]?.iconPath : undefined;
    if (old && old !== ownedIcon(savedIcon)) await removeFile(old);
    card.fetched = { link: info.link, path: path ?? "" };
  }

  async fetchProviderIcon(url: string): Promise<string | null> {
    const dir = `${appHome()}/${ICON_DIR}`;
    const path = `${dir}/icon-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.png`;
    const partial = `${path}.download`;
    const drop = () => removeFile(partial);
    try {
      await exec("mkdir", ["-p", dir]);
      const result = await exec(
        "curl",
        [
          "-q",
          "-sL",
          "--proto",
          "=https",
          "--proto-redir",
          "=https",
          "--max-time",
          String(CURL_MAX_SECONDS),
          "--max-filesize",
          String(ICON_MAX_BYTES),
          "-o",
          partial,
          "-w",
          "\n%{http_code}",
          url,
        ],
        { timeout: CURL_TIMEOUT_MS },
      );
      const text = result.stdout ?? "";
      const status = Number(text.slice(text.lastIndexOf("\n") + 1).trim());
      const head = (
        await exec("xxd", ["-p", "-l", String(MAGIC_PROBE_BYTES), partial]).catch(() => ({
          stdout: "",
        }))
      ).stdout.trim();
      if (
        result.code !== 0 ||
        status !== 200 ||
        !IMAGE_MAGIC.some((magic) => head.startsWith(magic))
      ) {
        await drop();
        return null;
      }
      if (head.startsWith(ICO_MAGIC)) {
        const converted = await exec("sips", ["-s", "format", "png", partial, "--out", path]);
        await drop();
        return converted.code ? null : path;
      }
      await exec("mv", ["-f", partial, path]);
      return path;
    } catch {
      await drop();
      return null;
    }
  }

  onKey(event: { key?: string }, cx: Context): boolean {
    if (this.typing) return false;
    const key = String(event.key ?? "");
    if (this.permissionOpen && this.onPermissionKey(key, cx)) return true;
    const rows: Array<{ key: string; installed?: boolean }> = [
      { key: "global" },
      ...railRows(this.allRows().all),
      ...this.unofficialRows(),
      { key: "providers" },
    ];
    const at = Math.max(
      0,
      rows.findIndex((row) => row.key === this.railSelection),
    );
    const move = rowMove(key);
    if (move) this.selectRail(rows[move(at, rows.length)].key, cx);
    else if (key === "enter") this.selectRail(rows[at].key, cx);
    else if (key === "space" || key === " ") {
      if (rows[at].installed) this.toggleEnabled(rows[at], cx);
    } else if (key.toLowerCase() === "r") this.refresh(cx);
    else return false;
    return true;
  }

  applyRowKey(
    key: string,
    {
      rows,
      at,
      current,
    }: {
      rows: Array<{ key: string; installed?: boolean }>;
      at: number;
      current: { key: string; installed?: boolean };
    },
    cx: Context,
  ): boolean {
    const move = rowMove(key);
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

  button(
    id: string,
    label: string,
    t: PartsTheme,
    onClick: (event: unknown, cx: Context) => void,
    options: {
      disabled?: boolean;
      height?: number;
      px?: number;
      primary?: boolean;
      color?: ColorTokens["foreground"];
      size?: number;
    } = {},
  ) {
    return Button.new(id)
      .disabled(Boolean(options.disabled))
      .h(options.height ?? 28)
      .px(options.px ?? 10)
      .gap(6)
      .flex_none()
      .items_center()
      .justify_center()
      .rounded(6)
      .border_1()
      .border_color(options.primary ? t.accent : t.border)
      .bg(options.primary ? t.solid : "#00000000")
      .text_size(options.size ?? 12)
      .font_medium()
      .text_color(options.primary ? t.solid_foreground : (options.color ?? t.foreground))
      .when(!options.disabled, (el) =>
        el.cursor_pointer().hover((s) => s.bg(options.primary ? t.solid : t.hover)),
      )
      .when(options.disabled, (el) => el.opacity(0.45))
      .role("button")
      .accessibility_label(label)
      .tooltip(label)
      .when(!options.disabled, (el) => el.on_click((event, cx) => onClick(event, cx)))
      .child(label);
  }

  toggle(row: AgentToggleRow, t: PartsTheme): NativeElement {
    const installed = Boolean(row.installed);
    const on = installed && row.enabled;
    const verb = on ? "Disable" : "Enable";
    return div()
      .id(`${AGENT_SETTINGS__AGENT_AVAILABILITY_SWITCH_ID_PREFIX}${row.key}`)
      .w(36)
      .h(20)
      .flex_none()
      .flex()
      .items_center()
      .p(2)
      .rounded_full()
      .bg(on ? t.foreground : t.input)
      .when(installed, (el) => el.cursor_pointer())
      .when(!installed, (el) => el.opacity(0.45))
      .role("switch")
      .checked(on)
      .accessibility_label(
        installed ? `${row.name} availability` : `${row.name} is unavailable; not installed`,
      )
      .tooltip(
        installed
          ? `${verb} ${row.name}`
          : `Install ${row.name} first; this switch is unavailable until its CLI is installed`,
      )
      .when(installed, (el) =>
        el.on_click((_event, cx) => {
          cx.stop_propagation();
          this.toggleEnabled(row, cx);
        }),
      )
      .child(
        h_flex()
          .w_full()
          .items_center()
          .when(on, (el) => el.justify_end())
          .when(!on, (el) => el.justify_start())
          .child(
            div()
              .size(16)
              .rounded_full()
              .bg(on ? t.background : t.muted),
          ),
      );
  }

  catalog(
    rows: AgentSettingRow[],
    t: PartsTheme,
    listName: "installed" | "available",
  ): NativeElement {
    const viewport = listViewportHeight(
      rows.length,
      rows.some((row) => this.expanded.has(row.key)),
    );
    const id = `${AGENT_SETTINGS__AGENT_CATALOG_LIST_ID_PREFIX}${listName}`;
    const list = v_flex()
      .id(id)
      .track_scroll(listName === "installed" ? this.installedScroll : this.availableScroll)
      .w_full()
      .pl(10)
      .pr(18)
      .when(viewport, (el) => el.absolute().inset_0().overflow_y_scroll())
      .children(rows.map((row, index) => this.row(row, t, index === rows.length - 1)));
    return div()
      .w_full()
      .flex_none()
      .relative()
      .rounded(10)
      .border_1()
      .border_color(t.border)
      .bg(t.surface)
      .overflow_hidden()

      .when(viewport, (el) =>
        el.h(viewport ?? 0).on_scroll_wheel((_e, cx) => cx.stop_propagation()),
      )
      .child(list)
      .when(viewport, (el) => el.child(Scrollbar.vertical(id).absolute().inset_0()));
  }

  unofficialRow(t: PartsTheme, installed: boolean): NativeElement {
    const row = {
      key: "freebuff",
      name: "FreeBuff CLI",
      installed,
      enabled: Boolean(installed) && !this.disabled.has("freebuff"),
    };
    const mono = monoFont();
    return div()
      .w_full()
      .flex_none()
      .rounded(10)
      .border_1()
      .border_color(t.border)
      .bg(t.surface)
      .child(
        h_flex()
          .w_full()
          .h(LIST_ROW_HEIGHT - 12)
          .my(6)
          .px(18)
          .gap(12)
          .items_center()
          .child(
            h_flex()
              .w(32)
              .h(32)
              .flex_none()
              .items_center()
              .justify_center()
              .rounded(8)
              .border_1()
              .border_color(t.border)
              .child(
                icon(
                  { name: "freebuff", icon: "mods/orca-assets/freebuff--orca-tab-dropdown.png" },
                  18,
                  t,
                ),
              ),
          )
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .gap(3)
              .child(div().text_size(13).font_medium().text_color(t.foreground).child("freebuff"))
              .child(
                div()
                  .min_w(0)
                  .truncate()
                  .font_family(mono)
                  .text_size(11)
                  .text_color(t.muted)
                  .child("freebuff"),
              ),
          )
          .child(this.toggle(row, t)),
      );
  }

  commandLine(row: AgentSettingRow, t: PartsTheme, quiet: boolean): NativeElement {
    const mono = monoFont();
    const effective = formatArgv(row.run);
    const commandText = () =>
      div().min_w(0).truncate().font_family(mono).text_size(11).text_color(t.muted);
    if (!row.customized || !row.defaultCmd)
      return commandText()
        .when(quiet, (el) => el.opacity(0.45))
        .child(effective);
    const fallback = commandText().child(effective);
    return h_flex()
      .min_w(0)
      .gap(6)
      .when(quiet, (el) => el.opacity(0.45))
      .child(
        div()
          .flex_none()
          .font_family(mono)
          .text_size(11)
          .text_color(t.dim)
          .line_through()
          .child(formatArgv(row.defaultCmd)),
      )
      .when(row.override, (el) =>
        el.child(div().flex_none().text_size(11).text_color(t.dim).child("→")).child(fallback),
      );
  }

  row(row: AgentSettingRow, t: PartsTheme, last = false): NativeElement {
    return agentSettingsListItem(this, row, t, last);
  }

  providersView(): NativeElement {
    return providersPageView(this);
  }

  providerCard(card: ProviderCard, t: PartsTheme): NativeElement {
    return providerCardView(this, card, t);
  }

  modelProvidersCard(t: PartsTheme): NativeElement {
    return modelProvidersView(this, t);
  }

  async readLiteLLMStatus(): Promise<void> {
    try {
      const result = await exec(
        "python3",
        [`${appHome()}/${LITELLM_GATEWAY_SCRIPT}`, appHome(), "status"],
        { timeout: 15000 },
      );
      if (result?.code !== 0) throw new Error("status");
      const status = JSON.parse(result.stdout);
      this.litellmStatus = status;
      this.litellmEnabled = status.enabled === true;
      this.litellmMode = ["remote", "quickstart"].includes(status.mode) ? status.mode : "local";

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

  async refreshLiteLLMStatus(cx: Context): Promise<void> {
    if (this.litellmBusy) return;
    this.litellmBusy = true;
    this.litellmError = null;
    cx.notify();
    await this.readLiteLLMStatus();
    this.litellmBusy = false;
    cx.notify();
  }

  async setLiteLLMMode(mode: (typeof LITELLM_MODES)[number], cx: Context): Promise<void> {
    if (
      this.litellmBusy ||
      this.litellmEnabled ||
      !LITELLM_MODES.includes(mode) ||
      mode === this.litellmMode
    )
      return;
    this.litellmBusy = true;
    this.litellmError = null;
    cx.notify();
    try {
      const result = await exec("python3", [
        `${appHome()}/${LITELLM_GATEWAY_SCRIPT}`,
        appHome(),
        mode,
      ]);
      if (result?.code !== 0)
        throw new Error(litellmErrorDetail(result, "Could not save LiteLLM mode."));
      this.litellmMode = mode;
      await this.readLiteLLMStatus();
    } catch (error) {
      this.litellmError = errorText(error) || "Could not save LiteLLM mode.";
    } finally {
      this.litellmBusy = false;
      cx.notify();
    }
  }
  async saveRemoteLiteLLM(cx: Context): Promise<void> {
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
    let dir;
    try {
      const staged = await this.stageRemoteLiteLLM(host, apiKey);
      dir = staged.dir;
      if ("error" in staged) throw new Error(staged.error);
      this.applyRemoteStatus(await this.checkRemoteLiteLLM(staged.path));
    } catch (error) {
      this.litellmError = errorText(error) || "Could not save existing LiteLLM settings.";
    } finally {
      if (dir) await exec("rm", ["-rf", dir]).catch(() => {});
      this.litellmBusy = false;
      cx.notify();
    }
  }

  async stageRemoteLiteLLM(
    host: string,
    apiKey: string,
  ): Promise<{ dir: string; error: string } | { dir: string; path: string }> {
    const made = await exec("mktemp", ["-d", `${appHome()}/.litellm-settings.XXXXXX`]);
    const dir = String(made?.stdout ?? "").trim();
    if (made?.code !== 0 || !dir.startsWith(`${appHome()}/.litellm-settings.`))
      return { dir, error: "stage" };
    if ((await exec("chmod", ["700", dir])).code !== 0) return { dir, error: "permissions" };
    const path = `${dir}/remote.json`;
    try {
      await writeTextFile(path, JSON.stringify({ host, apiKey }), null);
      if ((await exec("chmod", ["600", path])).code !== 0) return { dir, error: "permissions" };
      return { dir, path };
    } catch (error) {
      return { dir, error: errorText(error) || "Could not save existing LiteLLM settings." };
    }
  }
  remoteInputs(): { host: string; apiKey: string; problem: string | null } {
    const host = this.litellmHost.value().trim();
    const apiKey = this.litellmApiKey.value();
    const error =
      !host || (this.litellmReplaceKey && !apiKey) || (!this.litellmHasApiKey && !apiKey)
        ? "Enter the existing LiteLLM host and API key."
        : null;
    return { host, apiKey, problem: error };
  }

  async checkRemoteLiteLLM(staged: string): Promise<LiteLLMStatus> {
    const saved = await exec(
      "python3",
      [`${appHome()}/${LITELLM_GATEWAY_SCRIPT}`, appHome(), "save-remote", staged],
      { timeout: 15000 },
    );
    let status: LiteLLMStatus | null;
    try {
      status = JSON.parse(saved?.stdout ?? "{}");
    } catch {
      status = null;
    }
    if (saved?.code !== 0 || !status)
      throw new Error(status?.error ?? "Could not save existing LiteLLM settings.");
    return status;
  }

  applyRemoteStatus(status: LiteLLMStatus): void {
    this.litellmMode = "remote";
    this.litellmEnabled = status.enabled === true;
    this.litellmStatus = status;
    this.litellmHasApiKey = status.hasApiKey === true;
    this.litellmReplaceKey = false;
    this.litellmApiKey.set_value("");
    this.litellmRemoteDirty = false;
  }
  async toggleLiteLLM(cx: Context): Promise<void> {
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
      const result = await exec("python3", [
        `${appHome()}/${LITELLM_GATEWAY_SCRIPT}`,
        appHome(),
        this.litellmEnabled ? "disable" : "enable",
      ]);
      if (result?.code !== 0)
        throw new Error(litellmErrorDetail(result, "Could not save LiteLLM setting."));
      const saved = JSON.parse(result.stdout);
      this.litellmEnabled = saved.enabled === true;
      this.litellmMode = ["remote", "quickstart"].includes(saved.mode) ? saved.mode : "local";
    } catch (error) {
      this.litellmError = errorText(error) || "Could not save LiteLLM setting.";
    } finally {
      this.litellmBusy = false;
      cx.notify();
    }
  }

  litellmEnableError(): string | null {
    if (this.litellmEnabled) return null;
    if (this.litellmMode === "remote") return this.remoteEnableError();
    if (this.litellmMode === "local") return this.localEnableError();
    if (this.litellmMode === "quickstart") return this.quickstartEnableError();
    return null;
  }

  remoteEnableError(): string | null {
    if (this.litellmRemoteDirty)
      return "Save and check the existing server before enabling LiteLLM.";
    const remote = this.litellmStatus?.remote;
    if (!remote?.healthy) return "Save and check a reachable existing server before enabling it.";
    if (remote.models.length === 0)
      return "The existing server advertises no models. Add one before enabling it.";
    return null;
  }

  localEnableError(): string | null {
    if (this.litellmStatus?.local?.usable) return null;
    return this.litellmStatus?.local?.quickstart?.usable
      ? "A local LiteLLM Gateway is running. Switch to Quickstart before enabling it."
      : "Install or repair the pinned local LiteLLM version before enabling it.";
  }

  quickstartEnableError(): string | null {
    const remote = this.litellmStatus?.remote;
    if (!remote?.healthy)
      return remote?.error ?? "Start the LiteLLM quickstart on this Mac, then check it again.";
    if (remote.models.length === 0)
      return "The quickstart advertises no models. Add one in its Admin UI before enabling it.";
    return null;
  }

  cancelNewCard(card: ProviderCard, cx: Context): boolean {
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
          const path = ownedIcon(card.fetched.path);
          if (path) await removeFile(path);
        })();
        await taskCx.sleep(1);
        this.newProviderCard = this.makeCard(null, null);
        if (this.addRequested) {
          this.addRequested = false;
          this.adding = this.newProviderCard;
          this.adding.open = true;
          this.selectedProviderId = null;
          this.railSelection = "providers";
        }
        taskCx.notify();
        await cleanup;
      });
    }
    cx.notify();
    return true;
  }

  showTerminals(): void {
    run("layout.select", { stack: "center-stack", child: TERMINALS_PAGE });
  }

  permissionsCard(rows: AgentSettingRow[], t: PartsTheme): NativeElement {
    return permissionsCardView(this, rows, t);
  }

  editor(row: AgentSettingRow, editor: AgentEditor, t: PartsTheme): NativeElement {
    return agentCommandEditorForm(this, row, editor, t);
  }

  uninstallSection(row: AgentSettingRow, t: PartsTheme): NativeElement {
    return agentUninstallSection(this, row, t);
  }

  unofficialRows(): UnofficialAgentRow[] {
    const agent = this.agents?.find((a) => a.key === "freebuff");
    const runOverride =
      this.programsText === undefined ? null : readRunOverride(this.programsText, "freebuff");
    const configured = runOverride && !("error" in runOverride) ? runOverride.run : null;
    const installed =
      typeof this.freebuffInstalled === "boolean" ? this.freebuffInstalled : agent?.installed;
    return [
      {
        key: "freebuff",
        name: "FreeBuff CLI",
        icon: "mods/orca-assets/freebuff--orca-tab-dropdown.png",
        homepage: "https://github.com/CodebuffAI/freebuff#quick-start",

        run: configured ?? agent?.run ?? ["zsh", "-lic", "exec freebuff"],
        installed,
        enabled: Boolean(installed) && !this.disabled.has("freebuff"),
        supports: false,
        permission: "own",
        permissionOverride: false,
      },
    ];
  }

  selectRail(key: string, cx: Context): void {
    this.railSelection = key;
    this.focusKey = key === "global" ? null : key;
    this.permissionOpen = null;
    this.handle?.focus();
    cx.notify();
  }

  harnessFor(
    row: AgentSettingRow,
    cx: Context,
  ): InstanceType<ReturnType<typeof createAgentConfigClass>> | { initError: string } | null {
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
          tint: row.tint,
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

  readonlyCommand(argv: readonly string[], t: PartsTheme): NativeElement {
    const previewArgv = this.herdrEnv ? ["env", "HERDR_ENV=1", ...argv] : argv;
    const command = formatArgv(previewArgv);
    return v_flex()
      .w_full()
      .gap(6)
      .child(
        h_flex()
          .items_center()
          .gap(8)
          .child(div().flex_1().font_semibold().text_color(t.foreground).child("Preview command"))
          .child(
            this.button(
              "agent-settings--copy-launch-command-button",
              "Copy",
              t,
              (_e, cx) => copyText(command, cx),
              { height: 24, px: 8 },
            ),
          ),
      )
      .child(
        div()
          .w_full()
          .p(10)
          .rounded(8)
          .border_1()
          .border_color(t.border)
          .bg(t.surface)
          .font_family((settings()?.font_family ?? "JetBrains Mono") as string)
          .text_size(11)
          .text_color(t.foreground)
          .child(command),
      )
      .child(
        div()
          .text_size(10)
          .text_color(this.herdrEnv ? t.done : t.dim)
          .child(this.herdrEnv ? "HERDR_ENV=1" : "HERDR_ENV: not set"),
      );
  }

  installationStatus(row: AgentSettingRow): string {
    if (row.installed === undefined) return "Installation not yet verified";
    if (!row.installed) return "Not installed";
    return row.enabled ? "Installed · Enabled" : "Installed · Disabled";
  }

  agentDetailHeader(row: AgentSettingRow, t: PartsTheme): NativeElement {
    const status = this.installationStatus(row);
    const guide = () =>
      row.homepage
        ? Link.new(`${AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`)
            .href(row.homepage)
            .tooltip("Open installation guide")
            .child(
              div()
                .px(12)
                .h(30)
                .flex()
                .items_center()
                .rounded(7)
                .border_1()
                .border_color(t.border)
                .text_color(t.accent)
                .child("Install"),
            )
        : div()
            .text_size(12)
            .text_color(t.muted)
            .child("No verified installation guide is available for this CLI.");
    return v_flex()
      .id(`${AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX}${row.key}`)
      .w_full()
      .gap(14)
      .child(
        h_flex()
          .items_center()
          .gap(12)
          .child(
            div()
              .size(52)
              .rounded_full()
              .bg(t.surface)
              .flex()
              .items_center()
              .justify_center()
              .child(icon(row, 32, t)),
          )
          .child(
            v_flex()
              .flex_1()
              .gap(4)
              .child(div().text_size(20).font_semibold().text_color(t.foreground).child(row.name))
              .child(
                div()
                  .text_size(11)
                  .text_color(t.muted)
                  .child(status + (row.key === "freebuff" ? " · Unofficial" : " · Official")),
              ),
          )
          .when(row.installed === false, (el) => el.child(guide())),
      );
  }

  agentDetail(row: AgentSettingRow, t: PartsTheme, cx: Context): NativeElement {
    const detail = this.agentDetailHeader(row, t);
    if (!row.installed)
      return detail.child(
        v_flex()
          .gap(8)
          .p(16)
          .rounded(8)
          .border_1()
          .border_color(t.border)
          .bg(t.surface)
          .child(
            div()
              .text_size(13)
              .text_color(t.foreground)
              .child(
                row.installed === undefined
                  ? "Refresh to verify this CLI."
                  : "Install this CLI to configure its harness.",
              ),
          )
          .when(row.installed === false, (el) =>
            el.child(
              div()
                .text_size(11)
                .text_color(t.muted)
                .child("After installation, Refresh to recheck the executable."),
            ),
          ),
      );
    return this.agentConfiguration(detail.child(this.agentAvailability(row, t)), row, t, cx);
  }

  agentAvailability(row: AgentSettingRow, t: PartsTheme): NativeElement {
    return v_flex()
      .w_full()
      .gap(10)
      .p(12)
      .rounded(8)
      .border_1()
      .border_color(t.border)
      .bg(t.surface)
      .child(
        h_flex()
          .items_center()
          .gap(10)
          .child(
            v_flex()
              .flex_1()
              .gap(4)
              .child(
                div().font_semibold().text_color(t.foreground).child("Show in Start an agent menu"),
              )
              .child(
                div()
                  .text_size(11)
                  .text_color(t.muted)
                  .child("Disable without uninstalling the CLI."),
              ),
          )
          .child(this.toggle(row, t)),
      )
      .when(row.supports, (el) => el.child(permissionRow(this.permissions, row, t)))
      .when(Boolean(this.permissionNotice), (el) =>
        el.child(
          div()
            .text_size(11)
            .text_color(this.permissionNotice?.tone === "blocked" ? t.blocked : t.muted)
            .child(this.permissionNotice?.text ?? ""),
        ),
      );
  }

  agentConfiguration(
    body: NativeElement,
    row: AgentSettingRow,
    t: PartsTheme,
    cx: Context,
  ): NativeElement {
    if (row.entryError || this.programsError)
      return body.child(empty("Fix programs.json before previewing the command.", t));
    if (row.key !== "freebuff") body = body.child(this.uninstallSection(row, t));
    if (Object.hasOwn(SPECS, row.key)) return body.child(this.harnessView(row, t, cx));
    return body
      .child(
        div()
          .text_size(12)
          .text_color(t.muted)
          .child(
            "This agent has no dedicated harness options. Its configured command is used unchanged.",
          ),
      )
      .child(this.readonlyCommand(row.run, t));
  }

  harnessView(row: AgentSettingRow, t: PartsTheme, cx: Context): NativeElement {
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
      enabled: row.enabled,
    });
  }

  isAddProviderRequest(key: string): boolean {
    return (
      key === ADD_PROVIDER_SELECTION_KEY ||
      (key === `${PROVIDER_SELECTION_KEY_PREFIX}add` && !Object.hasOwn(this.providers, "add"))
    );
  }

  openRequestedAgent(key: string, cx: Context): void {
    const addProvider = this.isAddProviderRequest(key);
    if (!addProvider && this.adding) {
      const draft = this.adding;
      if (!this.cancelNewCard(draft, cx)) this.adding = null;
    }
    if (addProvider) this.openProviderAdd();
    else if (key.startsWith(PROVIDER_SELECTION_KEY_PREFIX))
      this.openProvider(key.slice(PROVIDER_SELECTION_KEY_PREFIX.length));
    else this.openAgent(key);
    this.focusKey =
      this.railSelection === "global" || this.railSelection === "providers"
        ? null
        : this.railSelection;
    this.permissionOpen = null;
    const prior = this.harnesses.get(this.railSelection);
    if (
      prior &&
      ("initError" in prior || !Object.values(prior.editors ?? {}).some((editor) => editor.dirty))
    )
      this.harnesses.delete(key);
    setShared("agent-manager.open-agent", null);
  }

  openProviderAdd(): void {
    this.railSelection = "providers";
    if (!this.adding && !this.addRequested)
      this.selectedProviderBeforeAdd = this.selectedProviderId;
    this.addRequested = true;
    this.selectedProviderId = null;
    if (this.newProviderCard) {
      this.adding ??= this.newProviderCard;
      this.adding.open = true;
      this.addRequested = false;
    }
  }

  openProvider(id: string): void {
    this.addRequested = false;
    this.railSelection = "providers";
    this.selectedProviderId = Object.hasOwn(this.providers, id)
      ? id
      : (Object.keys(this.providers)[0] ?? null);
    this.adding = null;
    this.selectedProviderBeforeAdd = null;
  }

  openAgent(key: string): void {
    this.addRequested = false;
    this.railSelection = key;
    if (key === "providers") this.selectedProviderId = Object.keys(this.providers)[0] ?? null;
  }

  toggleRequestedAgent(key: string, cx: Context): void {
    setShared("agent-manager.toggle-agent", null);
    const row = [...this.allRows().all, ...this.unofficialRows()].find(
      (candidate) => candidate.key === key,
    );
    if (row) this.toggleEnabled(row, cx);
  }

  syncSharedState(): void {
    let selectedKey = this.railSelection;
    if (this.railSelection === "providers") {
      selectedKey =
        this.adding || !this.selectedProviderId
          ? ADD_PROVIDER_SELECTION_KEY
          : `${PROVIDER_SELECTION_KEY_PREFIX}${this.selectedProviderId}`;
    }
    const selected = shared("agent-manager.selected");
    if (!hasStringKey(selected) || selected.key !== selectedKey)
      setShared("agent-manager.selected", { key: selectedKey });
    if (shared("agent-manager.litellm-enabled") !== this.litellmEnabled)
      setShared("agent-manager.litellm-enabled", this.litellmEnabled);
    const providerRail = Object.entries(this.providers).map(([id, record]) => ({
      id,
      name: record.name,
      iconPath: record.iconPath,
      health: this.providerHealthState(id).state,
    }));
    if (JSON.stringify(shared("agent-manager.providers") ?? []) !== JSON.stringify(providerRail))
      setShared("agent-manager.providers", providerRail);
  }

  render(cx: Context): NativeElement {
    if (this.providersPage) return this.providersView();
    const requestedAgent = shared("agent-manager.open-agent");
    if (hasStringKey(requestedAgent)) this.openRequestedAgent(requestedAgent.key, cx);
    const toggle = shared("agent-manager.toggle-agent");
    if (hasStringKey(toggle)) this.toggleRequestedAgent(toggle.key, cx);
    this.syncSharedState();
    return settingsPageView(this, theme() as PartsTheme, cx);
  }
}
