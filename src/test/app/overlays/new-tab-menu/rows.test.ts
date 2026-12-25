import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  deepaiCodeRun,
  freebuffRun,
  freebuffVisible,
  installedEnabledAgents,
  type AgentRow,
} from "@/app/overlays/new-tab-menu/rows";
import { FREEBUFF__RUN } from "@/settings/definitions/freebuff";

const AGENTS: AgentRow[] = [
  { key: "claude", name: "Claude", installed: true, run: ["claude"] },
  { key: "codex", name: "Codex", installed: true, run: ["codex"] },
  { key: "qoder", name: "Qoder", installed: false, run: ["qodercli"] },
  { key: "custom", installed: true, run: ["custom"] },
  { key: "freebuff", name: "freebuff", installed: true, run: ["freebuff"] },
];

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

test("deepaiCodeRun prefers the configured run and falls back to chat", () => {
  assert.deepEqual(deepaiCodeRun([{ key: "deepai-code", run: ["/x/deepai-code", "chat"] }]), [
    "/x/deepai-code",
    "chat",
  ]);
  assert.deepEqual(deepaiCodeRun([]), ["zsh", "-lic", "exec deepai-code chat"]);
});
