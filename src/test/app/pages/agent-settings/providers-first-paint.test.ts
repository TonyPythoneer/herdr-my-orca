import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import AgentManager from "@/app/pages/agent-settings/AgentSettings.herdr";
import { visibleSections } from "@/app/pages/agent-settings/page-view";
import type { AgentSettingsViewOwner } from "@/app/pages/agent-settings/agent-settings-types";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";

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
  layout: () => ({}),
  knownAgents: async () => host.agents,
  exec: async () => ({ code: 0, stdout: "", stderr: "" }),
  readTextFile: async (path: string) => diskText(path),
  writeTextFile: async () => null,
}));
vi.mock("@/app/components/Switch.herdr", () => ({
  default: () => recordedElement("Switch"),
}));
vi.mock("@/app/overlays/agent-launch-options/agent-config-view.js", () => ({
  createAgentConfigClass: () =>
    class {
      settingsContext: unknown = undefined;
      init() {}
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
vi.mock("@/app/services/agent/install.js", () => ({
  activeSessions: () => [],
  uninstallCommand: () => null,
  runNpmUninstall: async () => ({ code: 0, stdout: "", stderr: "" }),
}));
vi.mock("@/app/stores/agent/install-status.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    loginShellPath: async () => "/bin/zsh",
    npmInstallStatus: async () => undefined,
  };
});
vi.mock("@/app/pages/agent-settings/permission-menu.ts", () => ({
  agentPermissionItems: () => [],
  defaultPermissionItems: () => [],
}));
vi.mock("@/app/pages/agent-settings/PermissionRow.herdr", () => ({
  default: () => recordedElement("permissionRow"),
}));
vi.mock("@/app/stores/agent/settings.js", () => ({
  readSettingsFile: async (path: string) => diskText(path),
  readSettingsText: async (path: string) => diskText(path),
  readProgramsText: async () => store.programs,
  removeSettingsFile: async () => undefined,
  writeSettingsText: async () => undefined,
  MANAGER_PATH: "agent-manager.json",
  PROGRAMS_PATH: "programs.json",
  PROVIDERS_PATH: "model-providers.json",
  ownedProviderIcon: () => null,
}));
vi.mock("@/app/services/provider/operations.js", () => ({
  testProviderHealth: async () => ({ ok: true }),
  testProviderModels: async () => ({ ok: true, models: ["m"], modelInfo: {} }),
  addProviderRecord: async () => null,
  updateProviderRecord: async () => null,
  deleteProviderRecord: async () => null,
}));
vi.mock("@/app/components/provider-icon.js", () => ({
  resolveProviderIconUrl: async (info: { iconUrl: string }) => info.iconUrl,
  downloadProviderIcon: async () => null,
}));
vi.mock("@/app/stores/agent/inventory-cache.js", () => ({
  readAgentInventoryCache: () => cache.rows,
  writeAgentInventoryCache: () => undefined,
}));
vi.mock("@/app/apis/providers/litellm.js", () => ({
  LITELLM_MODES: ["quickstart", "remote"],
  readLiteLLMGatewayStatus: async () => status.current,
  saveRemoteLiteLLMSettings: async () => status.saved,
  setLiteLLMGatewayMode: async () => undefined,
  toggleLiteLLMGateway: async () => status.toggled,
}));

const host = vi.hoisted(() => ({
  checking: false,
  agents: [] as Array<{ key: string; name: string; run: string[]; installed: boolean }>,
}));
const route = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));
const sharedState = vi.hoisted(() => ({ current: null as unknown }));
const cache = vi.hoisted(() => ({ rows: null as unknown }));
const store = vi.hoisted(() => ({
  programs: null as string | null | undefined,
  managerText: null as string | null | undefined,
  providersText: null as string | null | undefined,
}));
const status = vi.hoisted(() => ({
  current: null as unknown,
  saved: null as unknown,
  toggled: null as unknown,
}));

function diskText(path: string): string | null | undefined {
  if (path.includes("programs")) return store.programs;
  if (path.includes("model-providers")) return store.providersText;
  return store.managerText;
}

const providerRecord = (id: string, name: string) => ({
  id,
  name,
  host: "http://127.0.0.1:8000/v1",
  apiKey: "key",
  models: ["m1"],
  iconPath: "",
});
const providersFixture = JSON.stringify({
  p1: providerRecord("p1", "Disk Provider One"),
  p2: providerRecord("p2", "Disk Provider Two"),
});
const managerFixture = JSON.stringify({
  disabled: [],
  permissions: { default: "own", overrides: {} },
  herdrEnv: true,
});
const knownClaude = { key: "claude", name: "Claude", run: ["claude"], installed: true };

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

function createInput() {
  return textInput();
}

function fakeContext() {
  const timers: Array<{ cancel: () => void; tick: (tickCx: never) => void }> = [];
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
      after: (_delay: number) => ({ cancel: () => undefined }),
    },
    stop_propagation: () => undefined,
    sleep: async () => undefined,
  };
  return { cx: cx as never, timers, pending };
}

function manager() {
  setAgentConfigRuntime({ key: "settings", argv: [] });
  const { cx, timers, pending } = fakeContext();
  const instance = new AgentManager();
  instance.init({}, cx);
  return { manager: instance, cx, timers, pending };
}

afterEach(() => {
  clearAgentConfigRuntime();
  host.checking = false;
  host.agents = [];
  route.props = {};
  sharedState.current = null;
  cache.rows = null;
  store.programs = null;
  store.managerText = null;
  store.providersText = null;
  status.current = null;
  status.saved = null;
  status.toggled = null;
});

function seedDisk() {
  store.providersText = providersFixture;
  store.managerText = managerFixture;
  store.programs = '{"programs":{}}';
}

beforeEach(seedDisk);

test.each([
  {
    label: "providers paint while detection is pending",
    sidebarSelection: "providers",
    loading: true,
    agents: null,
    expected: {
      providersSelected: true,
      loading: false,
      globalSelected: false,
      showAgent: false,
      showProviders: true,
    },
  },
  {
    label: "global paints while detection is pending",
    sidebarSelection: "global",
    loading: true,
    agents: null,
    expected: {
      providersSelected: false,
      loading: false,
      globalSelected: true,
      showAgent: false,
      showProviders: false,
    },
  },
  {
    label: "global paints from cached agents",
    sidebarSelection: "global",
    loading: true,
    agents: [knownClaude],
    expected: {
      providersSelected: false,
      loading: false,
      globalSelected: true,
      showAgent: false,
      showProviders: false,
    },
  },
  {
    label: "agent section waits for detection without agents",
    sidebarSelection: "claude",
    loading: true,
    agents: null,
    expected: {
      providersSelected: false,
      loading: true,
      globalSelected: false,
      showAgent: false,
      showProviders: false,
    },
  },
  {
    label: "agent section paints once agents exist",
    sidebarSelection: "claude",
    loading: true,
    agents: [knownClaude],
    expected: {
      providersSelected: false,
      loading: false,
      globalSelected: false,
      showAgent: true,
      showProviders: false,
    },
  },
  {
    label: "agent section paints after loading finishes empty",
    sidebarSelection: "claude",
    loading: false,
    agents: null,
    expected: {
      providersSelected: false,
      loading: false,
      globalSelected: false,
      showAgent: true,
      showProviders: false,
    },
  },
])("$label", ({ sidebarSelection, loading, agents, expected }) => {
  const owner = { sidebarSelection, loading, agents } as unknown as AgentSettingsViewOwner;
  assert.deepEqual(visibleSections(owner), expected);
});

test.each([{ checking: true }, { checking: false }])(
  "cold providers page paints disk providers while checking=$checking",
  async ({ checking }) => {
    host.checking = checking;
    route.props = { page: "providers" };
    const { manager: m, cx, pending } = manager();
    await Promise.all(pending);
    assert.equal(m.providersPage, true);
    assert.equal(m.sidebarSelection, "providers");
    assert.deepEqual(Object.keys(m.providers).sort(), ["p1", "p2"]);
    assert.equal(m.providers.p1.name, "Disk Provider One");
    assert.equal(m.providers.p2.name, "Disk Provider Two");
    assert.equal(m.cards.get("p1")?.name.value(), "Disk Provider One");
    assert.equal(m.selectedProviderId, "p1");
    assert.equal(visibleSections(m).showProviders, true);
    assert.equal(m.render(cx).name, "providersPageView");
  },
);

test("detection completion fills agents without losing the providers section", async () => {
  host.checking = true;
  route.props = { page: "providers" };
  const { manager: m, cx, pending } = manager();
  await Promise.all(pending);
  assert.equal(m.agents, null);
  assert.equal(m.loading, true);
  assert.equal(m.providers.p1.name, "Disk Provider One");

  host.checking = false;
  host.agents = [knownClaude];
  m.refresh(cx);
  await Promise.all(pending);

  assert.equal(m.loading, false);
  assert.deepEqual(
    (m.agents ?? []).map((agent: { key: string }) => agent.key),
    ["claude"],
  );
  assert.equal(m.providersPage, true);
  assert.equal(m.sidebarSelection, "providers");
  assert.equal(m.providers.p1.name, "Disk Provider One");
  assert.equal(m.selectedProviderId, "p1");
  assert.equal(m.render(cx).name, "providersPageView");
});

test.each([
  {
    label: "global to providers to global on one instance",
    steps: [
      { props: { role: "agent-settings" }, renderName: "settingsPageView" },
      { props: { page: "providers" }, renderName: "providersPageView" },
      { props: { role: "agent-settings" }, renderName: "settingsPageView" },
      { props: { page: "providers" }, renderName: "providersPageView" },
    ],
  },
])("$label", async ({ steps }) => {
  route.props = {};
  host.agents = [knownClaude];
  const { manager: m, cx, pending } = manager();
  await Promise.all(pending);
  assert.equal(m.providersPage, false);
  assert.equal(m.sidebarSelection, "global");
  assert.equal(m.providers.p1.name, "Disk Provider One");

  const editor = m.ensureEditor({
    key: "claude",
    name: "Claude",
    run: ["claude"],
    installed: true,
  } as never);
  m.expanded.add("claude");

  for (const step of steps) {
    m.update(step.props);
    assert.equal(m.render(cx).name, step.renderName);
    assert.equal(m.providersPage, step.renderName === "providersPageView");
    assert.equal(
      m.sidebarSelection,
      step.renderName === "providersPageView" ? "providers" : "global",
    );
    assert.equal(m.providers.p1.name, "Disk Provider One");
  }

  assert.equal(m.editors.get("claude"), editor);
  assert.equal(m.expanded.has("claude"), true);
});

test("live host page props switch an existing instance on render", async () => {
  route.props = {};
  const { manager: m, cx, pending } = manager();
  await Promise.all(pending);
  assert.equal(m.render(cx).name, "settingsPageView");

  route.props = { page: "providers" };
  assert.equal(m.render(cx).name, "providersPageView");
  assert.equal(m.sidebarSelection, "providers");

  m.update({ role: "agent-settings" });
  route.props = {};
  assert.equal(m.render(cx).name, "settingsPageView");
  assert.equal(m.sidebarSelection, "global");
});

test.each([
  { label: "global paints from the inventory cache while checking", cached: true },
  { label: "global paints defaults while checking without a cache", cached: false },
])("$label", async ({ cached }) => {
  host.checking = true;
  route.props = {};
  if (cached) cache.rows = [knownClaude];
  const { manager: m, cx, timers, pending } = manager();
  await Promise.all(pending);

  assert.equal(m.detectionStarted, false);
  assert.equal(timers.length, 0);
  if (!cached) assert.equal(m.loading, true);
  assert.equal(m.providers.p1.name, "Disk Provider One");
  assert.equal(visibleSections(m).globalSelected, true);
  assert.equal(visibleSections(m).loading, false);
  assert.equal(m.render(cx).name, "settingsPageView");
});
