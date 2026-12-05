import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import type {
  AgentSettingRow,
  AgentSettingsViewOwner,
} from "../../../../ui/pages/agent-settings/agent-settings-types.js";
import {
  agentCommandEditorForm,
  agentSettingsListItem,
} from "../../../../ui/pages/agent-settings/views.js";
import {
  AGENT_SETTINGS__AGENT_AVAILABILITY_SWITCH_ID_PREFIX,
  AGENT_SETTINGS__LIST_ITEM_NAME_ID_PREFIX,
} from "../../../../config/definitions/ui-ids/agent-settings-ids.js";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { recordedElement } from "../../../stubs/gpui-recording.js";
import { duplicateRecordedIds } from "../../components/recorded-ids.js";

vi.mock("../../../stubs/gpui-kit.ts", () => ({
  div: () => recordedElement("div"),
  image: (...args: unknown[]) => recordedElement("image", ...args),
  svg: (...args: unknown[]) => recordedElement("svg", ...args),
}));
vi.mock("../../../stubs/gpui-base.ts", () => ({
  Button: { new: (id: string) => recordedElement("Button").id(id) },
  Input: { new: () => recordedElement("Input") },
  Link: { new: (id: string) => recordedElement("Link").id(id) },
  Textarea: { new: () => recordedElement("Textarea") },
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
}));

afterEach(clearAgentConfigRuntime);

test("an agent name edit and availability toggle keep their actions separate", () => {
  const runtime = setAgentConfigRuntime({ key: "settings", argv: [] });
  const actions: string[] = [];
  const row = {
    key: "codex",
    name: "Codex",
    enabled: true,
    installed: false,
    homepage: "",
    icon: "",
  } as AgentSettingRow;
  const owner = {
    toggleExpand: () => actions.push("edit"),
    commandLine: () => recordedElement("div"),
    toggle: () =>
      recordedElement("Button")
        .id(`${AGENT_SETTINGS__AGENT_AVAILABILITY_SWITCH_ID_PREFIX}codex`)
        .on_click(() => actions.push("availability")),
  } as unknown as AgentSettingsViewOwner;
  const tree = agentSettingsListItem(owner, row, {
    accent: "accent",
    background: "background",
    blocked: "blocked",
    border: "border",
    dim: "dim",
    foreground: "foreground",
    hover: "hover",
    muted: "muted",
    raised: "raised",
    ring: "ring",
    selected: "selected",
    surface: "surface",
  }) as unknown as { __node: unknown };

  assert.deepEqual(duplicateRecordedIds(tree), []);
  const edit = runtime.handlers.find(
    ([, , id]) => id === `${AGENT_SETTINGS__LIST_ITEM_NAME_ID_PREFIX}codex`,
  );
  const availability = runtime.handlers.find(
    ([, , id]) => id === `${AGENT_SETTINGS__AGENT_AVAILABILITY_SWITCH_ID_PREFIX}codex`,
  );
  assert.ok(edit);
  assert.ok(availability);
  edit[1]();
  assert.deepEqual(actions, ["edit"]);
  availability[1]();
  assert.deepEqual(actions, ["edit", "availability"]);
});

test("the command editor submits on the platform enter chord, cancels on Escape and ignores other keys", () => {
  const runtime = setAgentConfigRuntime({ key: "settings", argv: [] });
  const calls: string[] = [];
  const row = { key: "codex", name: "Codex", installed: false, run: ["codex"] } as AgentSettingRow;
  const owner = {
    typing: true,
    handle: { focus: () => calls.push("focus") },
    save: () => calls.push("save"),
    cancelEdit: () => calls.push("cancel"),
    button: () => recordedElement("Button"),
    permissions: {},
    uninstallSection: () => recordedElement("div"),
  } as unknown as AgentSettingsViewOwner;
  const editor = {
    command: { value: () => "codex" },
    args: { value: () => "" },
    originalArgs: [],
    conflict: false,
  };
  const theme = new Proxy({}, { get: () => "#c" }) as never;
  agentCommandEditorForm(owner, row as never, editor as never, theme);
  const key = [...runtime.handlers].reverse().find(([name]) => name === "on_key_down");
  assert.ok(key);
  const cx = () => ({ stop_propagation: () => calls.push("stop") });
  key[1]({ key: "enter", keystroke: "cmd-enter" } as never, cx() as never);
  assert.deepEqual(calls, ["stop", "save"]);
  calls.length = 0;
  key[1]({ key: "escape" } as never, cx() as never);
  assert.deepEqual(calls, ["stop", "cancel", "focus"]);
  calls.length = 0;
  key[1]({ key: "x" } as never, cx() as never);
  assert.deepEqual(calls, []);
});
