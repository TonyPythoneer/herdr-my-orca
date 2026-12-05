import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { host, plain, resetHost } from "../../support/context-menu-test-host.js";

vi.mock("../../stubs/herdr.ts", async () =>
  (await import("../../support/context-menu-test-host.js")).herdrMock(),
);

import {
  closeOthersTabIds,
  closeTab,
  deleteTabsConfirmation,
} from "../../../services/tabs/tab-context-menu-actions.js";

it("tab action availability excludes the selected and pinned tabs", () => {
  assert.deepEqual(
    closeOthersTabIds(
      [{ id: "selected" }, { id: "open" }, { id: "pinned", settled: true }],
      "selected",
    ),
    ["open"],
  );
  assert.deepEqual(
    deleteTabsConfirmation(
      ["a", "b"],
      [
        { id: "space-a", folder: "/repo", tabs: [{ id: "a" }] },
        { id: "space-b", folder: "/repo/wt", tabs: [{ id: "b" }] },
      ],
    ),
    { tabIds: ["a", "b"], detail: "2 tabs in 2 worktrees" },
  );
});

it("tab close preserves pinned, active-agent, command, and direct-close decisions", () => {
  const effects: unknown[] = [];
  resetHost({ onRun: (...args: unknown[]) => effects.push(args) });
  Object.assign(globalThis, {
    localStorage: { getItem: () => null },
  });

  assert.deepEqual(closeTab({ id: "pinned", settled: true }, [], "Pinned"), {
    kind: "pinned",
    tabId: "pinned",
    tabLabel: "Pinned",
    size: { width: 384, height: 200 },
  });
  assert.deepEqual(
    closeTab(
      { id: "agent", status: "working" },
      [{ pane: "p1", program: { agent: "claude" } }],
      "Agent",
    ),
    { kind: "agent", tabId: "agent", tabLabel: "Agent", size: { width: 384, height: 240 } },
  );
  assert.deepEqual(
    closeTab({ id: "command" }, [{ pane: "p2", program: { name: "vim" } }], "Command"),
    {
      kind: "command",
      tabId: "command",
      tabLabel: "Command",
      size: { width: 384, height: 208 },
    },
  );
  assert.equal(
    closeTab({ id: "shell" }, [{ pane: "p3", program: { shell: true } }], "Shell"),
    undefined,
  );
  assert.deepEqual(plain(effects), [["tab.close", { id: "shell" }]]);

  Object.assign(globalThis, {
    localStorage: { getItem: () => "true" },
  });
  assert.equal(
    closeTab({ id: "agent" }, [{ pane: "p1", program: { agent: "claude" } }], "Agent"),
    undefined,
  );
  assert.deepEqual(plain(effects), [
    ["tab.close", { id: "shell" }],
    ["tab.close", { id: "agent" }],
  ]);
});
