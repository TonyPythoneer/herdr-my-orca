import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";

const host = vi.hoisted(() => ({
  inventory: null as unknown,
  scanned: [] as string[][],
  importedFreebuff: null as unknown,
}));

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  shared: (key: string) => (key === "agent-manager.inventory" ? host.inventory : undefined),
  knownAgents: async () => [],
}));
vi.mock("@/app/apis/system/usage-stats-scan.js", () => ({
  readUsageCache: async () => ({ cache: { version: 1, files: {} }, text: null }),
  importFreebuffUsage: async (stored: unknown) => host.importedFreebuff ?? stored,
  scanUsage: async (agents: string[], stored: unknown) => {
    host.scanned.push(agents);
    return stored;
  },
}));

import {
  importFreebuff,
  refreshUsage,
} from "@/app/components/footer/navigation/usage-stats-refresh";
import { USAGE_STATS__FREEBUFF_KEY } from "@/settings/definitions/usage-stats-storage";

test.each([
  { agent: "claude", installed: true, disabled: false, expected: ["claude", "deepai-code"] },
  { agent: "codex", installed: true, disabled: true, expected: ["deepai-code"] },
  { agent: "pi", installed: false, disabled: false, expected: ["deepai-code"] },
  { agent: "opencode", installed: false, disabled: true, expected: ["deepai-code"] },
  { agent: "deepai-code", installed: true, disabled: true, expected: [] },
])(
  "the usage scan lists $agent logs according to its switch",
  async ({ agent, installed, disabled, expected }) => {
    host.inventory = { disabled: disabled ? [agent] : [], agents: [{ key: agent, installed }] };
    host.scanned = [];
    await refreshUsage(undefined, true);
    assert.deepEqual(host.scanned, [expected]);
  },
);

test("importFreebuff publishes a changed freebuff ledger to shared state", async () => {
  const sharedValues: Record<string, unknown> = {};
  const globals = globalThis as Record<string, unknown>;
  globals.__herdrShared = (key: string) => sharedValues[key];
  globals.__herdrSetShared = (key: string, value: unknown) => {
    sharedValues[key] = value;
  };
  const ledger = { version: 1, agent: "freebuff", exportedAt: 1, importSig: "manual-1", rows: [] };
  host.importedFreebuff = {
    cache: { version: 1, files: {} },
    text: null,
    freebuff: ledger,
    freebuffText: JSON.stringify(ledger),
  };
  try {
    await importFreebuff({} as never);
    assert.deepEqual(sharedValues[USAGE_STATS__FREEBUFF_KEY], ledger);
  } finally {
    host.importedFreebuff = null;
    delete globals.__herdrShared;
    delete globals.__herdrSetShared;
  }
});
