import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import AgentManager from "../../../../src/components/agent-settings/native-agent-settings.js";
import { recordedElement } from "../../stubs/gpui-recording.js";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../support/agent-config-runtime.js";

vi.mock("gpui-kit", () => ({
  View: class {},
  div: () => recordedElement("div"),
}));
vi.mock("gpui-base", () => ({
  Button: { new: () => recordedElement("Button") },
  InputState: { new: () => ({}) },
  Link: { new: () => recordedElement("Link") },
  ScrollHandle: { new: () => ({}) },
  Scrollbar: { vertical: () => recordedElement("Scrollbar") },
  TextareaState: { new: () => ({}) },
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
}));
vi.mock("herdr", () => ({
  appHome: () => "/tmp",
  checking: () => false,
  props: () => ({}),
  run: () => undefined,
  shared: () => null,
  setShared: () => undefined,
  terminals: () => [],
  theme: () => ({}),
  settings: () => ({}),
}));
vi.mock("../../../../src/primitives/settings-toggle-switch.js", () => ({
  SettingsToggleSwitch: () => recordedElement("SettingsToggleSwitch"),
}));
vi.mock("../../../../src/components/agent-launch/agent-config-view.js", () => ({
  createAgentConfigClass: () => class {},
}));
vi.mock("../../../../src/services/agent-launch/agent-launch.js", () => ({ SPECS: {} }));
vi.mock("../../../../src/components/agent-settings/page-view.js", () => ({
  settingsPageView: () => recordedElement("settingsPageView"),
  permissionsCardView: () => recordedElement("permissionsCardView"),
}));
vi.mock("../../../../src/components/agent-settings/provider-view.js", () => ({
  modelProvidersView: () => recordedElement("modelProvidersView"),
  providerCardView: () => recordedElement("providerCardView"),
  providersPageView: () => recordedElement("providersPageView"),
}));
vi.mock("../../../../src/components/agent-settings/views.js", () => ({
  agentSettingsListItem: () => recordedElement("agentSettingsListItem"),
  agentCommandEditorForm: () => recordedElement("agentCommandEditorForm"),
  agentUninstallSection: () => recordedElement("agentUninstallSection"),
}));
vi.mock("../../../../src/components/agent-settings/permission-menu.js", () => ({
  agentPermissionItems: () => [],
  defaultPermissionItems: () => [],
  permissionRow: () => recordedElement("permissionRow"),
}));

afterEach(clearAgentConfigRuntime);

test("an agent catalog scroll wheel only stops propagation", () => {
  const runtime = setAgentConfigRuntime({ key: "settings", argv: [] });
  const manager = Object.assign(Object.create(AgentManager.prototype), {
    expanded: new Set(["codex"]),
    installedScroll: {},
    availableScroll: {},
    disabled: new Set(["claude"]),
    sidebarSelection: "codex",
    row: () => recordedElement("row"),
  }) as AgentManager;
  const before = {
    expanded: [...manager.expanded],
    installedScroll: manager.installedScroll,
    availableScroll: manager.availableScroll,
    disabled: [...manager.disabled],
    sidebarSelection: manager.sidebarSelection,
  };
  manager.catalog(
    Array.from({ length: 6 }, (_, index) => ({ key: `agent-${index}` }) as never),
    new Proxy({}, { get: () => "#c" }) as never,
    "installed",
  );

  const handler = runtime.handlers.find(([name]) => name === "on_scroll_wheel")?.[1];
  assert.ok(handler);
  const calls: string[] = [];
  handler(
    {},
    {
      stop_propagation: () => calls.push("stop"),
      notify: () => calls.push("notify"),
    },
  );

  assert.deepEqual(calls, ["stop"]);
  assert.deepEqual(
    {
      expanded: [...manager.expanded],
      installedScroll: manager.installedScroll,
      availableScroll: manager.availableScroll,
      disabled: [...manager.disabled],
      sidebarSelection: manager.sidebarSelection,
    },
    before,
  );
});
