import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { plain, resetHost } from "../../support/context-menu-test-host.js";

vi.mock("herdr", async () => (await import("../../support/context-menu-test-host.js")).herdrMock());
vi.mock("../../../../src/services/agent-handoff/transcript.ts", () => ({
  buildBoundedSessionTranscript: (text: string) => `clean:${text.trim()}`,
}));

import {
  closeSplitPanes,
  copyContext,
  focusPane,
  readTerminalBuffer,
  runPaneCommand,
  splitPane,
  splitThenSwap,
  swapPane,
  writeTerminalInput,
  zoomPane,
} from "../../../../src/services/terminals/terminal-context-menu-actions.js";

it("terminal actions focus and mutate the requested pane in order", () => {
  const effects: unknown[] = [];
  resetHost({
    panes: [
      { pane: "p1", tab: "t1" },
      { pane: "p2", tab: "t1", focused: true },
      { pane: "p3", tab: "t1" },
    ],
    onRun: (...args: unknown[]) => effects.push(args),
  });

  focusPane("p1");
  splitThenSwap("right", "p1");
  splitPane("t1", "p1", { direction: "down", pane: "p1" });
  swapPane("left", "p1");
  zoomPane({ pane: "p1" }, "p1");
  closeSplitPanes("t1");

  assert.deepEqual(plain(effects), [
    ["pane.focus", { pane: "p1" }],
    ["pane.focus", { pane: "p1" }],
    ["pane.split", { direction: "right", pane: "p1" }],
    ["pane.swap", { direction: "right", pane: "p1" }],
    ["tab.select", { id: "t1" }],
    ["pane.focus", { pane: "p1" }],
    ["pane.split", { direction: "down", pane: "p1" }],
    ["pane.focus", { pane: "p1" }],
    ["pane.swap", { direction: "left", pane: "p1" }],
    ["pane.focus", { pane: "p1" }],
    ["pane.zoom", { pane: "p1" }],
    ["pane.close", { pane: "p1" }],
    ["pane.close", { pane: "p3" }],
  ]);
});

it("terminal reads keep bounded lines and return only usable output", async () => {
  const effects: unknown[] = [];
  resetHost({
    onHc: async (args) => {
      effects.push(args);
      return { code: 0, stdout: " output\n" };
    },
  });

  assert.equal(await copyContext("term"), "clean:output");
  assert.equal(await readTerminalBuffer("term"), " output\n");
  assert.deepEqual(plain(effects), [
    ["read", "--lines", "1000", "term"],
    ["read", "--lines", "10000", "term"],
  ]);

  resetHost({ onHc: async () => ({ code: 1, stdout: "ignored" }) });
  assert.equal(await readTerminalBuffer("term"), null);
  resetHost({
    onHc: async () => {
      throw new Error("unavailable");
    },
  });
  assert.equal(await copyContext("term"), null);
});

it("terminal input and copy commands preserve the existing host arguments", () => {
  const effects: unknown[] = [];
  resetHost({
    onHc: async (args) => {
      effects.push(["hc", args]);
      return {};
    },
    onRun: (...args: unknown[]) => effects.push(args),
  });

  writeTerminalInput("term", "clear");
  writeTerminalInput("term", "reset");
  runPaneCommand("terminal.copy", {}, undefined, "term");
  splitPane(undefined, "p1", { direction: "right", pane: "p1" });
  assert.deepEqual(plain(effects), [
    ["hc", ["keys", "term", "ctrl+l"]],
    ["hc", ["send", "term", "reset"]],
    ["pane.focus", { terminal: "term" }],
    ["terminal.copy", {}],
    ["pane.focus", { pane: "p1" }],
    ["pane.split", { direction: "right", pane: "p1" }],
  ]);
});
