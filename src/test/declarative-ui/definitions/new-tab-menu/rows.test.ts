import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  agentWindow,
  emptyAgentState,
  freebuffRun,
  freebuffVisible,
  installedEnabledAgents,
  type AgentRow,
} from "../../../../declarative-ui/definitions/new-tab-menu/rows.ts";
import { FREEBUFF__RUN } from "../../../../config/definitions/freebuff.ts";

const AGENTS: AgentRow[] = [
  { key: "claude", name: "Claude", installed: true, run: ["claude"] },
  { key: "codex", name: "Codex", installed: true, run: ["codex"] },
  { key: "qoder", name: "Qoder", installed: false, run: ["qodercli"] },
  { key: "custom", installed: true, run: ["custom"] },
  { key: "freebuff", name: "freebuff", installed: true, run: ["freebuff"] },
];

test("agent bar shows 5 full icons and half of the next", () => {
  assert.deepEqual(agentWindow(5, 0), { start: 0, count: 5, left: false, right: false });
  assert.deepEqual(agentWindow(6, 0), { start: 0, count: 6, left: false, right: true });
  assert.deepEqual(agentWindow(6, 1), { start: 1, count: 5, left: true, right: false });
  assert.deepEqual(agentWindow(7, 1), { start: 1, count: 6, left: true, right: true });
  assert.deepEqual(agentWindow(7, 9), { start: 2, count: 5, left: true, right: false });
});

test("only installed and enabled official agents become rows", () => {
  assert.deepEqual(
    installedEnabledAgents(AGENTS, new Set()).map((a) => a.key),
    ["claude", "codex"],
  );
  assert.deepEqual(
    installedEnabledAgents(AGENTS, new Set(["codex"])).map((a) => a.key),
    ["claude"],
  );
  assert.deepEqual(
    installedEnabledAgents([...AGENTS, AGENTS[0]], new Set()).map((a) => a.key),
    ["claude", "codex"],
  );
});

test("FreeBuff is conditional and uses the existing launch integration", () => {
  assert.equal(freebuffVisible(true), true);
  assert.equal(freebuffVisible(false), false);
  assert.deepEqual(freebuffRun([]), FREEBUFF__RUN);
  assert.deepEqual(freebuffRun([{ key: "freebuff", installed: true, run: ["/custom/freebuff"] }]), [
    "/custom/freebuff",
  ]);
});

test("the empty state is one Agent Settings action only when no official agent or FreeBuff is available", () => {
  assert.equal(emptyAgentState(0, false), true);
  assert.equal(emptyAgentState(0, true), false);
  assert.equal(emptyAgentState(2, false), false);
});
