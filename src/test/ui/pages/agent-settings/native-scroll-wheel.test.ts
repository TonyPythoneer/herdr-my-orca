import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import AgentManager from "@/ui/pages/agent-settings/native-agent-settings";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";

vi.mock("@/test/stubs/gpui-kit.ts", () => ({
  View: class {},
  div: () => recordedElement("div"),
}));
vi.mock("@/test/stubs/gpui-base.ts", () => ({
  Button: { new: () => recordedElement("Button") },
  InputState: { new: () => ({}) },
  Link: { new: () => recordedElement("Link") },
  ScrollHandle: { new: () => ({}) },
  Scrollbar: { vertical: () => recordedElement("Scrollbar") },
  TextareaState: { new: () => ({}) },
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
}));
vi.mock("@/test/stubs/herdr.ts", () => ({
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
vi.mock("@/ui/components/switch/settings-toggle-switch.tsx", () => ({
  SettingsToggleSwitch: () => recordedElement("SettingsToggleSwitch"),
}));
vi.mock("@/ui/overlays/agent-launch-options/agent-config-view.js", () => ({
  createAgentConfigClass: () => class {},
}));
vi.mock("@/services/agent/agent-launch.js", () => ({ SPECS: {} }));
vi.mock("@/ui/pages/agent-settings/page-view.tsx", () => ({
  settingsPageView: () => recordedElement("settingsPageView"),
  permissionsCardView: () => recordedElement("permissionsCardView"),
}));
vi.mock("@/ui/pages/agent-settings/provider-view.tsx", () => ({
  modelProvidersView: () => recordedElement("modelProvidersView"),
  providerCardView: () => recordedElement("providerCardView"),
  providersPageView: () => recordedElement("providersPageView"),
}));
vi.mock("@/ui/pages/agent-settings/views.tsx", () => ({
  agentSettingsListItem: () => recordedElement("agentSettingsListItem"),
  agentCommandEditorForm: () => recordedElement("agentCommandEditorForm"),
  agentUninstallSection: () => recordedElement("agentUninstallSection"),
}));
vi.mock("@/ui/pages/agent-settings/permission-menu.tsx", () => ({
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
