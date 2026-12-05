import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";

const host = vi.hoisted(() => ({
  records: [] as Record<string, unknown>[],
  hcResult: { code: 1, stdout: "", stderr: "" },
  calls: [] as string[][],
}));
vi.mock("../../stubs/herdr.ts", () => ({
  terminals: () => host.records,
  hc: async (args: string[]) => {
    host.calls.push(args);
    return host.hcResult;
  },
}));

import { paneProcessId } from "../../../apis/system/pane-process-id.js";
import type { PaneInfo } from "../../stubs/herdr.ts";

const pane = { terminal: "term-1", tab: "tab-1" } as PaneInfo;
const runtimeRecord = (pid: number) => ({
  address: "term-1",
  pid,
  labels: { "herdr.space": "space-1", "herdr.tab": "tab-1" },
});

test("paneProcessId returns only a terminal PID with matching Herdr labels", async () => {
  host.calls.length = 0;
  host.records = [runtimeRecord(456)];
  assert.equal(await paneProcessId(pane), 456);
  assert.deepEqual(host.calls, []);
});

test("paneProcessId uses hc get when the runtime record is unavailable", async () => {
  host.records = [];
  host.hcResult = { code: 0, stdout: JSON.stringify(runtimeRecord(789)), stderr: "" };
  assert.equal(await paneProcessId(pane), 789);
  assert.deepEqual(host.calls.at(-1), ["get", "term-1"]);
});

test("paneProcessId rejects absent panes, mismatched labels, and unverified records", async () => {
  host.records = [runtimeRecord(456)];
  assert.equal(await paneProcessId({ ...pane, terminal: null }), null);
  host.records = [
    { ...runtimeRecord(456), labels: { "herdr.space": "space-1", "herdr.tab": "other" } },
  ];
  host.hcResult = { code: 1, stdout: "", stderr: "not found" };
  assert.equal(await paneProcessId(pane), null);
  host.records = [{ address: "term-1", pid: 456 }];
  assert.equal(await paneProcessId(pane), null);
});
