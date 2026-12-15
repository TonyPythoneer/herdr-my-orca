import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";

const host = vi.hoisted(() => ({
  inventory: null as unknown,
  scanned: [] as string[][],
}));

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  shared: (key: string) => (key === "agent-manager.inventory" ? host.inventory : undefined),
  knownAgents: async () => [],
}));
vi.mock("@/app/apis/system/usage-stats-scan.js", () => ({
  readUsageCache: async () => ({ cache: { version: 1, files: {} }, text: null }),
  importFreebuffUsage: async (stored: unknown) => stored,
  scanUsage: async (agents: string[], stored: unknown) => {
    host.scanned.push(agents);
    return stored;
  },
}));

import { refreshUsage } from "@/app/components/footer/navigation/usage-stats-refresh";

test.each([
  { agent: "claude", installed: true, disabled: false, expected: ["claude"] },
  { agent: "codex", installed: true, disabled: true, expected: [] },
  { agent: "pi", installed: false, disabled: false, expected: [] },
  { agent: "opencode", installed: false, disabled: true, expected: [] },
])(
  "the usage scan lists $agent logs only when it is enabled and installed",
  async ({ agent, installed, disabled, expected }) => {
    host.inventory = { disabled: disabled ? [agent] : [], agents: [{ key: agent, installed }] };
    host.scanned = [];
    await refreshUsage(undefined, true);
    assert.deepEqual(host.scanned, [expected]);
  },
);
