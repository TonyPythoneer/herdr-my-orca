import { afterEach, beforeEach, test } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context, Element } from "gpui-kit";
import {
  agentConfigRuntime,
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../support/agent-config-runtime.js";
import {
  booleanOptionToggle,
  fastModeButton,
  type OptionToggleTheme,
} from "../../../src/components/agent-launch/option-toggles.js";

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
});
afterEach(() => {
  clearAgentConfigRuntime();
});

const clicks = () => agentConfigRuntime()!.handlers.filter(([name]) => name === "on_click");
const press = (cx: Context) => clicks()[0][1]({}, cx);

test("an enabled fast button reflects its state and toggles through the callback", () => {
  let toggled = 0;
  const button = nodeOf(
    fastModeButton({ on: true, enabled: true, t: T, onToggle: () => (toggled += 1) }),
  );
  assert.deepEqual(callsNamed(button, "accessibility_label"), [["Fast: on"]]);
  assert.deepEqual(callsNamed(button, "border_color"), [["#a"]]);
  assert.deepEqual(callsNamed(button, "bg"), [["#a"]]);
  assert.equal(clicks().length, 1);
  press({} as Context);
  assert.equal(toggled, 1);
});

test("a disabled fast button dims itself and registers no click", () => {
  const button = nodeOf(
    fastModeButton({ on: false, enabled: false, t: T, onToggle: () => assert.fail("toggled") }),
  );
  assert.deepEqual(callsNamed(button, "border_color"), [["#b"]]);
  assert.equal(clicks().length, 0);
  assert.deepEqual(callsNamed(button, "opacity"), [[0.5]]);
});

test("a boolean option shows its label and ON or OFF and toggles when enabled", () => {
  let toggled = 0;
  const on = nodeOf(
    booleanOptionToggle("Think", { on: true, enabled: true, t: T, onToggle: () => (toggled += 1) }),
  );
  assert.ok(JSON.stringify(on).includes('"ON"'));
  assert.ok(JSON.stringify(on).includes('"Think"'));
  press({} as Context);
  assert.equal(toggled, 1);
  clearAgentConfigRuntime();
  setAgentConfigRuntime({ key: "toggles", argv: [] });
  const off = nodeOf(
    booleanOptionToggle("Think", { on: false, enabled: false, t: T, onToggle: () => {} }),
  );
  assert.ok(JSON.stringify(off).includes('"OFF"'));
  assert.equal(clicks().length, 0);
});
