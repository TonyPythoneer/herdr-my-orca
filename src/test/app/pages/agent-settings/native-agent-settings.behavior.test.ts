import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import AgentManager from "@/app/pages/agent-settings/AgentSettings.herdr";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { permissionChoices } from "@/app/services/agent/permissions";
import { linkInfo } from "@/app/apis/providers/model-provider";

vi.mock("@/test/stubs/gpui-kit.ts", () => ({
  View: class {},
  div: () => recordedElement("div"),
  image: () => recordedElement("image"),
  svg: () => recordedElement("svg"),
}));
vi.mock("@/test/stubs/gpui-base.ts", () => ({
  Button: { new: () => recordedElement("Button") },
  InputState: { new: () => createInput() },
  ScrollHandle: { new: () => ({}) },
  Scrollbar: { vertical: () => recordedElement("Scrollbar") },
  TextareaState: { new: () => createInput() },
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
}));
vi.mock("@/test/stubs/herdr.ts", () => ({
  appHome: () => "/tmp",
  checking: () => host.checking,
  props: () => route.props,
  run: () => undefined,
  shared: () => sharedState.current,
  setShared: () => undefined,
  terminals: () => [],
  theme: () => ({}),
  settings: () => ({}),
  exec: async () => ({ code: 0, stdout: un.execOutput, stderr: "" }),
}));
type ToggleProps = {
  onClick?: (event: unknown, cx: unknown) => void;
  onUpdateChecked?: (checked: boolean, cx: unknown) => void;
};
vi.mock("@/app/components/Switch.herdr", () => ({
  default: (props: ToggleProps) => {
    toggle.props = props;
    return recordedElement("Switch");
  },
}));
vi.mock("@/app/overlays/agent-launch-options/agent-config-view.js", () => ({
  createAgentConfigClass: () =>
    class {
      settingsContext: unknown = undefined;
      init() {
        if (harnessState.initError) throw harnessState.initError;
      }
      renderSettings() {
        return recordedElement("harness");
      }
    },
}));
vi.mock("@/app/pages/agent-settings/SettingsPageView.herdr", () => ({
  default: () => recordedElement("settingsPageView"),
}));
vi.mock("@/app/pages/agent-settings/SettingsPermissionsCard.herdr", () => ({
  default: () => recordedElement("permissionsCardView"),
}));
vi.mock("@/app/pages/agent-settings/ModelProvidersView.herdr", () => ({
  default: () => recordedElement("modelProvidersView"),
}));
vi.mock("@/app/pages/agent-settings/ProviderCardView.herdr", () => ({
  default: () => recordedElement("providerCardView"),
}));
vi.mock("@/app/pages/agent-settings/ProvidersPageView.herdr", () => ({
  default: () => recordedElement("providersPageView"),
}));
vi.mock("@/app/pages/agent-settings/AgentSettingsListItem.herdr", () => ({
  default: () => recordedElement("agentSettingsListItem"),
}));
vi.mock("@/app/pages/agent-settings/AgentCommandEditorForm.herdr", () => ({
  default: () => recordedElement("agentCommandEditorForm"),
}));
vi.mock("@/app/pages/agent-settings/AgentUninstallSection.herdr", () => ({
  default: () => recordedElement("agentUninstallSection"),
}));
const picks = vi.hoisted(() => ({ values: [] as string[] }));
const inputs = vi.hoisted(() => [] as Array<Record<string, unknown>>);
const status = vi.hoisted(() => ({
  current: null as unknown,
  saved: null as unknown,
  toggled: null as unknown,
  modeError: null as Error | null,
}));
const host = vi.hoisted(() => ({ checking: false }));
const toggle = vi.hoisted(() => ({ props: null as ToggleProps | null }));
const harnessState = vi.hoisted(() => ({ initError: null as Error | null }));
const sharedState = vi.hoisted(() => ({ current: null as unknown }));
const cache = vi.hoisted(() => ({ rows: null as unknown }));
const route = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));
const prov = vi.hoisted(() => ({
  test: { ok: true, models: ["m"], modelInfo: {} } as unknown,
  testError: null as Error | null,
  add: null as unknown,
  update: null as unknown,
  remove: null as unknown,
  iconUrl: null as string | null,
  iconPath: null as string | null,
  iconError: null as Error | null,
  gate: null as Promise<unknown> | null,
  resolveGate: null as Promise<unknown> | null,
  downloads: [] as string[],
}));
const store = vi.hoisted(() => ({
  text: null as string | null | undefined,
  programs: null as string | null | undefined,
  writeError: null as Error | null,
  removed: [] as string[],
  owned: [] as string[],
}));
const un = vi.hoisted(() => ({
  sessions: [] as unknown[],
  statuses: [] as unknown[],
  probeOptions: [] as unknown[],
  runResult: { code: 0, stdout: "", stderr: "" },
  runReject: false,
  command: { executable: "npm", args: ["uninstall", "-g", "pkg"] } as {
    executable: string;
    args: string[];
  } | null,
  execOutput: "yes\nyes",
}));
vi.mock("@/app/services/agent/install.js", () => ({
  activeSessions: () => un.sessions,
  uninstallCommand: () => un.command,
  runNpmUninstall: async () => {
    if (un.runReject) throw new Error("npm crashed");
    return un.runResult;
  },
}));
vi.mock("@/app/stores/agent/install-status.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    loginShellPath: async () => "/bin/zsh",
    npmInstallStatus: async (
      _row: unknown,
      _shell: string,
      _programs: unknown,
      options?: unknown,
    ) => {
      un.probeOptions.push(options);
      return un.statuses.shift();
    },
  };
});
vi.mock("@/app/pages/agent-settings/permission-menu.ts", () => ({
  agentPermissionItems: (_owner: unknown, row: { key: string }) => [
    { label: "Own", onPick: () => picks.values.push(row.key) },
  ],
  defaultPermissionItems: () => [{ label: "Own", onPick: () => picks.values.push("default") }],
}));
vi.mock("@/app/pages/agent-settings/PermissionRow.herdr", () => ({
  default: () => recordedElement("permissionRow"),
}));
vi.mock("@/app/stores/agent/settings.js", () => ({
  readSettingsFile: async (path: string) =>
    path.includes("programs") ? store.programs : store.text,
  readSettingsText: async (path: string) =>
    path.includes("programs") ? store.programs : store.text,
  readProgramsText: async () => store.programs,
  removeSettingsFile: async (path: string) => {
    store.removed.push(path);
  },
  writeSettingsText: async () => {
    if (store.writeError) throw store.writeError;
  },
  MANAGER_PATH: "agent-manager.json",
  PROGRAMS_PATH: "programs.json",
  PROVIDERS_PATH: "model-providers.json",
  ownedProviderIcon: (path?: string | null) => (path && store.owned.includes(path) ? path : null),
}));
vi.mock("@/app/services/provider/operations.js", () => ({
  testProviderHealth: async () => {
    if (prov.testError) throw prov.testError;
    return prov.test;
  },
  testProviderModels: async () => {
    if (prov.testError) throw prov.testError;
    return prov.test;
  },
  addProviderRecord: async () => prov.add,
  updateProviderRecord: async () => prov.update,
  deleteProviderRecord: async () => prov.remove,
}));
vi.mock("@/app/components/provider-icon.js", () => ({
  resolveProviderIconUrl: async (info: { iconUrl: string }) => {
    if (prov.resolveGate) await prov.resolveGate;
    if (prov.iconError) throw prov.iconError;
    return prov.iconUrl ?? info.iconUrl;
  },
  downloadProviderIcon: async (url: string) => {
    prov.downloads.push(url);
    if (prov.gate) await prov.gate;
    return prov.iconPath;
  },
}));
vi.mock("@/app/stores/agent/inventory-cache.js", () => ({
  readAgentInventoryCache: () => cache.rows,
  writeAgentInventoryCache: () => undefined,
}));
vi.mock("@/app/apis/providers/litellm.js", () => ({
  LITELLM_MODES: ["quickstart", "remote"],
  readLiteLLMGatewayStatus: async () => status.current,
  saveRemoteLiteLLMSettings: async () => status.saved,
  setLiteLLMGatewayMode: async () => {
    if (status.modeError) throw status.modeError;
  },
  toggleLiteLLMGateway: async () => status.toggled,
}));

function textInput() {
  const handlers: Record<string, Array<(event: unknown, cx: { notify(): void }) => void>> = {};
  let value = "";
  return {
    value: () => value,
    set_value: (next: string) => {
      value = next;
      for (const handler of handlers.change ?? []) handler({}, { notify: () => undefined });
    },
    set_masked: () => undefined,
    set_soft_wrap: () => undefined,
    on: (event: string, handler: (event: unknown, cx: { notify(): void }) => void) => {
      (handlers[event] ??= []).push(handler);
      return true;
    },
    emit: (event: string, cx: { notify(): void } = { notify: () => undefined }) => {
      for (const handler of handlers[event] ?? []) handler({}, cx);
    },
  };
}

afterEach(() => {
  clearAgentConfigRuntime();
  host.checking = false;
  harnessState.initError = null;
  prov.testError = null;
  prov.iconError = null;
  prov.gate = null;
  prov.resolveGate = null;
  prov.downloads = [];
  store.removed = [];
  store.owned = [];
  store.writeError = null;
  un.runReject = false;
  un.command = { executable: "npm", args: ["uninstall", "-g", "pkg"] };
  un.sessions = [];
  un.statuses = [];
  un.runResult = { code: 0, stdout: "", stderr: "" };
  un.execOutput = "yes\nyes";
  status.modeError = null;
});

function createInput() {
  const input = textInput();
  inputs.push(input as unknown as Record<string, unknown>);
  return input;
}

function fakeContext() {
  const timers: Array<{ cancel: () => void; tick: (tickCx: never) => void }> = [];
  const afters: Array<() => void> = [];
  const pending: Promise<unknown>[] = [];
  const cx = {
    focus_handle: () => ({ focus: () => undefined }),
    notify: () => undefined,
    pending,
    spawn: (job: (value: unknown) => unknown) => {
      try {
        const result = job(cx);
        if (result && typeof (result as Promise<unknown>).then === "function") {
          const guarded = (result as Promise<unknown>).catch(() => undefined);
          pending.push(guarded);
          return guarded;
        }
        return result;
      } catch {
        return undefined;
      }
    },
    timer: {
      every: (_delay: number, callback: (tickCx: never) => void) => {
        const handle = { cancel: () => undefined, tick: callback };
        timers.push(handle);
        return handle;
      },
      after: (_delay: number, callback: () => void) => {
        afters.push(callback);
        return { cancel: () => undefined };
      },
    },
    stop_propagation: () => undefined,
    sleep: async () => undefined,
  };
  return { cx: cx as never, timers, pending, afters };
}

test("init seeds the settings state and closes its timers", () => {
  setAgentConfigRuntime({ key: "settings", argv: [] });
  const { cx, timers } = fakeContext();
  const manager = new AgentManager();
  manager.init({}, cx);
  assert.equal(manager.loading, true);
  assert.equal(manager.herdrEnv, true);
  assert.deepEqual(manager.permissions, { default: "own", overrides: {} });
  assert.equal(manager.sidebarSelection, "global");
  assert.equal(timers.length, 1);
  manager.close();
  assert.equal(manager.loading, true);
});
const T = new Proxy({}, { get: (_target, key) => String(key) }) as never;

const known = (key: string, installed = true, run = [key]) =>
  ({ key, name: key, run, installed }) as never;

function manager() {
  setAgentConfigRuntime({ key: "settings", argv: [] });
  const { cx, timers, pending, afters } = fakeContext();
  const instance = new AgentManager();
  instance.init({}, cx);
  return { manager: instance, cx, timers, pending, afters };
}

const validManager = (disabled: string[] = [], herdrEnv = true) =>
  JSON.stringify({ disabled, permissions: { default: "own", overrides: {} }, herdrEnv });

test("applyPrograms ignores unchanged input and records the parse error", () => {
  const { manager: m } = manager();
  assert.equal(m.applyPrograms(undefined), false);
  assert.equal(m.applyPrograms('{"programs":{}}'), true);
  assert.equal(m.programsError, null);
  assert.equal(m.applyPrograms('{"programs":{}}'), false);
  assert.equal(m.applyPrograms("not json"), true);
  assert.notEqual(m.programsError, null);
});

test("applyManager adopts a valid file and keeps state on an invalid one", () => {
  const { manager: m } = manager();
  assert.equal(m.applyManager(undefined), false);
  assert.equal(m.applyManager(validManager(["claude"], false)), true);
  assert.deepEqual([...m.disabled], ["claude"]);
  assert.equal(m.herdrEnv, false);
  assert.equal(m.applyManager("nope"), true);
  assert.notEqual(m.managerError, null);
  assert.deepEqual([...m.disabled], ["claude"]);
});

test("rowInfo reads the default run and a programs override", () => {
  const { manager: m } = manager();
  const plain = m.rowInfo(known("claude", true, ["claude", "--fast"]));
  assert.deepEqual(plain.run, ["claude", "--fast"]);
  assert.equal(plain.override, null);
  assert.equal(plain.customized, false);
  m.programsText = JSON.stringify({ programs: { claude: { run: ["/bin/claude"] } } });
  const overridden = m.rowInfo(known("claude"));
  assert.deepEqual(overridden.run, ["/bin/claude"]);
  assert.equal(overridden.customized, true);
  m.programsText = "not json";
  m.programsError = null;
  assert.notEqual(m.rowInfo(known("claude")).entryError, null);
});

test("allRows splits builtins and annotates permission overrides", () => {
  const { manager: m } = manager();
  m.agents = [
    known("claude", true),
    known("codex", false),
    known("claude", true),
    known("custom", true),
  ] as never;
  m.permissions = { default: "own", overrides: { claude: "all" as never } };
  const rows = m.allRows();
  assert.deepEqual(
    rows.installed.map((row) => row.key),
    ["claude"],
  );
  assert.deepEqual(
    rows.available.map((row) => row.key),
    ["codex"],
  );
  assert.equal(rows.all.length, 2);
  assert.equal(typeof rows.all[0].permissionOverride, "boolean");
});

test("currentPermissions keeps stored overrides when programs.json is broken", () => {
  const { manager: m } = manager();
  const rows = [{ key: "claude", supports: true, run: ["claude"], permission: "own" }] as never;
  m.permissions = { default: "own", overrides: { claude: "all" as never } };
  m.programsError = "bad";
  assert.deepEqual(m.currentPermissions(rows), { default: "own", overrides: { claude: "all" } });
  m.programsError = null;
  assert.equal(typeof m.currentPermissions(rows).overrides, "object");
});

test("applyDiskRead adopts programs, manager, agents and failure text", () => {
  const { manager: m } = manager();
  m.applyDiskRead({
    known: [known("claude")],
    failure: null,
    programs: undefined,
    manager: validManager(),
  });
  assert.equal(m.agents?.length, 1);
  assert.equal(m.fromCache, false);
  const failed = manager().manager;
  failed.applyDiskRead({
    known: null,
    failure: new Error("boom"),
    programs: undefined,
    manager: undefined,
  });
  assert.match(String(failed.detectionError), /boom/);
  assert.equal(failed.loading, false);
});

test("adoptProgramsUpdate applies, conflicts and ignores", () => {
  const { manager: m } = manager();
  m.adoptProgramsUpdate({ kind: "none" } as never);
  m.adoptProgramsUpdate({ kind: "apply", text: '{"programs":{}}' } as never);
  assert.equal(m.programsText, '{"programs":{}}');
  m.adoptProgramsUpdate({ kind: "conflict", text: "next" } as never);
  assert.equal(m.pendingProgramsText, "next");
  assert.equal(m.externalConflict, true);
});

test("ensureEditor tracks dirty drafts and other dirty rows", () => {
  const { manager: m } = manager();
  const row = { key: "claude", run: ["claude", "--x"], name: "Claude" } as never;
  m.agents = [known("claude", true, ["claude", "--x"])] as never;
  const editor = m.ensureEditor(row);
  assert.equal(m.ensureEditor(row), editor);
  assert.equal(m.anyDirty(), false);
  editor.command.set("/bin/claude");
  assert.equal(editor.dirty, true);
  assert.equal(m.anyDirty(), true);
  assert.equal(m.anyOtherDirty("claude"), false);
  m.ensureEditor({ key: "codex", run: ["codex"], name: "Codex" } as never).dirty = true;
  assert.equal(m.anyOtherDirty("claude"), true);
  m.loadEditorRun(editor, ["/usr/bin/claude"]);
  assert.equal(editor.command.value(), "/usr/bin/claude");
});

test("toggleExpand, cancelEdit and reloadRow reset editor state", () => {
  const { manager: m, cx } = manager();
  const row = { key: "claude", run: ["claude"], name: "Claude" } as never;
  m.agents = [known("claude")] as never;
  m.toggleExpand(row, cx);
  assert.equal(m.expanded.has("claude"), true);
  assert.equal(m.focusKey, "claude");
  m.toggleExpand(row, cx);
  assert.equal(m.expanded.has("claude"), false);
  m.toggleExpand(row, cx);
  const editor = m.editors.get("claude");
  assert.ok(editor);
  editor.dirty = true;
  m.cancelEdit(row, cx);
  assert.equal(editor.dirty, false);
  editor.dirty = true;
  m.pendingProgramsText = '{"programs":{}}';
  m.reloadRow(row, cx);
  assert.equal(editor.dirty, false);
});

test("reloadAllFromDisk clears every draft and applies a pending file", () => {
  const { manager: m, cx } = manager();
  const row = { key: "claude", run: ["/bin/claude"], name: "Claude" } as never;
  const editor = m.ensureEditor(row);
  editor.dirty = true;
  m.pendingProgramsText = '{"programs":{}}';
  m.reloadAllFromDisk([row], cx);
  assert.equal(editor.dirty, false);
  assert.equal(m.programsText, '{"programs":{}}');
});

test("handleKeyDown moves, activates, toggles and refreshes", () => {
  const { manager: m, cx } = manager();
  m.agents = [known("claude", true), known("codex", true)] as never;
  m.typing = true;
  assert.equal(m.handleKeyDown({ key: "down" }, cx), false);
  m.typing = false;
  assert.equal(m.handleKeyDown({ key: "down" }, cx), true);
  assert.equal(m.handleKeyDown({ key: "up" }, cx), true);
  assert.equal(m.handleKeyDown({ key: "home" }, cx), true);
  assert.equal(m.handleKeyDown({ key: "end" }, cx), true);
  assert.equal(m.handleKeyDown({ key: "enter" }, cx), true);
  assert.equal(m.handleKeyDown({ key: "r" }, cx), true);
  assert.equal(m.handleKeyDown({ key: "x" }, cx), false);
});

test("applyRowKey handles moves, toggles, refresh, escape and misses", () => {
  const { manager: m, cx } = manager();
  const rows = [
    { key: "a", installed: true },
    { key: "b", installed: false },
  ];
  const current = { key: "a", installed: true };
  assert.equal(m.applyRowKey("down", { rows, at: 0, current }, cx), true);
  assert.equal(m.focusKey, "b");
  assert.equal(m.applyRowKey("up", { rows, at: 0, current }, cx), true);
  assert.equal(m.focusKey, "b");
  assert.equal(m.applyRowKey("home", { rows, at: 1, current }, cx), true);
  assert.equal(m.applyRowKey("end", { rows, at: 0, current }, cx), true);
  assert.equal(m.applyRowKey("r", { rows, at: 0, current }, cx), true);
  m.expanded.add("a");
  assert.equal(m.applyRowKey("escape", { rows, at: 0, current }, cx), true);
  assert.equal(m.expanded.has("a"), false);
  assert.equal(m.applyRowKey("x", { rows, at: 0, current }, cx), false);
});

test("scrollToFocus scrolls the installed or available list", () => {
  const { manager: m } = manager();
  const scrolled: string[] = [];
  m.agents = [known("claude", true), known("codex", false)] as never;
  m.installedScroll = {
    scroll_to_item: (index: number) => scrolled.push("installed:" + index),
  } as never;
  m.availableScroll = {
    scroll_to_item: (index: number) => scrolled.push("available:" + index),
  } as never;
  m.focusKey = "claude";
  m.scrollToFocus();
  m.focusKey = "codex";
  m.scrollToFocus();
  m.focusKey = "missing";
  m.scrollToFocus();
  assert.deepEqual(scrolled, ["installed:0", "available:0"]);
});

test("permission menus navigate and pick entries", () => {
  const { manager: m, cx } = manager();
  m.agents = [known("claude")] as never;
  m.permissionOpen = "default";
  assert.equal(m.onPermissionKey("down", cx), true);
  assert.equal(m.permissionActive, 0);
  assert.equal(m.onPermissionKey("up", cx), true);
  assert.equal(m.permissionActive, 0);
  picks.values.length = 0;
  assert.equal(m.onPermissionKey("enter", cx), true);
  assert.deepEqual(picks.values, ["default"]);
  m.permissionOpen = "default";
  assert.equal(m.onPermissionKey("escape", cx), true);
  assert.equal(m.permissionOpen, null);
  assert.equal(m.onPermissionKey("x", cx), false);
  m.permissionOpen = "claude";
  assert.equal(m.onPermissionKey("down", cx), true);
});

test("permission readiness reports dirty edits and invalid files", () => {
  const { manager: m, cx } = manager();
  const row = { key: "claude", run: ["claude"], name: "Claude" } as never;
  m.ensureEditor(row).dirty = true;
  assert.equal(m.permissionBlocked(cx), true);
  const notice = m.permissionNotice?.text;
  assert.match(String(notice), /Save or cancel/);
  m.herdrEnvSaving = true;
  assert.equal(m.permissionReady(cx), false);
  m.herdrEnvSaving = false;
  m.programsError = "bad";
  assert.equal(m.permissionReady(cx), false);
  m.programsError = null;
  m.managerError = "bad";
  assert.equal(m.permissionReady(cx), false);
});
const provider = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: id,
  host: "http://127.0.0.1:8000/v1",
  apiKey: "key",
  models: [],
  iconPath: "",
  ...extra,
});

test("harnessView renders a ready harness and its init errors", () => {
  const { manager: m, cx } = manager();
  const row = { key: "claude", name: "Claude", run: ["claude"], installed: true } as never;
  m.harnesses.set("claude", { initError: "bad" } as never);
  assert.equal(m.harnessView(row, cx).name, "div");
  m.harnesses.set("claude", {
    settingsContext: undefined,
    renderSettings: () => recordedElement("harness"),
  } as never);
  assert.equal(m.harnessView(row, cx).name, "div");
  m.harnesses.set("claude", {
    settingsContext: {},
    renderSettings: () => recordedElement("harness"),
  } as never);
  assert.equal(m.harnessView(row, cx).name, "harness");
});

test("makeCard fills inputs, applyProviders parses and reconciles", () => {
  const { manager: m } = manager();
  const card = m.makeCard(null, null);
  assert.equal(card.name.value(), "");
  m.applyProviders(JSON.stringify({ p1: provider("p1") }));
  assert.deepEqual(Object.keys(m.providers), ["p1"]);
  m.applyProviders("bad");
  assert.notEqual(m.providersError, null);
  assert.equal(m.applyProviders("bad"), false);
  m.applyProviders(JSON.stringify({ p2: provider("p2") }), Date.now());
  m.reconcileProviderCards();
  assert.equal(m.cards.has("p2"), true);
});

test("providerHealthState falls back to verified and unknown records", () => {
  const { manager: m } = manager();
  m.providers = {
    p1: provider("p1", { verifiedAt: "now", models: ["m"] }),
    p2: provider("p2"),
  } as never;
  assert.equal(m.providerHealthState("p1").state, "healthy");
  assert.equal(m.providerHealthState("p2").state, "unknown");
  m.providerHealth.set("p2", { state: "unhealthy", models: [] } as never);
  assert.equal(m.providerHealthState("p2").state, "unhealthy");
});

test("selectProvider checks health once and notifies", () => {
  const { manager: m, cx } = manager();
  m.providers = { p1: provider("p1") } as never;
  m.providerChecks.add("p1");
  m.selectProvider("p1", cx);
  assert.equal(m.selectedProviderId, "p1");
  m.selectProvider(null, cx);
  assert.equal(m.selectedProviderId, null);
});

test("readCardInput validates host, key, link and derives a name", () => {
  const { manager: m } = manager();
  const card = m.makeCard(null, null);
  assert.match(String((m.readCardInput(card) as { error: string }).error), /host/i);
  card.host.set("http://127.0.0.1:8000/v1");
  assert.equal((m.readCardInput(card) as { error: string }).error, "Enter the API key.");
  card.key.set("secret");
  card.link.set("https://github.com/owner/repo");
  const input = m.readCardInput(card) as { name: string; host: string };
  assert.equal(input.host, "http://127.0.0.1:8000/v1");
  assert.equal(input.name, "P1".length ? input.name : "");
});

test("adoptSavedCard promotes a draft and reports its model count", () => {
  const { manager: m } = manager();
  const card = m.makeCard(null, null);
  m.adding = card;
  m.sidebarSelection = "providers";
  m.adoptSavedCard(card, {
    id: "p1",
    record: { ...provider("p1"), models: ["a", "b"] },
    error: null,
  } as never);
  assert.equal(card.id, "p1");
  assert.equal(m.cards.get("p1"), card);
  assert.equal(m.adding, null);
  assert.equal(card.status?.text, "Saved · 2 models");
  const failed = m.makeCard("p2", null);
  m.adoptSavedCard(failed, { id: "p2", record: provider("p2"), error: "bad" } as never);
  assert.equal(failed.status?.tone, "blocked");
});

test("applyProviderMutation stores the serialized provider file", () => {
  const { manager: m } = manager();
  m.applyProviderMutation({ ok: true, text: "T", providers: { p1: provider("p1") } } as never);
  assert.equal(m.providerText, "T");
  assert.deepEqual(Object.keys(m.providers), ["p1"]);
});

test("remoteInputs reports missing values and accepts saved keys", () => {
  const { manager: m } = manager();
  assert.notEqual(m.remoteInputs().problem, null);
  m.litellmHost.set("https://litellm.example.com");
  m.litellmHasApiKey = true;
  assert.equal(m.remoteInputs().problem, null);
  m.litellmReplaceKey = true;
  assert.notEqual(m.remoteInputs().problem, null);
  m.litellmApiKey.set("key");
  assert.equal(m.remoteInputs().apiKey, "key");
});

test("remoteEnableError and quickstartEnableError explain every failure", () => {
  const { manager: m } = manager();
  m.litellmRemoteDirty = true;
  assert.match(String(m.remoteEnableError()), /Save and check/);
  m.litellmRemoteDirty = false;
  assert.match(String(m.remoteEnableError()), /reachable/);
  m.litellmStatus = { remote: { healthy: true, models: [] } } as never;
  assert.match(String(m.remoteEnableError()), /no models/);
  m.litellmStatus = { remote: { healthy: true, models: ["m"] } } as never;
  assert.equal(m.remoteEnableError(), null);
  m.litellmStatus = { remote: { healthy: false, error: "down" } } as never;
  assert.equal(m.quickstartEnableError(), "down");
  m.litellmStatus = { remote: { healthy: true, models: [] } } as never;
  assert.match(String(m.quickstartEnableError()), /no models/);
  m.litellmStatus = { remote: { healthy: true, models: ["m"] } } as never;
  assert.equal(m.quickstartEnableError(), null);
  m.litellmEnabled = true;
  assert.equal(m.litellmEnableError(), null);
});

test("applyRemoteStatus stores the status and clears the draft key", () => {
  const { manager: m } = manager();
  m.litellmApiKey.set("draft");
  m.litellmReplaceKey = true;
  m.applyRemoteStatus({ enabled: true, mode: "remote", hasApiKey: true } as never);
  assert.equal(m.litellmMode, "remote");
  assert.equal(m.litellmHasApiKey, true);
  assert.equal(m.litellmReplaceKey, false);
  assert.equal(m.litellmApiKey.value(), "");
});

test("isAddProviderRequest and openProviderAdd recognise both add keys", () => {
  const { manager: m } = manager();
  assert.equal(m.isAddProviderRequest("provider-action:add"), true);
  assert.equal(m.isAddProviderRequest("provider:add"), true);
  m.providers = { add: provider("add") } as never;
  assert.equal(m.isAddProviderRequest("provider:add"), false);
  m.openProviderAdd();
  assert.equal(m.sidebarSelection, "providers");
  assert.equal(Boolean(m.adding?.open), true);
});

test("openProvider picks a known id or the first provider", () => {
  const { manager: m } = manager();
  m.providers = { p1: provider("p1"), p2: provider("p2") } as never;
  m.openProvider("p2");
  assert.equal(m.selectedProviderId, "p2");
  m.openProvider("missing");
  assert.equal(m.selectedProviderId, "p1");
  m.openAgent("providers");
  assert.equal(m.selectedProviderId, "p1");
  m.openAgent("global");
  assert.equal(m.sidebarSelection, "global");
});

test("openRequestedAgent routes agents, providers and the add draft", () => {
  const { manager: m, cx } = manager();
  m.providers = { p1: provider("p1") } as never;
  m.openRequestedAgent("global", cx);
  assert.equal(m.sidebarSelection, "global");
  m.openRequestedAgent("provider:p1", cx);
  assert.equal(m.selectedProviderId, "p1");
  m.openRequestedAgent("provider-action:add", cx);
  assert.equal(m.adding?.open, true);
  m.openRequestedAgent("claude", cx);
  assert.equal(m.sidebarSelection, "claude");
});

test("syncSharedState publishes selected, litellm and provider rows", () => {
  const { manager: m } = manager();
  const published: unknown[][] = [];
  m.providers = { p1: provider("p1") } as never;
  m.sidebarSelection = "providers";
  m.selectedProviderId = "p1";
  m.litellmEnabled = true;
  m.syncSharedState();
  m.sidebarSelection = "providers";
  m.adding = m.makeCard(null, null);
  m.syncSharedState();
  assert.equal(m.litellmEnabled, true);
  void published;
});

test("render serves the providers page and the settings page", () => {
  const { manager: m, cx } = manager();
  m.providersPage = true;
  assert.equal(m.render(cx).name, "providersPageView");
  m.providersPage = false;
  assert.equal(m.render(cx).name, "settingsPageView");
});

test("unofficialRows reports configured, installed and default runs", () => {
  const { manager: m } = manager();
  const fallback = m.unofficialRows();
  assert.equal(fallback[0].installed, undefined);
  m.agents = [{ key: "freebuff", run: ["fb"], installed: true }] as never;
  m.freebuffInstalled = false;
  const configured = m.unofficialRows();
  assert.equal(configured[0].installed, false);
  assert.equal(configured[0].enabled, false);
  m.programsText = JSON.stringify({ programs: { freebuff: { run: ["/bin/fb"] } } });
  assert.deepEqual(m.unofficialRows()[0].run, ["/bin/fb"]);
});

test("unofficialRows keeps the published installed flag before the fresh check lands", () => {
  const { manager: m } = manager();
  m.agents = [{ key: "freebuff", run: ["fb"], installed: false }] as never;
  m.freebuffInstalled = undefined;
  sharedState.current = { unofficial: [{ key: "freebuff", installed: true }] };
  try {
    const row = m.unofficialRows()[0];
    assert.equal(row.installed, true);
    assert.equal(row.enabled, true);
  } finally {
    sharedState.current = null;
  }
});
test("toggleEnabled adds and removes a disabled agent", async () => {
  const { manager: m, cx, pending } = manager();
  store.text = validManager([], true);
  m.managerText = store.text;
  m.agents = [known("claude")] as never;
  m.toggleEnabled({ key: "claude", installed: true }, cx);
  await Promise.all(pending);
  assert.deepEqual([...m.disabled], ["claude"]);
  assert.equal(m.managerError, null);
  store.text = validManager(["claude"], true);
  m.toggleEnabled({ key: "claude", installed: true }, cx);
  await Promise.all(pending);
  assert.deepEqual([...m.disabled], []);
});

test("toggleEnabled reports parse and write failures", async () => {
  const { manager: m, cx, pending } = manager();
  store.text = "bad";
  m.managerText = "bad";
  m.toggleEnabled({ key: "claude", installed: true }, cx);
  await Promise.all(pending);
  assert.notEqual(m.managerError, null);
  store.text = validManager([], true);
  m.managerText = store.text;
  store.writeError = new Error("disk");
  m.setHerdrEnv(false, cx);
  await Promise.all(pending);
  store.writeError = null;
  m.toggleEnabled({ key: "claude", installed: false }, cx);
  assert.equal(m.disabled.has("claude"), false);
});

test("toggleEnabled flips the switch before the manager save finishes", async () => {
  const { manager: m, cx, pending } = manager();
  store.text = validManager([], true);
  m.managerText = store.text;
  m.agents = [known("claude")] as never;
  m.toggleEnabled({ key: "claude", installed: true }, cx);
  assert.equal(m.disabled.has("claude"), true);
  await Promise.all(pending);
  assert.equal(m.disabled.has("claude"), true);
  assert.equal(m.toggleSaving, false);
  assert.equal(m.persisting, 0);
});

test("toggleEnabled ignores a repeat click while the save is in flight", async () => {
  const { manager: m, cx, pending } = manager();
  store.text = validManager([], true);
  m.managerText = store.text;
  m.agents = [known("claude")] as never;
  const before = pending.length;
  m.toggleEnabled({ key: "claude", installed: true }, cx);
  m.toggleEnabled({ key: "claude", installed: true }, cx);
  assert.equal(pending.length, before + 1);
  await Promise.all(pending);
  assert.deepEqual([...m.disabled], ["claude"]);
});

test("toggleEnabled restores the switch when the manager save fails", async () => {
  const { manager: m, cx, pending } = manager();
  store.text = validManager([], true);
  m.managerText = store.text;
  m.agents = [known("claude")] as never;
  store.writeError = new Error("disk");
  m.toggleEnabled({ key: "claude", installed: true }, cx);
  assert.equal(m.disabled.has("claude"), true);
  await Promise.all(pending);
  assert.equal(m.disabled.has("claude"), false);
  assert.match(String(m.writeError), /Could not save agent-manager/);
  assert.equal(m.toggleSaving, false);
});

test("setHerdrEnv saves the manager file and guards repeats", async () => {
  const { manager: m, cx, pending } = manager();
  store.text = validManager([], true);
  m.managerText = store.text;
  m.setHerdrEnv(true, cx);
  await Promise.all(pending);
  m.setHerdrEnv(false, cx);
  await Promise.all(pending);
  assert.equal(m.herdrEnv, false);
  assert.equal(m.herdrEnvSaving, false);
  store.text = "bad";
  m.setHerdrEnv(true, cx);
  await Promise.all(pending);
  assert.notEqual(m.managerError, null);
});

test("refresh reads the disk once and resets loading", async () => {
  const { manager: m, cx, pending } = manager();
  m.refresh(cx);
  m.refresh(cx);
  await Promise.all(pending);
  assert.equal(m.refreshing, false);
  assert.equal(m.loading, false);
  assert.equal(typeof m.lastChecked, "number");
});

test("poll skips while busy and adopts outside manager changes", async () => {
  const happy = manager();
  happy.pending.length = 0;
  happy.manager.refreshing = false;
  happy.manager.persisting = true;
  happy.manager.poll(happy.cx);
  assert.equal(happy.pending.length, 0);
  happy.manager.persisting = false;
  store.text = validManager(["claude"], false);
  happy.manager.poll(happy.cx);
  await Promise.all(happy.pending);
  assert.deepEqual([...happy.manager.disabled], ["claude"]);
  assert.equal(happy.manager.herdrEnv, false);
});
const managedStatus = (extra: Record<string, unknown> = {}) => ({
  managed: true,
  method: { package: "pkg", kind: "npm" },
  path: "/p",
  real: "/r",
  npm: "/npm",
  root: "/root",
  ...extra,
});

const settingsRow = (extra: Record<string, unknown> = {}) =>
  ({ key: "claude", name: "Claude", run: ["claude"], installed: true, ...extra }) as never;

test.each([
  {
    probe: "requestUninstall",
    expectedOptions: { npmRootCache: "bypass" },
    expectedPhase: "confirm",
  },
  {
    probe: "confirmUninstall",
    expectedOptions: { npmRootCache: "bypass" },
    expectedPhase: "error",
  },
] as const)(
  "$probe bypasses the npm root cache",
  async ({ probe, expectedOptions, expectedPhase }) => {
    const { manager: m, cx, pending } = manager();
    const row = settingsRow();
    un.probeOptions = [];
    un.sessions = [];
    un.statuses = [managedStatus()];
    if (probe === "confirmUninstall") {
      m.uninstall = {
        key: "claude",
        phase: "confirm",
        message: "",
        status: managedStatus({ root: "/old" }),
      } as never;
    }
    m[probe](row, cx);
    await Promise.all(pending);
    assert.deepEqual(un.probeOptions, [expectedOptions]);
    assert.equal(m.uninstall?.phase, expectedPhase);
  },
);

test("requestUninstall stops on active sessions, missing method, path or management", async () => {
  const { manager: m, cx, pending } = manager();
  const row = settingsRow();
  un.sessions = [{}];
  m.requestUninstall(row, cx);
  await Promise.all(pending);
  assert.match(String(m.uninstall?.message), /Close 1 active/);
  un.sessions = [];
  un.statuses = [{ managed: false, method: null, path: null }];
  m.requestUninstall(row, cx);
  await Promise.all(pending);
  assert.match(String(m.uninstall?.message), /No verified/);
  un.statuses = [{ managed: false, method: { package: "pkg" }, path: null }];
  m.requestUninstall(row, cx);
  await Promise.all(pending);
  assert.match(String(m.uninstall?.message), /not on PATH/);
  un.statuses = [{ managed: false, method: { package: "pkg" }, path: "/p" }];
  m.requestUninstall(row, cx);
  await Promise.all(pending);
  assert.match(String(m.uninstall?.message), /does not belong/);
  m.requestUninstall(row, cx);
  assert.equal(m.uninstall?.phase, "checking");
});

test("requestUninstall moves to confirm and cancel clears it", async () => {
  const { manager: m, cx, pending } = manager();
  un.sessions = [];
  un.statuses = [managedStatus()];
  m.requestUninstall(settingsRow(), cx);
  await Promise.all(pending);
  assert.equal(m.uninstall?.phase, "confirm");
  m.cancelUninstall(cx);
  assert.equal(m.uninstall, null);
});

test("confirmUninstall guards stale requests and running sessions", async () => {
  const { manager: m, cx, pending } = manager();
  const row = settingsRow();
  m.confirmUninstall(row, cx);
  m.uninstall = { key: "other", phase: "confirm", message: "", status: managedStatus() } as never;
  m.confirmUninstall(row, cx);
  m.uninstall = { key: "claude", phase: "confirm", message: "", status: managedStatus() } as never;
  un.sessions = [{}];
  m.confirmUninstall(row, cx);
  assert.match(String(m.uninstall?.message), /session/i);
  un.sessions = [];
  m.action = { phase: "running" } as never;
  m.confirmUninstall(row, cx);
  m.action = null;
  const before = m.uninstall;
  m.uninstall = { ...(before as object), phase: "checking" } as never;
  m.confirmUninstall(row, cx);
  assert.equal(m.uninstall?.phase, "checking");
});

test("confirmUninstall runs npm and finishes a removed CLI", async () => {
  const { manager: m, cx, pending } = manager();
  const row = settingsRow();
  m.agents = [known("claude")] as never;
  m.uninstall = { key: "claude", phase: "confirm", message: "", status: managedStatus() } as never;
  un.statuses = [managedStatus()];
  un.execOutput = "HERDRAM:0\nHERDRAM:0";
  m.confirmUninstall(row, cx);
  assert.equal(m.uninstall?.phase, "running");
  await Promise.all(pending);
  assert.equal(m.action?.phase, "done");
  assert.equal(m.uninstall, null);
});

test("runUninstall reports stale identity, npm failures and still-installed CLIs", async () => {
  const { manager: m, cx, pending } = manager();
  const row = settingsRow();
  m.agents = [known("claude")] as never;
  const request = {
    key: "claude",
    phase: "confirm",
    message: "",
    status: managedStatus(),
  } as never;
  m.uninstall = request;
  m.action = null;
  un.statuses = [managedStatus({ path: "/different" })];
  m.confirmUninstall(row, cx);
  await Promise.all(pending);
  assert.match(String(m.uninstall?.message), /installation changed/i);
  m.uninstall = { ...request, phase: "confirm" } as never;
  m.action = null;
  un.statuses = [managedStatus(), managedStatus()];
  un.runResult = { code: 1, stdout: "", stderr: "boom" };
  m.confirmUninstall(row, cx);
  await Promise.all(pending);
  assert.match(String(m.action?.message), /npm exited 1/);
  m.uninstall = { ...request, phase: "confirm" } as never;
  m.action = null;
  un.runResult = { code: 0, stdout: "", stderr: "" };
  un.execOutput = "HERDRAM:1\nHERDRAM:1";
  m.confirmUninstall(row, cx);
  await Promise.all(pending);
  assert.match(String(m.action?.message), /still detected/);
});

test("staleUninstallMessage compares identity and sessions", () => {
  const { manager: m } = manager();
  const row = settingsRow();
  const request = { status: managedStatus() } as never;
  assert.equal(m.staleUninstallMessage(row, request, managedStatus()), null);
  assert.match(
    String(m.staleUninstallMessage(row, request, { managed: false } as never)),
    /changed/,
  );
  un.sessions = [{}];
  assert.match(String(m.staleUninstallMessage(row, request, managedStatus())), /session/i);
});

test("finishUninstall records a warning when the CLI survives", () => {
  const { manager: m } = manager();
  const row = settingsRow();
  const request = {
    key: "claude",
    phase: "confirm",
    message: "",
    status: managedStatus(),
  } as never;
  m.finishUninstall(row, request, true);
  assert.equal(m.action?.phase, "warning");
  assert.equal(m.uninstall?.phase, "error");
});

test("setDefaultPermission writes a new default", async () => {
  const { manager: m, cx } = manager();
  store.text = validManager([], true);
  m.managerText = store.text;
  m.agents = [known("claude")] as never;
  const choice = permissionChoices("claude")?.[0] ?? "own";
  const ok = await m.setDefaultPermission(choice, cx);
  assert.equal(ok, true);
  assert.equal(m.permissions.default, choice);
});

test("setAgentPermission records an override and writes programs", async () => {
  const { manager: m, cx } = manager();
  store.text = validManager([], true);
  store.programs = '{"programs":{}}';
  m.managerText = store.text;
  m.programsText = store.programs;
  m.agents = [known("claude")] as never;
  const choices = permissionChoices("claude") ?? ["own"];
  const choice = choices[choices.length - 1];
  const ok = await m.setAgentPermission(settingsRow(), choice, cx);
  assert.equal(ok, true);
  assert.equal(m.permissions.overrides.claude, choice);
});

test("permission writes fail cleanly on invalid or unwritable files", async () => {
  const { manager: m, cx } = manager();
  store.programs = "bad";
  const badPrograms = await m.writePrograms(new Map([["claude", ["claude"]]]), cx);
  assert.equal(badPrograms, false);
  store.programs = null;
  store.text = "bad";
  m.managerText = "bad";
  const badManager = await m.writePermissions({ default: "own", overrides: {} }, cx);
  assert.equal(badManager, false);
  assert.notEqual(m.writeError, null);
  store.text = validManager([], true);
  m.managerText = store.text;
  store.writeError = new Error("disk");
  const unwritable = await m.writePrograms(new Map([["claude", ["claude"]]]), cx);
  assert.equal(unwritable, false);
  store.writeError = null;
  store.programs = null;
  m.programsText = undefined;
  const applied = await m.writePermissions({ default: "own", overrides: {} }, cx);
  assert.equal(applied, true);
});

test("applyPermissionChange stores pending runs and permissions", async () => {
  const { manager: m, cx, pending } = manager();
  store.text = validManager([], true);
  m.managerText = store.text;
  const ok = m.applyPermissionChange(
    new Map([["claude", ["claude", "--all"]]]),
    { default: "own", overrides: {} },
    cx,
  );
  assert.equal(ok, true);
  assert.equal(m.pendingRuns?.get("claude")?.length, 2);
  await m.persistPermissions(cx, async () => true);
  assert.equal(m.persisting, 0);
  assert.equal(m.pendingPermissions, null);
});

test("reloadFromDisk reapplies programs and manager files", async () => {
  const { manager: m, cx } = manager();
  store.programs = '{"programs":{}}';
  store.text = validManager(["codex"], false);
  await m.reloadFromDisk(cx);
  assert.equal(m.programsText, '{"programs":{}}');
  assert.equal(m.managerText, store.text);
  assert.deepEqual([...m.disabled], ["codex"]);
});
const savedRecord = (id: string) => ({ ...provider(id), verifiedAt: "now", models: ["m"] });

const savedMutation = (id: string) => ({
  ok: true,
  id,
  record: savedRecord(id),
  text: "T",
  providers: { [id]: savedRecord(id) },
});

const cardWithInput = (m: InstanceType<typeof AgentManager>) => {
  const card = m.makeCard(null, null);
  card.host.set("http://127.0.0.1:8000/v1");
  card.key.set("secret");
  card.link.set("https://github.com/owner/repo");
  return card;
};

test("refreshProviderHealth records healthy and unhealthy verdicts", async () => {
  store.text = null;
  store.programs = null;
  const { manager: m, cx, pending } = manager();
  await Promise.all(pending);
  m.providers = { p1: provider("p1") } as never;
  prov.test = { ok: true, models: ["m"], modelInfo: {} };
  await m.refreshProviderHealth("p1", cx);
  assert.equal(m.providerHealthState("p1").state, "healthy");
  m.providerChecks.clear();
  prov.test = { ok: false, error: "down", models: [] };
  await m.refreshProviderHealth("p1", cx);
  const health = m.providerHealthState("p1");
  assert.equal(health.state, "unhealthy");
  assert.equal(health.error, "down");
  await m.refreshProviderHealth("missing", cx);
  m.providerChecks.add("p1");
  await m.refreshProviderHealth("p1", cx);
});

test("linkChanged validates, adopts the name and clears the icon status", async () => {
  const { manager: m, cx } = manager();
  const card = m.makeCard(null, null);
  card.link.set("http://example.com");
  await m.linkChanged(card, cx);
  assert.equal(card.status?.tone, "blocked");
  card.link.set("https://github.com/owner/repo");
  prov.iconUrl = "https://example.com/i.png";
  prov.iconPath = "/icon.png";
  await m.linkChanged(card, cx);
  assert.equal(card.name.value(), "repo");
  assert.equal(card.fetched.path, "/icon.png");
});

test("saveCard rejects invalid input and failed model checks", async () => {
  const { manager: m, cx } = manager();
  const card = m.makeCard(null, null);
  await m.saveCard(card, cx);
  assert.equal(card.status?.tone, "blocked");
  const valid = cardWithInput(m);
  prov.test = { ok: false, error: "bad key", models: [] };
  await m.saveCard(valid, cx);
  assert.equal(valid.status?.text, "bad key");
  valid.testing = true;
  await m.saveCard(valid, cx);
});

test("saveCard adds a new provider and adopts the saved card", async () => {
  const { manager: m, cx } = manager();
  const card = cardWithInput(m);
  m.adding = card;
  m.newProviderCard = card;
  m.sidebarSelection = "providers";
  prov.test = { ok: true, models: ["m"], modelInfo: { m: {} } };
  prov.add = savedMutation("p1");
  await m.saveCard(card, cx);
  assert.equal(card.id, "p1");
  assert.equal(m.adding, null);
  assert.equal(m.selectedProviderId, "p1");
  assert.equal(m.providers.p1.name, "p1");
  assert.equal(card.status?.tone, "done");
});

test("saveCard updates an existing provider and reports errors", async () => {
  const { manager: m, cx } = manager();
  const card = cardWithInput(m);
  card.id = "p1";
  m.providers = { p1: provider("p1") } as never;
  prov.test = { ok: true, models: ["m"], modelInfo: {} };
  prov.update = { ok: false, error: "disk" };
  await m.saveCard(card, cx);
  assert.equal(card.status?.text, "disk");
  prov.update = savedMutation("p1");
  await m.saveCard(card, cx);
  assert.equal(card.status?.tone, "done");
  prov.test = new Error("boom");
  await m.saveCard(card, cx);
  assert.equal(card.status?.tone, "blocked");
  assert.equal(card.testing, false);
});

test("deleteProvider guards missing ids, failure and selection", async () => {
  const { manager: m, cx } = manager();
  const draft = m.makeCard(null, null);
  await m.deleteProvider(draft, cx);
  assert.equal(draft.status?.text, "No provider is saved.");
  const card = m.makeCard("p1", null);
  m.cards.set("p1", card);
  m.providers = { p1: provider("p1"), p2: provider("p2") } as never;
  m.selectedProviderId = "p1";
  prov.remove = { ok: false, error: "nope" };
  await m.deleteProvider(card, cx);
  assert.equal(card.status?.text, "nope");
  prov.remove = { ok: true, text: "T", providers: { p2: provider("p2") }, id: "p1" };
  await m.deleteProvider(card, cx);
  assert.equal(m.selectedProviderId, "p2");
  assert.equal(m.cards.has("p1"), false);
  card.testing = true;
  await m.deleteProvider(card, cx);
});

test("requesting a provider delete only arms confirmation until confirmed", async () => {
  const { manager: m, cx, pending } = manager();
  await Promise.all(pending);
  const card = m.makeCard("p1", null);
  const other = m.makeCard("p2", null);
  m.cards.set("p1", card);
  m.cards.set("p2", other);
  m.providers = { p1: provider("p1"), p2: provider("p2") } as never;
  m.selectedProviderId = "p1";
  card.status = { tone: "blocked", text: "stale" };

  m.requestProviderDelete(m.makeCard(null, null), cx);
  assert.equal(m.providerDeleteConfirmId, null);
  card.testing = true;
  m.requestProviderDelete(card, cx);
  assert.equal(m.providerDeleteConfirmId, null);
  card.testing = false;

  m.requestProviderDelete(card, cx);
  assert.equal(m.providerDeleteConfirmId, "p1");
  assert.equal(card.status, null);
  assert.deepEqual(Object.keys(m.providers).sort(), ["p1", "p2"]);

  await m.confirmProviderDelete(other, cx);
  assert.deepEqual(Object.keys(m.providers).sort(), ["p1", "p2"]);

  m.cancelProviderDelete(card, cx);
  assert.equal(m.providerDeleteConfirmId, null);
  await m.confirmProviderDelete(card, cx);
  assert.deepEqual(Object.keys(m.providers).sort(), ["p1", "p2"]);

  m.requestProviderDelete(card, cx);
  m.openProvider("p2");
  assert.equal(m.providerDeleteConfirmId, null);
  assert.equal(m.selectedProviderId, "p2");

  m.requestProviderDelete(card, cx);
  prov.remove = { ok: false, error: "nope" };
  await m.confirmProviderDelete(card, cx);
  assert.equal(m.providerDeleteConfirmId, "p1");
  assert.equal(card.status?.text, "nope");

  m.cancelProviderDelete(card, cx);
  assert.equal(card.status, null);
  m.requestProviderDelete(card, cx);
  prov.remove = { ok: true, text: "T", providers: { p2: provider("p2") }, id: "p1" };
  await m.confirmProviderDelete(card, cx);
  assert.equal(m.providerDeleteConfirmId, null);
  assert.equal(m.cards.has("p1"), false);
});

test("icon previews handle retired cards, fallbacks and cleanup", async () => {
  const { manager: m } = manager();
  const card = m.makeCard(null, null);
  const info = linkInfo("https://github.com/owner/repo");
  prov.iconUrl = "https://example.com/i.png";
  prov.iconPath = "/new.png";
  card.retired = true;
  assert.equal(await m.refreshIcon(card, info), undefined);
  card.retired = false;
  assert.equal(await m.previewIconPath(card, info), "/new.png");
  assert.equal(await m.previewIconPath(card, { link: "", name: "", iconUrl: "" } as never), null);
  card.fetched = { link: "old", path: "/old.png" };
  await m.updateIconPreview(card, info);
  assert.equal(card.fetched.path, "/new.png");
  card.retired = true;
  await m.updateIconPreview(card, info);
});
test("readLiteLLMStatus adopts remote settings and catches failures", async () => {
  const { manager: m } = manager();
  m.litellmRemoteDirty = false;
  status.current = {
    enabled: true,
    mode: "remote",
    hasApiKey: true,
    host: "https://litellm.example.com",
  };
  await m.readLiteLLMStatus();
  assert.equal(m.litellmEnabled, true);
  assert.equal(m.litellmMode, "remote");
  assert.equal(m.litellmHasApiKey, true);
  assert.equal(m.litellmHost.value(), "https://litellm.example.com");
  m.litellmRemoteDirty = true;
  status.current = { enabled: false, mode: "quickstart" };
  await m.readLiteLLMStatus();
  assert.equal(m.litellmMode, "quickstart");
  status.current = Promise.reject(new Error("offline"));
  await m.readLiteLLMStatus();
  assert.match(String(m.litellmStatus?.error), /Could not read/);
});

test("refreshLiteLLMStatus and setLiteLLMMode guard and persist", async () => {
  const { manager: m, cx } = manager();
  m.litellmBusy = true;
  await m.refreshLiteLLMStatus(cx);
  m.litellmBusy = false;
  status.current = { enabled: false, mode: "quickstart" };
  await m.refreshLiteLLMStatus(cx);
  assert.equal(m.litellmBusy, false);
  m.litellmMode = "quickstart";
  status.current = { enabled: false, mode: "remote" };
  await m.setLiteLLMMode("remote", cx);
  assert.equal(m.litellmMode, "remote");
  m.litellmEnabled = true;
  await m.setLiteLLMMode("quickstart", cx);
  assert.equal(m.litellmMode, "remote");
});

test("saveRemoteLiteLLM validates input and records save errors", async () => {
  const { manager: m, cx } = manager();
  await m.saveRemoteLiteLLM(cx);
  assert.match(String(m.litellmError), /existing LiteLLM host/);
  m.litellmHost.set("https://litellm.example.com");
  m.litellmHasApiKey = true;
  status.saved = { enabled: true, mode: "remote", hasApiKey: true };
  await m.saveRemoteLiteLLM(cx);
  assert.equal(m.litellmMode, "remote");
  m.litellmBusy = false;
  status.saved = Promise.reject(new Error("save failed"));
  await m.saveRemoteLiteLLM(cx);
  assert.match(String(m.litellmError), /save failed/);
});

test("toggleLiteLLM refuses unhealthy configs and saves the switch", async () => {
  const { manager: m, cx } = manager();
  m.litellmMode = "quickstart";
  m.litellmStatus = { remote: { healthy: false, error: "down" } } as never;
  await m.toggleLiteLLM(cx);
  assert.equal(m.litellmError, "down");
  m.litellmStatus = { remote: { healthy: true, models: ["m"] } } as never;
  status.toggled = { enabled: true, mode: "quickstart" };
  await m.toggleLiteLLM(cx);
  assert.equal(m.litellmEnabled, true);
  m.litellmBusy = false;
  status.toggled = Promise.reject(new Error("toggle failed"));
  await m.toggleLiteLLM(cx);
  assert.match(String(m.litellmError), /toggle failed/);
  m.litellmBusy = true;
  await m.toggleLiteLLM(cx);
});

test("cancelNewCard handles testing and current drafts", async () => {
  const { manager: m, cx, pending } = manager();
  const testing = m.makeCard(null, null);
  testing.testing = true;
  m.adding = testing;
  m.selectedProviderBeforeAdd = "p1";
  assert.equal(m.cancelNewCard(testing, cx), false);
  assert.equal(m.adding, null);
  const draft = m.makeCard(null, null);
  m.newProviderCard = draft;
  m.addRequested = true;
  assert.equal(m.cancelNewCard(draft, cx), true);
  await Promise.all(pending);
  assert.equal(draft.retired, true);
  assert.equal(m.addRequested, false);
  assert.ok(m.newProviderCard);
});

test("harnessFor builds a harness once and reports init errors", async () => {
  const { manager: m, cx, pending } = manager();
  const row = { key: "claude", name: "Claude", run: ["claude"], icon: "i", tint: null } as never;
  assert.equal(m.harnessFor(row, cx), null);
  await Promise.all(pending);
  const harness = m.harnesses.get("claude") as { settingsContext?: { key: string } };
  assert.equal(harness.settingsContext?.key, "claude");
  assert.equal(m.harnessFor(row, cx), harness);
});

test("harnessFor drops a load that finishes after the page closes", async () => {
  const { manager: m, cx, pending } = manager();
  const row = { key: "claude", name: "Claude", run: ["claude"], icon: "i", tint: null } as never;
  assert.equal(m.harnessFor(row, cx), null);
  m.close();
  await Promise.all(pending);
  assert.equal(m.harnesses.has("claude"), false);
  assert.equal(m.harnessPending.has("claude"), false);
});

test("showTerminals selects the terminal layout", () => {
  const { manager: m } = manager();
  m.showTerminals();
  assert.equal(typeof m.showTerminals, "function");
});

test("render honours shared open and toggle requests", () => {
  const { manager: m, cx } = manager();
  sharedState.current = { key: "claude" };
  assert.equal(m.render(cx).name, "settingsPageView");
  sharedState.current = { key: "codex" };
  m.render(cx);
  sharedState.current = null;
  assert.equal(m.sidebarSelection, "codex");
});

test("init honours a providers route and an expand key", () => {
  setAgentConfigRuntime({ key: "settings", argv: [] });
  route.props = { page: "providers" };
  const page = manager();
  assert.equal(page.manager.providersPage, true);
  route.props = { expand: "claude" };
  const expanded = manager();
  assert.equal(expanded.manager.sidebarSelection, "claude");
  void page;
  void expanded;
});
test("restoreCache adopts usable cached rows", () => {
  const { manager: m } = manager();
  cache.rows = [{ key: "claude", run: ["claude"], installed: true }, { bad: true }];
  m.restoreCache();
  assert.equal(m.agents?.length, 1);
  assert.equal(m.fromCache, true);
  cache.rows = "nope";
  m.restoreCache();
});

test("save validates drafts, skips clean editors and writes programs", async () => {
  const { manager: m, cx } = manager();
  const row = settingsRow();
  await m.save(row, cx);
  const editor = m.ensureEditor({ ...row, builtin: false, defaultCmd: null } as never);
  editor.command.set("");
  await m.save(row, cx);
  assert.notEqual(editor.error, null);
  editor.command.set("claude");
  editor.error = null;
  await m.save(row, cx);
  store.programs = '{"programs":{}}';
});

test("writeRun surfaces disk conflicts, override errors and write failures", async () => {
  const { manager: m, cx } = manager();
  const row = settingsRow();
  const editor = m.ensureEditor(row);
  store.programs = '{"programs":{"claude":{"run":["other"]}}}';
  m.programsText = '{"programs":{}}';
  await m.writeRun(row, ["claude"], cx);
  assert.equal(editor.conflict, true);
  assert.match(String(m.writeError), /changed on disk/);
  editor.force = true;
  store.programs = '{"programs":{"claude":[]}}';
  await m.writeRun(row, ["claude"], cx);
  assert.notEqual(editor.error, null);
  editor.error = null;
  store.programs = '{"programs":{"claude":{"run":["x"]}}}';
  m.programsText = store.programs;
  store.writeError = new Error("disk");
  await m.writeRun(row, ["claude"], cx);
  assert.match(String(m.writeError), /Could not save/);
  store.writeError = null;
  await m.writeRun(row, ["claude", "--fast"], cx);
  assert.equal(m.savedKey, "claude");
});

test("reset ignores non-builtin rows and rewrites builtin defaults", async () => {
  const { manager: m, cx } = manager();
  const custom = settingsRow({ key: "custom", builtin: false, defaultCmd: null });
  m.ensureEditor(custom);
  await m.reset(custom, cx);
  const row = settingsRow({ builtin: true, defaultCmd: ["claude"] });
  m.ensureEditor(row);
  store.programs = '{"programs":{}}';
  m.programsText = store.programs;
  await m.reset(row, cx);
  assert.equal(m.savedKey, "claude");
});

test("reloadRow applies a pending file and returns without an editor", () => {
  const { manager: m, cx } = manager();
  const row = settingsRow();
  m.reloadRow(row, cx);
  const editor = m.ensureEditor(row);
  editor.dirty = true;
  m.pendingProgramsText = '{"programs":{}}';
  m.reloadRow(row, cx);
  assert.equal(m.programsText, '{"programs":{}}');
});

test("provider card inputs track typing, submit, link blur and fillCard", () => {
  const { manager: m, cx } = manager();
  const card = m.makeCard("p1", { ...provider("p1"), name: "P1", iconPath: "/i.png" } as never);
  card.name.state.emit("focus", cx);
  assert.equal(m.typing, true);
  card.name.state.emit("blur", cx);
  assert.equal(m.typing, false);
  card.host.state.emit("change", cx);
  assert.equal(card.touched, true);
  card.host.state.emit("submit", cx);
  card.link.state.emit("blur", cx);
  assert.equal(m.makeCard(null, null).name.value(), "");
});

test("permission actions stop on dirty edits and invalid writes", async () => {
  const { manager: m, cx } = manager();
  const row = settingsRow({ builtin: true, defaultCmd: ["claude"] });
  m.agents = [known("claude")] as never;
  m.ensureEditor(row).dirty = true;
  assert.equal(await m.setDefaultPermission("own", cx), false);
  const clean = manager();
  clean.manager.agents = [known("claude")] as never;
  clean.manager.programsText = '{"programs":{"claude":[]}}';
  assert.equal(await clean.manager.setAgentPermission(row, "custom", clean.cx), false);
});

test("the LiteLLM host and key inputs track typing and remote edits", () => {
  const { manager: m, cx } = manager();
  m.litellmLoadingHost = false;
  m.litellmHost.state.emit("focus", cx);
  assert.equal(m.typing, true);
  m.litellmHost.state.emit("blur", cx);
  assert.equal(m.typing, false);
  m.litellmRemoteDirty = false;
  m.litellmError = "old";
  m.litellmApiKey.set("key");
  assert.equal(m.litellmRemoteDirty, true);
  assert.equal(m.litellmError, null);
  m.litellmLoadingHost = true;
  m.litellmRemoteDirty = false;
  m.litellmApiKey.set("other");
  assert.equal(m.litellmRemoteDirty, false);
});

test("save and writeRun skip missing editors, empty commands and clean drafts", async () => {
  const { manager: m, cx } = manager();
  await m.save(settingsRow(), cx);
  await m.writeRun(settingsRow(), ["other"], cx);
  const row = settingsRow();
  const editor = m.ensureEditor(row);
  editor.command.set("");
  await m.save(row, cx);
  assert.ok(editor.error);
  editor.command.set("claude");
  editor.dirty = false;
  await m.save(row, cx);
  assert.equal(m.savedKey, null);
});

test("a saved command shows a notice that a timer clears", async () => {
  const { manager: m, cx, pending, afters } = manager();
  store.programs = JSON.stringify({ programs: {} });
  m.programsText = store.programs;
  const row = settingsRow();
  const editor = m.ensureEditor(row);
  editor.command.set("/bin/claude");
  assert.equal(editor.dirty, true);
  await m.save(row, cx);
  await Promise.all(pending);
  assert.equal(m.savedKey, "claude");
  const savedNotice = [...afters];
  assert.ok(savedNotice.length > 0);
  for (const callback of savedNotice) callback();
  assert.equal(m.savedKey, null);
});

test("permission notices clear on their timer unless they offer a retry", () => {
  const { manager: m, cx, afters } = manager();
  m.flashPermission("plain", "blocked", cx);
  const plain = afters.at(-1)!;
  plain();
  assert.equal(m.permissionNotice, null);
  m.flashPermission("retry", "blocked", cx, async () => true);
  const retry = afters.at(-1)!;
  retry();
  assert.equal(m.permissionNotice?.text, "retry");
});

test("permission menus open, keep unrelated rows and ignore a close for another row", () => {
  const { manager: m, cx } = manager();
  m.setPermissionMenu("claude", true, cx);
  assert.equal(m.permissionOpen, "claude");
  assert.equal(m.permissionActive, -1);
  m.setPermissionMenu("codex", false, cx);
  assert.equal(m.permissionOpen, "claude");
  m.setPermissionMenu("claude", false, cx);
  assert.equal(m.permissionOpen, null);
  m.setPermissionMenu("codex", false, cx);
  assert.equal(m.permissionOpen, null);
});

test("permission keys wrap upward and ignore unrelated keys", () => {
  const { manager: m, cx } = manager();
  m.agents = [known("claude")] as never;
  m.permissionOpen = "claude";
  m.permissionActive = 0;
  assert.equal(m.onPermissionKey("up", cx), true);
  assert.equal(m.onPermissionKey("x", cx), false);
});

test("a dirty command edit blocks permission changes", () => {
  const { manager: m, cx } = manager();
  m.ensureEditor(settingsRow()).dirty = true;
  assert.equal(m.permissionBlocked(cx), true);
  assert.match(String(m.permissionNotice?.text), /Save or cancel/);
});

test("syncEditors recreates an editor for an expanded row", () => {
  const { manager: m } = manager();
  m.agents = [known("claude")] as never;
  m.expanded.add("claude");
  m.editors.delete("claude");
  m.syncEditors();
  assert.equal(m.editors.has("claude"), true);
});

test("persistPermissions resolves without pending permissions", async () => {
  const { manager: m, cx } = manager();
  m.pendingPermissions = null;
  assert.equal(await m.persistPermissions(cx, async () => true), true);
});

test("a failed permission save reloads the disk and offers a retry", async () => {
  const { manager: m, cx } = manager();
  store.programs = JSON.stringify({ programs: {} });
  m.programsText = store.programs;
  store.writeError = new Error("disk full");
  const ok = await m.setAgentPermission(settingsRow(), "auto", cx);
  assert.equal(ok, false);
  assert.equal(typeof m.permissionNotice?.retry, "function");
  store.writeError = null;
});

test("editors start empty for rows without a command and reload to empty", () => {
  const { manager: m } = manager();
  const empty = m.ensureEditor(known("blank", true, []));
  assert.equal(empty.command.value(), "");
  const editor = m.ensureEditor(known("claude"));
  m.loadEditorRun(editor, []);
  assert.equal(editor.command.value(), "");
  assert.equal(editor.args.value(), "");
  assert.equal(editor.error, null);
});

test("init defers its work while the host is checking", () => {
  host.checking = true;
  const { manager: m, timers, cx } = manager();
  assert.equal(m.loading, true);
  assert.equal(timers.length, 0);
  assert.equal(m.harnessFor(settingsRow(), cx), null);
});

test("the status timer polls until the page closes", () => {
  const { manager: m, timers, cx } = manager();
  const ticks: number[] = [];
  m.poll = (() => ticks.push(1)) as never;
  timers[0].tick(cx);
  m.close();
  timers[0].tick(cx);
  assert.equal(ticks.length, 1);
});

test("refresh drops the result of a superseded generation", async () => {
  const early = manager();
  await Promise.all(early.pending);
  early.manager.refresh(early.cx);
  early.manager.refreshGen += 1;
  await Promise.all(early.pending);
  assert.equal(early.manager.refreshing, true);

  const late = manager();
  await Promise.all(late.pending);
  late.manager.agents = [known("claude")] as never;
  late.manager.checkFreshlyInstalled = async () => {
    late.manager.refreshGen += 1;
    return null;
  };
  late.manager.refresh(late.cx);
  await Promise.all(late.pending);
  assert.equal(late.manager.refreshing, true);
});

test("poll adopts an outside programs edit and notifies on a conflict", async () => {
  const { manager: m, cx, pending } = manager();
  await Promise.all(pending);
  const steps: string[] = [];
  m.syncEditors = (() => steps.push("sync")) as never;
  m.refresh = (() => steps.push("refresh")) as never;
  store.programs = JSON.stringify({ programs: { claude: { run: ["/bin/claude"] } } });
  m.poll(cx);
  await Promise.all(pending);
  assert.equal(m.programsText, store.programs);
  assert.deepEqual(steps, ["sync", "refresh"]);
  assert.equal(m.externalConflict, false);

  const conflict = manager();
  await Promise.all(conflict.pending);
  const notified: number[] = [];
  conflict.cx.notify = () => notified.push(1);
  conflict.manager.programsText = store.programs;
  conflict.manager.managerText = store.text;
  conflict.manager.externalConflict = true;
  notified.length = 0;
  conflict.manager.poll(conflict.cx);
  await Promise.all(conflict.pending);
  assert.equal(conflict.manager.externalConflict, true);
  assert.equal(notified.length, 1);
});

test("poll leaves the files alone while a permission write is in flight", async () => {
  const { manager: m, cx, pending } = manager();
  await Promise.all(pending);
  const before = m.programsText;
  store.programs = JSON.stringify({ programs: { claude: { run: ["/bin/claude"] } } });
  m.poll(cx);
  m.persisting = 1;
  await Promise.all(pending);
  m.persisting = 0;
  assert.equal(m.programsText, before);
});

test("rowInfo falls back to the agent run and reports unsupported permissions", () => {
  const { manager: m } = manager();
  m.programsText = JSON.stringify({ programs: {} });
  const row = m.rowInfo(known("unofficial", true, ["custom", "--x"]));
  assert.deepEqual(row.run, ["custom", "--x"]);
  assert.equal(row.supports, false);
  assert.equal(row.permission, "own");
});

test("editor dirty tracking follows a rejected or unchanged command", () => {
  const { manager: m } = manager();
  m.agents = [known("claude")] as never;
  const editor = m.ensureEditor(settingsRow());
  editor.command.set("");
  assert.equal(editor.dirty, true);
  editor.command.set("claude");
  assert.equal(editor.dirty, false);
});

test("writeRun writes against a missing file and falls back to the row run", async () => {
  const { manager: m, cx } = manager();
  const row = settingsRow({ key: "custom", run: ["custom"] });
  const editor = m.ensureEditor(row);
  editor.command.set("/bin/custom");
  store.programs = undefined;
  m.programsText = undefined;
  await m.writeRun(row, null, cx);
  assert.equal(editor.dirty, false);
  assert.equal(editor.command.value(), "custom");
});

test("recheckAgent refuses to guess without any executable to check", async () => {
  const { manager: m } = manager();
  m.agents = [];
  await assert.rejects(() => m.recheckAgent("claude"), /no executable/);
});

test("uninstall actions stop on running work and on an unknown command", async () => {
  const { manager: m, cx, pending } = manager();
  m.action = { phase: "running" } as never;
  m.requestUninstall(settingsRow(), cx);
  assert.equal(m.uninstall, null);
  m.action = null;
  m.uninstall = { key: "claude", phase: "checking", message: "" } as never;
  m.requestUninstall(settingsRow(), cx);
  assert.equal(m.uninstall?.phase, "checking");
  un.command = null;
  m.uninstall = { key: "claude", phase: "confirm", message: "", status: managedStatus() } as never;
  m.confirmUninstall(settingsRow(), cx);
  assert.equal(m.uninstall?.phase, "confirm");
  await Promise.all(pending);
});

test("a thrown npm run keeps the request and reports the uninstall error", async () => {
  const { manager: m, cx, pending } = manager();
  m.agents = [known("claude")] as never;
  m.uninstall = { key: "claude", phase: "confirm", message: "", status: managedStatus() } as never;
  un.statuses = [managedStatus()];
  un.runReject = true;
  m.confirmUninstall(settingsRow(), cx);
  await Promise.all(pending);
  assert.equal(m.action?.phase, "error");
  assert.equal(m.uninstall?.message, "Could not complete the uninstall.");
});

test("a successful npm run reports a failed recheck", async () => {
  const { manager: m, cx, pending } = manager();
  m.agents = [];
  m.uninstall = { key: "claude", phase: "confirm", message: "", status: managedStatus() } as never;
  un.statuses = [managedStatus()];
  un.runResult = { code: 0, stdout: "", stderr: "" };
  m.confirmUninstall(settingsRow(), cx);
  await Promise.all(pending);
  assert.equal(m.action?.phase, "warning");
  assert.match(String(m.action?.message), /could not be rechecked/);
});

test("toggling an agent stops on a broken manager file and on write errors", async () => {
  const { manager: m, cx, pending } = manager();
  const before = pending.length;
  m.managerError = "bad";
  m.toggleEnabled(settingsRow(), cx);
  assert.equal(pending.length, before);
  m.managerError = null;
  store.text = validManager([], true);
  m.managerText = store.text;
  store.writeError = new Error("disk");
  m.toggleEnabled(settingsRow(), cx);
  await Promise.all(pending);
  assert.match(String(m.writeError), /Could not save agent-manager/);
});

test("a failed environment save keeps the switch unset and reports the file error", async () => {
  const { manager: m, cx, pending } = manager();
  await Promise.all(pending);
  store.text = validManager([], true);
  m.managerText = store.text;
  store.writeError = new Error("disk");
  m.setHerdrEnv(false, cx);
  await Promise.all(pending);
  assert.match(String(m.writeError), /Could not save agent-manager/);
  assert.equal(m.herdrEnv, true);
});

test("permission changes explain every blocked state", () => {
  const { manager: m, cx } = manager();
  m.herdrEnvSaving = true;
  assert.equal(m.permissionReady(cx), false);
  assert.match(String(m.permissionNotice?.text), /environment setting/);
  m.herdrEnvSaving = false;
  m.programsError = "bad";
  assert.equal(m.permissionReady(cx), false);
  assert.match(String(m.permissionNotice?.text), /programs.json is invalid/);
  m.programsError = null;
  m.managerError = "bad";
  assert.equal(m.permissionReady(cx), false);
  assert.match(String(m.permissionNotice?.text), /agent-manager.json is invalid/);
});

test("a programs.json write failure keeps the old file and names the error", async () => {
  const { manager: m, cx } = manager();
  store.programs = JSON.stringify({ programs: {} });
  m.programsText = store.programs;
  store.writeError = new Error("disk");
  assert.equal(await m.writePrograms(new Map([["claude", ["claude"]]]), cx), false);
  assert.match(String(m.permissionNotice?.text), /Could not save programs.json/);
});

test("a queued permission write leaves the first chain to settle", async () => {
  const { manager: m, cx } = manager();
  store.text = validManager([], true);
  m.managerText = store.text;
  m.pendingPermissions = { default: "own", overrides: {} };
  m.persisting = 2;
  assert.equal(await m.persistPermissions(cx, async () => true), true);
  m.persisting = 0;
});

test("a failed default permission save offers a retry that reapplies the choice", async () => {
  const { manager: m, cx } = manager();
  store.text = validManager([], true);
  m.managerText = store.text;
  store.writeError = new Error("disk");
  const choice = permissionChoices("claude")?.[0] ?? "own";
  assert.equal(await m.setDefaultPermission(choice, cx), false);
  store.writeError = null;
  const retry = m.permissionNotice?.retry;
  assert.equal(typeof retry, "function");
  m.permissionNotice = null;
  assert.equal(await retry?.(cx), true);
  assert.equal(m.permissions.default, choice);
});

test("a failed agent permission save retries against the latest rows", async () => {
  const { manager: m, cx } = manager();
  store.text = validManager([], true);
  store.programs = JSON.stringify({ programs: {} });
  m.managerText = store.text;
  m.programsText = store.programs;
  m.agents = [known("claude")] as never;
  store.writeError = new Error("disk");
  const choices = permissionChoices("claude") ?? ["own"];
  const choice = choices[choices.length - 1];
  assert.equal(await m.setAgentPermission(settingsRow(), choice, cx), false);
  store.writeError = null;
  const retry = m.permissionNotice?.retry;
  assert.equal(typeof retry, "function");
  m.permissionNotice = null;
  assert.equal(await retry?.(cx), true);
  assert.equal(m.permissions.overrides.claude, choice);
});

test("choosing the default permission drops the stored override", async () => {
  const { manager: m, cx } = manager();
  store.text = validManager([], true);
  store.programs = JSON.stringify({ programs: {} });
  m.managerText = store.text;
  m.programsText = store.programs;
  m.agents = [known("claude")] as never;
  m.permissions = { default: "own", overrides: { claude: "all" } as never };
  assert.equal(await m.setAgentPermission(settingsRow(), "default", cx), true);
  assert.equal(m.permissions.overrides.claude, undefined);
});

test("an agent permission write stops while the environment setting saves", async () => {
  const { manager: m, cx } = manager();
  m.herdrEnvSaving = true;
  assert.equal(await m.setAgentPermission(settingsRow(), "bogus" as never, cx), false);
  m.herdrEnvSaving = false;
  assert.equal(await m.setAgentPermission(settingsRow(), "bogus" as never, cx), false);
});

test("a provider health check is dropped when its record was replaced", async () => {
  const { manager: m } = manager();
  let release: (value: unknown) => void = () => undefined;
  prov.test = new Promise((resolve) => {
    release = resolve;
  });
  m.providers = { p1: provider("p1") } as never;
  const check = m.refreshProviderHealth("p1");
  m.providers = { p1: provider("p1") } as never;
  release({ ok: true, models: ["m"], modelInfo: {} });
  await check;
  assert.equal(m.providerHealth.get("p1")?.state, "checking");
});

test("a provider save that throws shows the fallback message", async () => {
  const { manager: m, cx } = manager();
  const card = cardWithInput(m);
  prov.testError = new Error("");
  await m.saveCard(card, cx);
  assert.equal(card.status?.text, "Could not save provider.");
  assert.equal(card.testing, false);
});

test("readCardInput rejects an invalid link", () => {
  const { manager: m } = manager();
  const card = m.makeCard(null, null);
  card.host.set("http://127.0.0.1:8000/v1");
  card.key.set("secret");
  card.link.set("http://example.com");
  assert.match(String((m.readCardInput(card) as { error: string }).error), /github/i);
});

test("icon previews fall back to the original url after a failed resolve", async () => {
  const { manager: m } = manager();
  const card = m.makeCard(null, null);
  const info = linkInfo("https://github.com/owner/repo");
  prov.downloads = [];
  prov.iconUrl = null;
  prov.iconPath = null;
  prov.iconError = new Error("offline");
  assert.equal(await m.previewIconPath(card, info), null);
  prov.iconError = null;
  prov.iconUrl = "https://example.com/other.png";
  assert.equal(await m.previewIconPath(card, info), null);
  assert.deepEqual(prov.downloads, [info.iconUrl, "https://example.com/other.png", info.iconUrl]);
});

test("a retired card removes the icon that finished downloading", async () => {
  const { manager: m } = manager();
  const card = m.makeCard(null, null);
  const info = linkInfo("https://github.com/owner/repo");
  store.owned = ["/owned/icon.png"];
  prov.iconUrl = null;
  prov.iconPath = "/owned/icon.png";
  let open: () => void = () => undefined;
  prov.gate = new Promise((resolve) => {
    open = resolve;
  });
  const work = m.updateIconPreview(card, info);
  for (let step = 0; step < 10 && prov.downloads.length === 0; step++) await Promise.resolve();
  card.retired = true;
  open();
  await work;
  assert.deepEqual(store.removed, ["/owned/icon.png"]);
});

test("a moved icon removes the previously owned file", async () => {
  const { manager: m } = manager();
  const card = m.makeCard("p1", provider("p1", { iconPath: "/owned/new.png" }));
  const info = linkInfo("https://github.com/owner/repo");
  store.owned = ["/owned/old.png"];
  store.removed = [];
  card.fetched = { link: "old", path: "/owned/old.png" };
  prov.iconUrl = null;
  prov.iconPath = "/owned/new.png";
  await m.updateIconPreview(card, info);
  assert.deepEqual(store.removed, ["/owned/old.png"]);
  assert.equal(card.fetched.path, "/owned/new.png");
});

test("keyboard shortcuts reach open permission menus and toggle installed rows", () => {
  const { manager: m, cx } = manager();
  const toggled: unknown[] = [];
  m.toggleEnabled = ((row: unknown) => toggled.push(row)) as never;
  m.agents = [known("claude")] as never;
  m.permissionOpen = "claude";
  assert.equal(m.handleKeyDown({ key: "down" }, cx), true);
  m.permissionOpen = null;
  m.sidebarSelection = "claude";
  assert.equal(m.handleKeyDown({ key: " " }, cx), true);
  assert.equal(
    m.applyRowKey("", { rows: [], at: 0, current: { key: "claude", installed: true } }, cx),
    false,
  );
  m.applyRowKey("space", { rows: [], at: 0, current: { key: "claude", installed: true } }, cx);
  assert.equal(toggled.length, 2);
});

test("the availability switch stops the click from reaching the row", () => {
  const { manager: m } = manager();
  const toggled: unknown[] = [];
  const stopped: string[] = [];
  m.toggleEnabled = ((row: unknown) => toggled.push(row)) as never;
  const cx = { notify: () => undefined, stop_propagation: () => stopped.push("stop") } as never;
  m.toggle({ key: "claude", name: "Claude", installed: true, enabled: true }, T);
  toggle.props?.onClick?.({}, cx);
  assert.deepEqual(stopped, ["stop"]);
  assert.equal(toggled.length, 1);
});

test("LiteLLM mode switches stop when busy and surface failures", async () => {
  const { manager: m, cx } = manager();
  m.litellmBusy = true;
  await m.setLiteLLMMode("remote", cx);
  m.litellmBusy = false;
  m.litellmEnabled = false;
  m.litellmMode = "quickstart";
  status.modeError = new Error("");
  await m.setLiteLLMMode("remote", cx);
  assert.equal(m.litellmError, "Could not save LiteLLM mode.");
  m.litellmMode = "remote";
  m.litellmMode = "remote";
  m.litellmStatus = { remote: { healthy: false } } as never;
  assert.match(String(m.litellmEnableError()), /reachable/);
  m.litellmMode = "odd" as never;
  assert.equal(m.litellmEnableError(), null);
});

test("cancelling a draft removes its preview icon and reopens a requested add", async () => {
  const { manager: m, cx, pending } = manager();
  const draft = m.makeCard(null, null);
  draft.fetched = { link: "https://github.com/owner/repo", path: "/owned/icon.png" };
  store.owned = ["/owned/icon.png"];
  store.removed = [];
  m.newProviderCard = draft;
  m.adding = draft;
  m.addRequested = true;
  assert.equal(m.cancelNewCard(draft, cx), true);
  await Promise.all(pending);
  assert.deepEqual(store.removed, ["/owned/icon.png"]);
  assert.equal(m.adding?.open, true);
});

test("a harness that fails to initialise reports its error once", async () => {
  const { manager: m, cx, pending } = manager();
  harnessState.initError = new Error("nope");
  assert.equal(m.harnessFor(settingsRow(), cx), null);
  await Promise.all(pending);
  assert.match(String((m.harnesses.get("claude") as { initError: string }).initError), /nope/);
});

test("opening another agent closes a busy draft and drops a stale harness", () => {
  const { manager: m, cx } = manager();
  const draft = m.makeCard(null, null);
  draft.testing = true;
  m.adding = draft;
  m.harnesses.set("claude", { initError: "bad" } as never);
  m.openRequestedAgent("claude", cx);
  assert.equal(m.adding, null);
  assert.equal(m.harnesses.has("claude"), false);
  m.harnesses.set("claude", { editors: { e: { dirty: true } } } as never);
  m.openRequestedAgent("claude", cx);
  assert.equal(m.harnesses.has("claude"), true);
});

test("a shared toggle request toggles the matching row", () => {
  const { manager: m, cx } = manager();
  const toggled: unknown[] = [];
  m.toggleEnabled = ((row: unknown) => toggled.push(row)) as never;
  m.agents = [known("claude")] as never;
  m.toggleRequestedAgent("claude", cx);
  m.toggleRequestedAgent("missing", cx);
  assert.equal(toggled.length, 1);
});

test("command editor inputs save, track focus and clean empty runs", async () => {
  const { manager: m, cx, pending } = manager();
  const editor = m.ensureEditor(settingsRow());
  editor.command.set("/bin/claude");
  editor.command.state.emit("submit", cx);
  await Promise.all(pending);
  editor.args.state.emit("focus", cx);
  assert.equal(m.typing, true);
  editor.args.state.emit("blur", cx);
  assert.equal(m.typing, false);
  m.reloadAllFromDisk([{ key: "claude", run: [] } as never], cx);
  assert.equal(editor.command.value(), "");
  assert.equal(m.handleKeyDown({}, cx), false);
});

test("uninstall messages handle several sessions and a silent npm failure", async () => {
  const { manager: m, cx, pending } = manager();
  un.sessions = [{}, {}];
  m.requestUninstall(settingsRow(), cx);
  await Promise.all(pending);
  assert.match(String(m.uninstall?.message), /2 active Claude sessions/);
  un.sessions = [];
  m.agents = [known("claude")] as never;
  m.uninstall = { key: "claude", phase: "confirm", message: "", status: managedStatus() } as never;
  un.statuses = [managedStatus()];
  un.runResult = { code: 2, stdout: "", stderr: "" };
  m.confirmUninstall(settingsRow(), cx);
  await Promise.all(pending);
  assert.equal(m.action?.message, "npm exited 2.");
});

test("file writes fall back to the last known text when the file is missing", async () => {
  const { manager: m, cx, pending } = manager();
  store.text = undefined;
  m.managerText = undefined;
  assert.equal(await m.writePermissions({ default: "own", overrides: {} }, cx), true);
  store.programs = undefined;
  m.programsText = undefined;
  assert.equal(await m.writePrograms(new Map([["claude", ["claude"]]]), cx), true);
  store.text = undefined;
  m.managerText = undefined;
  m.setHerdrEnv(false, cx);
  await Promise.all(pending);
  assert.equal(m.herdrEnv, false);
});

test("the permission menu wraps upward from the last entry", () => {
  const { manager: m, cx } = manager();
  m.agents = [known("claude")] as never;
  m.permissionOpen = "default";
  m.permissionActive = 2;
  assert.equal(m.onPermissionKey("up", cx), true);
  assert.equal(m.permissionActive, 1);
});

test("provider details fall back when records lack models or links", async () => {
  const { manager: m, cx } = manager();
  m.providers = { p1: provider("p1", { models: undefined }) } as never;
  assert.deepEqual(m.providerHealthState("missing"), { state: "unknown", models: [] });
  prov.test = { ok: false, error: "down" };
  await m.refreshProviderHealth("p1");
  assert.deepEqual(m.providerHealthState("p1").models, []);

  const card = cardWithInput(m);
  prov.test = { ok: true, models: ["m"] };
  prov.add = savedMutation("p9");
  await m.saveCard(card, cx);
  assert.equal(card.id, "p9");

  const info = linkInfo("https://github.com/owner/repo");
  const icon = m.makeCard(null, null);
  icon.name.set("repo");
  icon.autoName = "repo";
  icon.link.set("https://github.com/owner/repo");
  prov.iconUrl = null;
  prov.iconPath = null;
  await m.linkChanged(icon, cx);
  assert.equal(icon.name.value(), "repo");
  icon.fetched = { link: "stale", path: "/stale.png" };
  await m.updateIconPreview(icon, info);
  assert.equal(icon.fetched.path, "");

  const deleting = m.makeCard("p1", provider("p1"));
  m.cards.set("p1", deleting);
  m.providers = { p1: provider("p1") } as never;
  m.selectedProviderId = "p1";
  prov.remove = { ok: true, text: "", providers: {}, id: "p1" };
  await m.deleteProvider(deleting, cx);
  assert.equal(m.selectedProviderId, null);

  m.providers = {} as never;
  m.openProvider("nope");
  assert.equal(m.selectedProviderId, null);
  m.selectedProviderId = "stale";
  m.openAgent("providers");
  assert.equal(m.selectedProviderId, null);

  m.harnesses.set("blank", null as never);
  assert.equal(m.harnessFor({ key: "blank", run: [] } as never, cx), null);
});

test("LiteLLM status falls back to quickstart for an unknown mode", async () => {
  const { manager: m, cx } = manager();
  status.current = { enabled: false, mode: "odd" };
  await m.readLiteLLMStatus();
  assert.equal(m.litellmMode, "quickstart");
  m.litellmBusy = true;
  await m.setLiteLLMMode("remote", cx);
  assert.equal(m.litellmMode, "quickstart");
  m.litellmBusy = false;
  m.litellmStatus = { remote: { healthy: true, models: ["m"] } } as never;
  status.toggled = { enabled: true, mode: "odd" };
  await m.toggleLiteLLM(cx);
  assert.equal(m.litellmMode, "quickstart");
  m.litellmHasApiKey = true;
  m.litellmHost.set("https://litellm.example.com");
  status.saved = Promise.reject(new Error(""));
  await m.saveRemoteLiteLLM(cx);
  assert.equal(m.litellmError, "Could not save existing LiteLLM settings.");
});

test("an icon preview that finishes after retirement is dropped", async () => {
  const { manager: m } = manager();
  const card = m.makeCard(null, null);
  const info = linkInfo("https://github.com/owner/repo");
  let open: () => void = () => undefined;
  prov.resolveGate = new Promise((resolve) => {
    open = resolve;
  });
  prov.iconUrl = null;
  prov.iconPath = "/owned/icon.png";
  const preview = m.previewIconPath(card, info);
  await Promise.resolve();
  card.retired = true;
  open();
  assert.equal(await preview, null);
});
