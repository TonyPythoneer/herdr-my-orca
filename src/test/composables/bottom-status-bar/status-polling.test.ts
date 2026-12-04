import { BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY } from "../../../../src/config/definitions/bottom-status-bar-state.js";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  StatusUsageCoordinator,
  startStatusPolling,
} from "../../../../src/composables/bottom-status-bar/status-polling.js";
import { CLI_UPDATE_AGENTS } from "../../../../src/services/cli-updates/status-cli-updates.js";
import {
  fakeCx,
  resetHost,
  world,
} from "../../declarative-ui/definitions/bottom-status-bar/host.js";
import type { Cx } from "../../../../src/services/worktrees/follow-terminal.js";

vi.mock("herdr", async () =>
  (await import("../../declarative-ui/definitions/bottom-status-bar/host.js")).herdr(),
);

const { cliUpdateCheck } = vi.hoisted(() => ({ cliUpdateCheck: vi.fn() }));
vi.mock("../../../../src/services/cli-updates/status-cli-updates.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/services/cli-updates/status-cli-updates.js")
  >()),
  checkCliUpdate: cliUpdateCheck,
}));

test("polling subscribes to commands before its first read and consumes shared refresh requests", async () => {
  resetHost({ windowActive: false });
  const jobs: Array<(cx: Cx) => unknown> = [];
  const timers: Array<[number, (cx: Cx) => void]> = [];
  const calls: string[] = [];
  const cx = fakeCx({
    spawn: (job) => jobs.push(job),
    timer: { every: (ms, callback) => (timers.push([ms, callback]), undefined) },
  });
  const stop = startStatusPolling(cx, {
    refreshUsage: (_cx, force) => calls.push(force ? "refresh:force" : "refresh"),
    startFollow: () => calls.push("follow"),
    checkCliUpdates: () => calls.push("updates"),
    syncCodexReset: () => calls.push("reset"),
    consumeRefreshRequest: () => calls.push("refresh-request"),
  });
  assert.ok(jobs[0]?.toString().includes("nextCommand"));
  assert.deepEqual(calls.slice(0, 3), ["follow", "refresh", "updates"]);
  world.shared[BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY] = 1;
  let pending = true;
  world.nextCommand = async () => {
    if (pending) {
      pending = false;
      return "sync-codex-reset";
    }
    throw new Error("command stream closed");
  };
  await assert.rejects(Promise.resolve(jobs[0](cx)), /command stream closed/);
  assert.ok(calls.includes("reset"));
  world.windowActive = true;
  timers.find(([ms]) => ms === 500)?.[1](cx);
  assert.ok(calls.includes("refresh:force"));
  assert.ok(calls.includes("refresh-request"));
  stop();
});

test("the coordinator checks every supported CLI key", async () => {
  resetHost();
  cliUpdateCheck.mockResolvedValue(null);
  const jobs: Array<(cx: Cx) => unknown> = [];
  const coordinator = new StatusUsageCoordinator();
  const check = coordinator as unknown as { checkCliUpdates(cx: Cx, force?: boolean): void };
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  check.checkCliUpdates(cx, true);
  await jobs[0]?.(cx);
  assert.deepEqual(
    cliUpdateCheck.mock.calls.map(([agent]) => agent),
    CLI_UPDATE_AGENTS,
  );
});
