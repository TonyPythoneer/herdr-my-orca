import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import type { AgentSettingsViewOwner } from "../../../../ui/pages/agent-settings/agent-settings-types.js";
import { settingsPageView } from "../../../../ui/pages/agent-settings/page-view.js";
import { AGENT_SETTINGS__PAGE_ROOT_ID } from "../../../../config/definitions/ui-ids/agent-settings-ids.js";
import { AGENT_SETTINGS__KEYBOARD_FOCUS_TARGET_ID } from "../../../../config/definitions/ui-ids/agent-settings-page-ids.js";
import { recordedElement } from "../../../stubs/gpui-recording.js";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";

vi.mock("../../../stubs/gpui-kit.ts", () => ({
  div: () => recordedElement("div"),
  image: () => recordedElement("image"),
  svg: () => recordedElement("svg"),
}));
vi.mock("../../../stubs/gpui-base.ts", () => ({
  Button: { new: () => recordedElement("Button") },
  Input: { new: () => recordedElement("Input") },
  Link: { new: () => recordedElement("Link") },
  Textarea: { new: () => recordedElement("Textarea") },
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
}));
vi.mock("../../../stubs/herdr.ts", () => ({
  layout: () => ({}),
  settings: () => ({ zoom: 1 }),
  shared: () => null,
}));
vi.mock("../../../../ui/components/switch/settings-toggle-switch.js", () => ({
  SettingsToggleSwitch: () => recordedElement("SettingsToggleSwitch"),
}));

afterEach(clearAgentConfigRuntime);

test("settings page stops only handled permission and focus-target keys", () => {
  const runtime = setAgentConfigRuntime({ key: "settings", argv: [] });
  const onPermissionKey = vi.fn((_key: string, _cx: unknown) => false);
  const handleKeyDown = vi.fn((_event: { key?: string }, _cx: unknown) => false);
  const owner = {
    allRows: () => ({ all: [] }),
    unofficialRows: () => [],
    permissionOpen: "codex",
    onPermissionKey,
    handleKeyDown,
    width: 800,
    refreshing: false,
    sidebarSelection: "codex",
    loading: false,
    agents: [],
    lastChecked: null,
    externalConflict: false,
    anyDirty: () => false,
    handle: {},
  } as unknown as AgentSettingsViewOwner;
  settingsPageView(owner, new Proxy({}, { get: () => "#c" }) as never, {} as never);

  const root = runtime.handlers.find(
    ([name, , id]) => name === "on_key_down" && id === AGENT_SETTINGS__PAGE_ROOT_ID,
  )?.[1];
  const focusTarget = runtime.handlers.find(
    ([name, , id]) => name === "on_key_down" && id === AGENT_SETTINGS__KEYBOARD_FOCUS_TARGET_ID,
  )?.[1];
  assert.ok(root);
  assert.ok(focusTarget);

  const calls: string[] = [];
  const cx = { stop_propagation: () => calls.push("stop") };
  const event = { key: "escape" };
  root(event, cx);
  focusTarget(event, cx);
  assert.deepEqual(calls, []);

  owner.permissionOpen = null;
  root(event, cx);
  assert.deepEqual(calls, []);
  assert.equal(onPermissionKey.mock.calls.length, 1);
  owner.permissionOpen = "codex";

  onPermissionKey.mockReturnValue(true);
  handleKeyDown.mockReturnValue(true);
  root(event, cx);
  focusTarget(event, cx);
  assert.deepEqual(calls, ["stop", "stop"]);
  assert.deepEqual(onPermissionKey.mock.calls, [
    ["escape", cx],
    ["escape", cx],
  ]);
  assert.deepEqual(handleKeyDown.mock.calls, [
    [event, cx],
    [event, cx],
  ]);
});
