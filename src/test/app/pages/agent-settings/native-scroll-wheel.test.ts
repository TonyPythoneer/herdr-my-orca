import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import AgentManager from "@/app/pages/agent-settings/AgentSettings.herdr";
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
vi.mock("@/app/components/OSwitch.herdr", () => ({
  default: () => recordedElement("OSwitch"),
}));
vi.mock("@/app/overlays/agent-launch-options/agent-config-view.js", () => ({
  createAgentConfigClass: () => class {},
}));
vi.mock("@/app/services/agent/agent-launch.js", () => ({ SPECS: {} }));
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
vi.mock("@/app/pages/agent-settings/permission-menu.ts", () => ({
  agentPermissionItems: () => [],
  defaultPermissionItems: () => [],
}));
vi.mock("@/app/pages/agent-settings/PermissionRow.herdr", () => ({
  default: () => recordedElement("permissionRow"),
}));

afterEach(clearAgentConfigRuntime);

test("an agent catalog scroll wheel only stops propagation", () => {
  const runtime = setAgentConfigRuntime({ key: "settings", argv: [] });
  const manager = Object.assign(new AgentManager(), {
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
