import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context, Element } from "@/test/stubs/gpui-kit";
import {
  agentConfigRuntime,
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import BooleanOptionToggle from "@/app/overlays/agent-launch-options/BooleanOptionToggle.herdr";
import FastModeButton from "@/app/overlays/agent-launch-options/FastModeButton.herdr";
import type { OptionToggleTheme } from "@/app/overlays/agent-launch-options/option-toggle-types";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };
const nodeOf = (value: Element): Rec => (value as unknown as { __node: Rec }).__node;
const callsNamed = (node: Rec, name: string): unknown[][] =>
  node.c.filter(([call]) => call === name).map(([, args]) => args);

const T = {
  accent: "#a",
  accent_foreground: "#af",
  border: "#b",
  foreground: "#f",
  input: "#i",
  raised: "#r",
  dim: "#d",
} as unknown as OptionToggleTheme;

beforeEach(() => {
  setAgentConfigRuntime({ key: "toggles", argv: [] });
  vi.stubGlobal("__herdrTheme", () => T);
});
afterEach(() => {
  clearAgentConfigRuntime();
  vi.unstubAllGlobals();
});

const clicks = () => agentConfigRuntime()!.handlers.filter(([name]) => name === "on_click");
const press = (cx: Context) => clicks()[0][1]({}, cx);

test("an enabled fast button reflects its state and toggles through the callback", () => {
  let toggled = 0;
  const button = nodeOf(
    FastModeButton({
      input: { id: "fast", on: true, enabled: true, onToggle: () => (toggled += 1) },
    }),
  );
  assert.deepEqual(callsNamed(button, "accessibility_label"), [["Fast: on"]]);
  assert.deepEqual(callsNamed(button, "border_color"), [["#a"]]);
  assert.deepEqual(callsNamed(button, "bg"), [["#a"]]);
  assert.deepEqual(callsNamed(button, "w"), callsNamed(button, "h"));
  assert.equal(clicks().length, 1);
  press({} as Context);
  assert.equal(toggled, 1);
});

test("a disabled fast button dims itself and registers no click", () => {
  const button = nodeOf(
    FastModeButton({
      input: {
        id: "fast",
        on: false,
        enabled: false,

        onToggle: () => assert.fail("toggled"),
      },
    }),
  );
  assert.deepEqual(callsNamed(button, "border_color"), [["#f59"]]);
  assert.deepEqual(callsNamed(button, "bg"), [["#00000000"]]);
  assert.deepEqual(callsNamed(button, "accessibility_label"), [["Fast: no support"]]);
  assert.equal(clicks().length, 0);
  assert.deepEqual(callsNamed(button, "opacity"), [[0.5]]);
});

test("a boolean option shows its label and ON or OFF and toggles when enabled", () => {
  let toggled = 0;
  const on = nodeOf(
    BooleanOptionToggle({
      label: "Think",
      input: {
        id: "think",
        on: true,
        enabled: true,

        onToggle: () => (toggled += 1),
      },
    }),
  );
  assert.ok(JSON.stringify(on).includes('"ON"'));
  assert.ok(JSON.stringify(on).includes('"Think"'));
  press({} as Context);
  assert.equal(toggled, 1);
  clearAgentConfigRuntime();
  setAgentConfigRuntime({ key: "toggles", argv: [] });
  vi.stubGlobal("__herdrTheme", () => T);
  const off = nodeOf(
    BooleanOptionToggle({
      label: "Think",
      input: {
        id: "think",
        on: false,
        enabled: false,

        onToggle: () => {},
      },
    }),
  );
  assert.ok(JSON.stringify(off).includes('"OFF"'));
  assert.equal(clicks().length, 0);
});

test("Fast and boolean option controls keep distinct IDs and call only their own toggle", () => {
  const actions: string[] = [];
  const fast = nodeOf(
    FastModeButton({
      input: {
        id: "agent-launch-options--fast-mode-toggle",
        on: false,
        enabled: true,

        onToggle: () => actions.push("fast"),
      },
    }),
  );
  const option = nodeOf(
    BooleanOptionToggle({
      label: "Think",
      input: {
        id: "agent-launch-options--option-boolean-toggle-think",
        on: false,
        enabled: true,

        onToggle: () => actions.push("think"),
      },
    }),
  );
  const findId = (node: Rec, id: string): boolean =>
    callsNamed(node, "id").some(([value]) => value === id) ||
    node.c.some(([, args]) =>
      args.some((value) => {
        if (!value || typeof value !== "object" || !("n" in value) || !("c" in value)) return false;
        return findId(value as Rec, id);
      }),
    );
  const click = (id: string) => {
    const handler = agentConfigRuntime()?.handlers.find(
      ([name, , owner]) => name === "on_click" && owner === id,
    )?.[1];
    assert.ok(handler, `click handler for ${id}`);
    handler({}, {} as Context);
  };

  assert.ok(findId(fast, "agent-launch-options--fast-mode-toggle"));
  assert.ok(findId(option, "agent-launch-options--option-boolean-toggle-think"));
  assert.deepEqual(
    duplicateRecordedIds({
      c: [
        ["child", [fast]],
        ["child", [option]],
      ],
    }),
    [],
  );
  click("agent-launch-options--fast-mode-toggle");
  assert.deepEqual(actions, ["fast"]);
  click("agent-launch-options--option-boolean-toggle-think");
  assert.deepEqual(actions, ["fast", "think"]);
});
