import { afterEach, beforeEach, it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "@/test/stubs/gpui-kit";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { handler } from "@/test/support/agent-config-test-host";
import { calls, children, clickRecorded, recordedElement } from "@/test/stubs/gpui-recording";

type State = { props: unknown; calls: unknown[] };

const state = vi.hoisted((): State => ({
  props: undefined,
  calls: [],
}));

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return { View: class {}, div: () => recordedElement("div") };
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    v_flex: () => recordedElement("v_flex"),
    h_flex: () => recordedElement("h_flex"),
    Button: { new: (id: string) => recordedElement("Button").id(id) },
  };
});
vi.mock("@/test/stubs/herdr.ts", () => ({
  props: () => state.props,
  theme: () => ({}),
  closeOverlay: (id?: string) => {
    state.calls.push(["close", id]);
  },
  run: (...args: unknown[]) => {
    state.calls.push(["run", ...args]);
  },
  setShared: (...args: unknown[]) => {
    state.calls.push(["publish", ...args]);
  },
}));

import Confirm from "@/app/overlays/dialogs/Confirm.herdr";
import { sharedStateFor } from "@/app/stores/shared-state";

beforeEach(() => {
  sharedStateFor("target");
  setAgentConfigRuntime({ key: "confirm", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

it("dialog focuses, confirms in order, cancels, and consumes only Enter and Escape", () => {
  state.calls = [];
  state.props = {
    overlay: "dialog",
    command: { name: "delete" },
    confirmShared: { stateKey: "target", value: "a" },
  };
  const view = new Confirm();
  view.init({}, {
    focus_handle: () => ({
      focus: () => {
        state.calls.push("focus");
      },
    }),
  } as Context);
  assert.deepEqual(state.calls.splice(0), ["focus"]);
  const root = view.render({} as Context);
  const keyDown = handler(undefined, "on_key_down");
  assert.ok(keyDown);
  const press = (key: string): void => {
    keyDown({ key }, { stop_propagation: () => state.calls.push("stop") });
  };
  const reopen = (): void => {
    view.init({}, {
      focus_handle: () => ({
        focus: () => {
          state.calls.push("focus");
        },
      }),
    } as Context);
    assert.deepEqual(state.calls.splice(0), ["focus"]);
  };
  press("a");
  assert.deepEqual(state.calls, []);
  press("escape");
  assert.deepEqual(state.calls.splice(0), [["close", "dialog"], "stop"]);
  press("enter");
  assert.deepEqual(state.calls.splice(0), ["stop"]);
  reopen();
  view.render({} as Context);
  const confirmed = [
    ["publish", "target", "a"],
    ["close", "dialog"],
    ["run", "delete", {}],
  ];
  press("enter");
  assert.deepEqual(state.calls.splice(0), [...confirmed, "stop"]);
  press("enter");
  assert.deepEqual(state.calls.splice(0), ["stop"]);
  reopen();
  view.render({} as Context);
  assert.deepEqual(calls(root, "bg"), []);
  const actions = children(root).at(-1);
  assert.ok(actions);
  const buttons = children(actions);
  const [cancelButton, confirmButton] = buttons;
  assert.deepEqual(calls(cancelButton, "accessibility_label"), [["Cancel"]]);
  assert.deepEqual(calls(confirmButton, "accessibility_label"), [["Confirm"]]);
  clickRecorded(cancelButton);
  assert.deepEqual(state.calls.splice(0), [["close", "dialog"]]);
  clickRecorded(confirmButton);
  assert.deepEqual(state.calls, []);
  reopen();
  view.render({} as Context);
  clickRecorded(confirmButton);
  assert.deepEqual(state.calls.splice(0), confirmed);
  clickRecorded(confirmButton);
  assert.deepEqual(state.calls, []);
});
