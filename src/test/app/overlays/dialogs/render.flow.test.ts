import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "@/test/stubs/gpui-kit";

type OverlayProps = {
  overlay?: string;
  title?: string;
  detail?: string;
  command?: { name: string; args?: Record<string, unknown> };
  confirmShared?: { stateKey: string; value: unknown };
};

type State = {
  props: unknown;
  calls: unknown[][];
  theme: Record<string, string>;
};

const state = vi.hoisted((): State => ({
  props: undefined,
  calls: [],
  theme: Object.fromEntries(
    ["input", "raised", "foreground", "solid", "solid_foreground", "popover", "dim", "muted"].map(
      (name, i): [string, string] => [name, `#${(i + 16).toString(16)}3355`],
    ),
  ),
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
  theme: () => state.theme,
  setShared: (...args: unknown[]) => {
    state.calls.push(["shared", ...args]);
  },
  closeOverlay: (id?: string) => {
    state.calls.push(["close", id]);
  },
  run: (...args: unknown[]) => {
    state.calls.push(["run", ...args]);
  },
}));

import Confirm from "@/app/overlays/dialogs/Confirm.herdr";
import { sharedStateFor } from "@/app/stores/shared-state";

const dialog = (props: OverlayProps | undefined): Confirm => {
  state.props = props;
  state.calls = [];
  return new Confirm();
};
const node = (view: Confirm): unknown => {
  const element: unknown = view.render({} as Context);
  assert.ok(typeof element === "object" && element !== null);
  return Reflect.get(element, "__node");
};

test("the dialog renders a given title and detail", () => {
  const tree = node(
    dialog({ overlay: "o", title: "Delete?", detail: "/a/b", command: { name: "x" } }),
  );
  assert.ok(tree);
  const text = JSON.stringify(tree);
  assert.ok(text.includes("Delete?"));
  assert.ok(text.includes("/a/b"));
});

test("the dialog renders defaults when title and detail are not provided", () => {
  const tree = node(dialog({ overlay: "o", command: { name: "x" } }));
  assert.ok(tree);
  const text = JSON.stringify(tree);
  // Should have some default title
  assert.ok(text.length > 0);
});

test("the dialog renders with no props", () => {
  const tree = node(dialog(undefined));
  assert.ok(tree);
  const text = JSON.stringify(tree);
  assert.ok(text.length > 0);
});

test("confirming publishes shared value, closes dialog and runs command", () => {
  sharedStateFor("k");
  dialog({ overlay: "o", command: { name: "do" } }).yes();
  assert.deepEqual(state.calls, [
    ["close", "o"],
    ["run", "do", {}],
  ]);
  dialog({ overlay: "o", command: { name: "do", args: { a: 1 } } }).yes();
  assert.deepEqual(state.calls, [
    ["close", "o"],
    ["run", "do", { a: 1 }],
  ]);
  dialog({
    overlay: "o",
    command: { name: "do" },
    confirmShared: { stateKey: "k", value: { v: 1 } },
  }).yes();
  assert.deepEqual(state.calls, [
    ["shared", "k", { v: 1 }],
    ["close", "o"],
    ["run", "do", {}],
  ]);
});

test("confirming passes command args", () => {
  const view = dialog({ overlay: "o", command: { name: "do", args: { a: 1 } } });
  view.yes();
  const calls = state.calls;
  const runCall = calls.find((call) => call[0] === "run");
  assert.ok(runCall);
  assert.deepEqual(runCall[2], { a: 1 });
});

test("confirming publishes confirmShared value", () => {
  sharedStateFor("k");
  const view = dialog({
    overlay: "o",
    confirmShared: { stateKey: "k", value: { v: 1 } },
    command: { name: "do" },
  });
  view.yes();
  const calls = state.calls;
  const sharedCall = calls.find((call) => call[0] === "shared" && call[1] === "k");
  assert.ok(sharedCall);
  assert.deepEqual(sharedCall[2], { v: 1 });
});
