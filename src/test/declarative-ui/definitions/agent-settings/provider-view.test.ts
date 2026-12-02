import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import type { AgentSettingsViewOwner } from "../../../../declarative-ui/definitions/agent-settings/agent-settings-types.js";
import { providersPageView } from "../../../../declarative-ui/definitions/agent-settings/provider-view.js";
import { AGENT_SETTINGS__BACK_TO_TERMINALS_BUTTON_ID } from "../../../../config/definitions/ui-ids/agent-settings-ids.js";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { recordedElement } from "../../../stubs/gpui-recording.js";
import { duplicateRecordedIds } from "../recorded-ids.js";

vi.mock("gpui-kit", () => ({
  div: () => recordedElement("div"),
  svg: (...args: unknown[]) => recordedElement("svg", ...args),
}));
vi.mock("gpui-base", () => ({
  Button: { new: (id: string) => recordedElement("Button").id(id) },
  Input: {},
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
}));
vi.mock("herdr", () => ({
  appHome: () => "/home",
  theme: () => ({
    accent: "accent",
    background: "background",
    border: "border",
    dim: "dim",
    foreground: "foreground",
    muted: "muted",
    surface: "surface",
  }),
}));

afterEach(clearAgentConfigRuntime);

test("provider page keeps its back and card actions independent", () => {
  const runtime = setAgentConfigRuntime({ key: "settings", argv: [] });
  const actions: string[] = [];
  const owner = {
    showTerminals: () => actions.push("back"),
    modelProvidersCard: () =>
      recordedElement("Button")
        .id("agent-settings--provider-card-action")
        .on_click(() => {
          actions.push("provider");
        }),
  } as unknown as AgentSettingsViewOwner;
  const tree = providersPageView(owner) as unknown as { __node: unknown };

  assert.deepEqual(duplicateRecordedIds(tree), []);
  const back = runtime.handlers.find(
    ([, , id]) => id === AGENT_SETTINGS__BACK_TO_TERMINALS_BUTTON_ID,
  );
  const provider = runtime.handlers.find(
    ([, , id]) => id === "agent-settings--provider-card-action",
  );
  assert.ok(back);
  assert.ok(provider);
  back[1]();
  assert.deepEqual(actions, ["back"]);
  provider[1]();
  assert.deepEqual(actions, ["back", "provider"]);
});
