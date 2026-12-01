import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import type { Context, Element } from "gpui-kit";
import Files from "../../../../src/components/file-explorer/native-file-explorer.js";
import {
  agentConfigRuntime,
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../support/agent-config-runtime.js";
import { recordedElement } from "../../stubs/gpui-recording.js";
import { duplicateRecordedIds } from "../recorded-ids.js";

type RecordedNode = { n: string; a: unknown[]; c: [string, unknown[]][] };
type ToolbarButton = Parameters<Files["toolbarButton"]>[0];

vi.mock("gpui-kit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("gpui-kit")>()),
  div: () => recordedElement("div"),
}));
vi.mock("gpui-base", async (importOriginal) => ({
  ...(await importOriginal<typeof import("gpui-base")>()),
  Button: { new: () => recordedElement("Button") },
  Input: { new: () => recordedElement("Input") },
  h_flex: () => recordedElement("h_flex"),
  v_flex: () => recordedElement("v_flex"),
}));

afterEach(() => clearAgentConfigRuntime());

function record(element: Element): RecordedNode {
  return Reflect.get(element, "__node") as RecordedNode;
}

function button(
  view: Files,
  id: string,
  action: (event: unknown, cx: Context) => void,
): RecordedNode {
  const options: ToolbarButton = {
    id,
    label: id,
    icon: recordedElement("icon") as ToolbarButton["icon"],
    action,
    enabled: true,
    theme: { muted: "#1", hover: "#2", foreground: "#3" },
  };
  return record(view.toolbarButton(options) as Element);
}

test("toolbar controls keep unique IDs and run only their own actions", () => {
  const runtime = setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const actions: string[] = [];
  const view = new Files();
  const refresh = button(view, "files--refresh-button", () => actions.push("refresh"));
  const collapse = button(view, "files--collapse-all-button", () => actions.push("collapse"));
  const tree = {
    c: [
      ["child", [refresh]],
      ["child", [collapse]],
    ],
  };

  assert.deepEqual(duplicateRecordedIds(tree), []);
  const activate = (id: string) => {
    const handler = runtime.handlers.find(
      ([name, , owner]) => name === "on_click" && owner === id,
    )?.[1];
    assert.ok(handler, `click handler for ${id}`);
    handler({}, {} as Context);
  };
  activate("files--refresh-button");
  assert.deepEqual(actions, ["refresh"]);
  activate("files--collapse-all-button");
  assert.deepEqual(actions, ["refresh", "collapse"]);
});

test("a context menu row tracks the pointer and opens its submenu, while a plain row closes it", () => {
  const runtime = setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const calls: string[] = [];
  const view = new Files();
  Object.assign(view, {
    openIn: () => calls.push("open"),
    closeOpenIn: () => calls.push("close"),
  });
  const theme = new Proxy({}, { get: () => "#c" }) as never;
  const item = (identity: string, track?: (event: never) => void) =>
    view.menuItem(theme, {
      identity,
      label: identity,
      icon: "folder",
      name: identity,
      track,
    } as never);
  item("tracked", () => calls.push("track"));
  item("plain");
  const move = (index: number) => {
    const moves = runtime.handlers.filter(([name]) => name === "on_mouse_move");
    moves[index][1]({} as never, {} as never);
  };
  move(0);
  assert.deepEqual(calls, ["track", "open"]);
  calls.length = 0;
  move(1);
  assert.deepEqual(calls, ["close"]);
});

test("the file prompt closes on Escape and stops the key event", () => {
  const runtime = setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const view = new Files();
  Object.assign(view, {
    inputHandle: {},
    prompt: {
      cwd: "/workspace",
      on: null,
      space: "space",
      mode: "rename",
      title: "Rename",
      full: "/workspace/file.txt",
      value: "file.txt",
    },
  });
  view.promptView(new Proxy({}, { get: () => "#c" }) as never);

  const handler = runtime.handlers.find(([name]) => name === "on_key_down")?.[1];
  assert.ok(handler);
  const calls: string[] = [];
  handler({ key: "escape" }, {
    notify: () => calls.push("notify"),
    stop_propagation: () => calls.push("stop"),
  } as never);

  assert.equal(view.prompt, null);
  assert.deepEqual(calls, ["notify", "stop"]);
});

test("the file prompt applies the input value on Enter and stops the key event", () => {
  const runtime = setAgentConfigRuntime({ key: "file-explorer", argv: [] });
  const calls: unknown[][] = [];
  const view = new Files();
  Object.assign(view, {
    input: { value: () => "renamed.txt" },
    apply: (...args: unknown[]) => calls.push(args),
  });
  view.promptInput(new Proxy({}, { get: () => "#c" }) as never);

  const handler = runtime.handlers.find(([name]) => name === "on_key_down")?.[1];
  assert.ok(handler);
  const cx = { stop_propagation: () => calls.push(["stop"]) };
  handler({ key: "enter" }, cx as never);

  assert.deepEqual(calls, [["renamed.txt", cx], ["stop"]]);
});
