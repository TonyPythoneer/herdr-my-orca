import {
  BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY,
  BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
} from "@/settings/definitions/bottom-status-bar-state";
import { BOTTOM_STATUS_BAR__LOCAL_POLL_INTERVAL_MS } from "@/settings/system-settings/bottom-status-bar-policy";
import {
  USAGE__AGENT_SWITCH_POLL_INTERVAL_MS,
  USAGE__LOCAL_PENDING_TIMEOUT_MS,
} from "@/settings/system-settings/usage-policy";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  StatusUsageCoordinator,
  startStatusPolling,
} from "@/app/components/footer/status-bar/status-polling";
import { CLI_UPDATE_AGENTS } from "@/app/services/system/cli-updates";
import { fakeCx, resetHost, world } from "@/test/app/components/footer/status-bar/host";
import type { Cx } from "@/app/apis/native/herdr/follow-terminal";

vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr(),
);

const { cliUpdateCheck } = vi.hoisted(() => ({ cliUpdateCheck: vi.fn() }));
vi.mock("@/app/services/system/cli-updates.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/services/system/cli-updates")>()),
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

test("polling reacts to routed commands, a regained focus and cancels its timers", async () => {
  resetHost({ windowActive: false });
  const jobs: Array<(cx: Cx) => unknown> = [];
  const timers: Array<[number, (cx: Cx) => void]> = [];
  const calls: string[] = [];
  const cx = fakeCx({
    spawn: (job) => jobs.push(job),
    timer: {
      every: (ms, callback) => {
        timers.push([ms, callback]);
        return { cancel: () => calls.push(`cancel:${ms}`) };
      },
    },
  });
  const stop = startStatusPolling(cx, {
    refreshUsage: (_cx, force) => calls.push(force ? "refresh:force" : "refresh"),
    startFollow: () => calls.push("follow"),
    checkCliUpdates: (_cx, force) => calls.push(force ? "updates:force" : "updates"),
    syncCodexReset: () => calls.push("reset"),
    refreshAgentSwitches: () => calls.push("switches"),
    consumeRefreshRequest: () => calls.push("refresh-request"),
  });
  const commands = ["refresh", "check-cli-updates"];
  world.nextCommand = async () => {
    const next = commands.shift();
    if (!next) throw new Error("stream closed");
    return next;
  };
  await assert.rejects(Promise.resolve(jobs[0](cx)), /stream closed/);
  assert.deepEqual(calls.slice(0, 3), ["follow", "refresh", "updates"]);
  assert.ok(calls.includes("refresh:force"));
  assert.ok(calls.includes("updates:force"));
  world.windowActive = true;
  timers.find(([ms]) => ms === USAGE__AGENT_SWITCH_POLL_INTERVAL_MS)?.[1](cx);
  assert.ok(calls.includes("switches"));
  assert.ok(calls.includes("refresh-request"));
  stop();
  assert.ok(calls.includes(`cancel:${BOTTOM_STATUS_BAR__LOCAL_POLL_INTERVAL_MS}`));
  world.nextCommand = async () => {
    throw new Error("late failure");
  };
  await assert.doesNotReject(Promise.resolve(jobs[0](cx)));
});

test("the coordinator seeds usage rows from the shared inventory", async () => {
  resetHost();
  cliUpdateCheck.mockResolvedValue(null);
  world.shared["agent-manager.inventory"] = {
    disabled: [],
    agents: [{ key: "claude", installed: true }],
  };
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  const coordinator = new StatusUsageCoordinator();
  coordinator.start(cx, () => undefined);
  await jobs[0](cx);
  assert.ok(Array.isArray(coordinator.readings));
  assert.deepEqual(world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY], coordinator.readings);
  coordinator.stop();
});

test("the coordinator refreshes usage when an agent switch turns a provider on", async () => {
  resetHost();
  cliUpdateCheck.mockResolvedValue(null);
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  const coordinator = new StatusUsageCoordinator();
  const internal = coordinator as unknown as {
    refreshAgentSwitches(cx: Cx): Promise<void>;
    consumeRefreshRequest(cx: Cx): void;
    syncCodexReset(cx: Cx): void;
  };
  world.shared["agent-manager.inventory"] = {
    disabled: ["claude"],
    agents: [
      { key: "claude", installed: true },
      { key: "codex", installed: true },
    ],
  };
  coordinator.start(cx, () => undefined);
  await jobs[0](cx);
  const refresh = vi.fn();
  coordinator.refreshUsage = refresh;
  await internal.refreshAgentSwitches(cx);
  assert.equal(refresh.mock.calls.length, 0);
  world.shared["agent-manager.inventory"] = {
    disabled: [],
    agents: [
      { key: "claude", installed: true },
      { key: "codex", installed: true },
    ],
  };
  await internal.refreshAgentSwitches(cx);
  assert.ok(refresh.mock.calls.length > 0);
  world.shared["agent-manager.inventory"] = {
    disabled: [],
    agents: [{ key: "claude", installed: true }],
  };
  await internal.refreshAgentSwitches(cx);
  assert.equal(refresh.mock.calls.length, 1);
  world.shared["agent-manager.inventory"] = {
    disabled: [],
    agents: [
      { key: "claude", installed: true },
      { key: "codex", installed: true },
    ],
  };
  await internal.refreshAgentSwitches(cx);
  assert.equal(refresh.mock.calls.length, 2);
  world.shared[BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY] = 1;
  internal.consumeRefreshRequest(cx);
  assert.equal(refresh.mock.calls.length, 3);
  world.shared[BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY] = {
    provider: "codex",
    status: "ok",
    label: "",
    buckets: [],
  };
  internal.syncCodexReset(cx);
  assert.ok(coordinator.readings?.some((row) => row.provider === "codex"));
  coordinator.stop();
  await internal.refreshAgentSwitches(cx);
});

test("the coordinator treats a disabled or newly installed agent as a state change", async () => {
  resetHost();
  cliUpdateCheck.mockResolvedValue(null);
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  const coordinator = new StatusUsageCoordinator();
  const internal = coordinator as unknown as { refreshAgentSwitches(cx: Cx): Promise<void> };
  world.shared["agent-manager.inventory"] = {
    disabled: [],
    agents: [
      { key: "claude", installed: true },
      { key: "codex", installed: true },
    ],
  };
  coordinator.start(cx, () => undefined);
  await jobs[0](cx);
  const refresh = vi.fn();
  coordinator.refreshUsage = refresh;
  coordinator.cliUpdates = [{ agent: "claude" } as never];
  world.shared["agent-manager.inventory"] = {
    disabled: ["freebuff"],
    agents: [
      { key: "claude", installed: true },
      { key: "codex", installed: true },
    ],
  };
  await internal.refreshAgentSwitches(cx);
  assert.equal(refresh.mock.calls.length, 0);
  world.shared["agent-manager.inventory"] = {
    disabled: [],
    agents: [
      { key: "claude", installed: true },
      { key: "codex", installed: true },
      { key: "freebuff", installed: true },
    ],
  };
  await internal.refreshAgentSwitches(cx);
  assert.equal(coordinator.cliUpdates.length, 1);
  coordinator.stop();
});

test("the coordinator ignores a reset sync from another provider", async () => {
  resetHost();
  cliUpdateCheck.mockResolvedValue(null);
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  const coordinator = new StatusUsageCoordinator();
  const internal = coordinator as unknown as { syncCodexReset(cx: Cx): void };
  coordinator.start(cx, () => undefined);
  await jobs[0](cx);
  world.shared[BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY] = { provider: "claude", status: "ok" };
  internal.syncCodexReset(cx);
  assert.ok(!coordinator.readings?.some((row) => row.provider === "codex"));
  coordinator.stop();
});

test("the switch timer reaches the coordinator's refresh request handler", async () => {
  resetHost();
  cliUpdateCheck.mockResolvedValue(null);
  const timers: Array<[number, (cx: Cx) => void]> = [];
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({
    spawn: (job) => jobs.push(job),
    timer: {
      every: (ms, callback) => {
        timers.push([ms, callback]);
        return { cancel: () => undefined };
      },
    },
  });
  const coordinator = new StatusUsageCoordinator();
  const switches = vi.spyOn(
    StatusUsageCoordinator.prototype as never as { refreshAgentSwitches(): Promise<void> },
    "refreshAgentSwitches",
  );
  coordinator.start(cx, () => undefined);
  await jobs[0](cx);
  world.shared[BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY] = 1;
  const refresh = vi.fn();
  coordinator.refreshUsage = refresh;
  timers.find(([ms]) => ms === USAGE__AGENT_SWITCH_POLL_INTERVAL_MS)?.[1](cx);
  assert.equal(switches.mock.calls.length, 1);
  assert.equal(refresh.mock.calls.length, 1);
  switches.mockRestore();
  coordinator.stop();
});

test("the coordinator skips extended usage when only codex is installed", async () => {
  resetHost();
  cliUpdateCheck.mockResolvedValue(null);
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  const coordinator = new StatusUsageCoordinator();
  world.shared["agent-manager.inventory"] = {
    disabled: [],
    agents: [{ key: "codex", installed: true }],
  };
  coordinator.start(cx, () => undefined);
  await jobs[0](cx);
  const before = jobs.length;
  coordinator.refreshUsage(cx, true);
  const spawned = jobs.slice(before);
  assert.equal(coordinator.isUsageRefreshPending, true);
  assert.deepEqual(coordinator.pendingExtendedProviders, []);
  assert.ok(spawned.every((job) => !job.toString().includes("readExtendedUsage")));
  coordinator.stop();
});

test("a stuck local refresh stops pending after the timeout and can restart", async () => {
  resetHost();
  cliUpdateCheck.mockResolvedValue(null);
  world.shared["agent-manager.inventory"] = {
    disabled: [],
    agents: [{ key: "codex", installed: true }],
  };
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  const coordinator = new StatusUsageCoordinator();
  coordinator.start(cx, () => undefined);
  await jobs[0](cx);
  coordinator.refreshUsage(cx, true);
  assert.equal(coordinator.isRefreshing, true);
  assert.equal(coordinator.isUsageRefreshPending, true);
  coordinator.refreshingAt = Date.now() - USAGE__LOCAL_PENDING_TIMEOUT_MS;
  assert.equal(coordinator.isUsageRefreshPending, false);
  const before = jobs.length;
  coordinator.refreshUsage(cx, true);
  assert.ok(jobs.length > before);
  assert.equal(coordinator.isRefreshing, true);
  coordinator.stop();
});

test("a stopped coordinator drops its late inventory read", async () => {
  resetHost();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  const coordinator = new StatusUsageCoordinator();
  coordinator.start(cx, () => undefined);
  coordinator.stop();
  await jobs[0](cx);
  assert.equal(coordinator.readings, null);
});
