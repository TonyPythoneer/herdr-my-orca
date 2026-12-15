import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import WorkspaceCleanupButton from "@/app/components/footer/workspace-cleanup/WorkspaceCleanupButton.herdr";
import {
  finishedTitle,
  progressText,
  WORKSPACE_CLEANUP_CHIP_COPY,
} from "@/app/components/footer/workspace-cleanup/workspace-cleanup-chip-copy";
import {
  WORKSPACE_CLEANUP__ACTION_KEY,
  WORKSPACE_CLEANUP__SNAPSHOT_KEY,
  type WorkspaceCleanupSnapshot,
} from "@/settings/definitions/workspace-cleanup-state";
import {
  WORKSPACE_CLEANUP_CHIP__BUTTON_ID,
  WORKSPACE_CLEANUP_CHIP__DISMISS_BUTTON_ID,
} from "@/settings/definitions/ui-ids/workspace-cleanup-chip-ids";
import {
  WORKSPACE_CLEANUP__FADE_MS,
  WORKSPACE_CLEANUP__FINISH_HOLD_MS,
} from "@/settings/ui-settings/bottom-workspace-cleanup-layout";
import { agentConfigRuntime } from "@/test/support/agent-config-runtime";
import {
  fakeCx,
  handler,
  resetHost,
  treeOf,
  world,
} from "@/test/app/components/footer/status-bar/host";

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit(),
);
vi.mock("@/test/stubs/gpui-base.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiBase(),
);
vi.mock("@/test/stubs/herdr.ts", async () => {
  const host = await import("@/test/app/components/footer/status-bar/host");
  return host.herdr({
    closeOverlay: (id: string) => {
      host.world.runs.push(["closeOverlay", { id }]);
      return null;
    },
  });
});

const snapshot = (value: Partial<WorkspaceCleanupSnapshot>): WorkspaceCleanupSnapshot => ({
  runId: "run-1",
  done: 0,
  total: 3,
  failures: 0,
  finished: false,
  minimized: true,
  ...value,
});

test.each([
  ["Deleting workspaces", WORKSPACE_CLEANUP_CHIP_COPY.deleting],
  ["Minimize cleanup progress", WORKSPACE_CLEANUP_CHIP_COPY.minimize],
  ["Deleted {{deleted}} of {{total}} workspace", WORKSPACE_CLEANUP_CHIP_COPY.deletedSingle],
  ["Deleted {{deleted}} of {{total}} workspaces", WORKSPACE_CLEANUP_CHIP_COPY.deletedPlural],
] as const)("copy contains the exact string %s", (expected, actual) => {
  assert.equal(actual, expected);
});

test.each([
  ["starting", snapshot({ done: 0 }), "0/3", "Deleting workspaces"],
  ["progressing", snapshot({ done: 2 }), "2/3", "Deleting workspaces"],
  ["clean finish", snapshot({ done: 3, finished: true }), "3/3", "Deleted 3 of 3 workspaces"],
  [
    "failed finish",
    snapshot({ done: 2, failures: 1, finished: true }),
    "2/3",
    "Deleted 2 of 3 workspaces",
  ],
] as const)("copy follows Orca for %s snapshot", (_name, value, progress, title) => {
  assert.equal(progressText(value), progress);
  assert.equal(value.finished ? finishedTitle(value) : WORKSPACE_CLEANUP_CHIP_COPY.deleting, title);
});

test.each([
  ["Deleted 1 of 1 workspace", snapshot({ done: 1, total: 1, finished: true })],
  ["Deleted 0 of 1 workspace", snapshot({ done: 0, total: 1, finished: true, failures: 1 })],
] as const)("finished title uses singular workspace: %s", (title, value) => {
  assert.equal(finishedTitle(value), title);
});

test("chip exposes progress, live announcement and click toggles the cleanup card", () => {
  resetHost();
  world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] = snapshot({ done: 2 });
  const view = new WorkspaceCleanupButton();
  const tree = treeOf(view.render());
  assert.ok(tree.includes(WORKSPACE_CLEANUP_CHIP__BUTTON_ID));
  assert.ok(tree.includes("2/3"));
  assert.ok(tree.includes("Deleting workspaces"));
  assert.ok(tree.includes("loader-circle.svg"));
  assert.ok(tree.includes('"check_box"'));
  assert.ok(tree.includes("HoverCard"));
  assert.ok(tree.includes("Deleting workspaces · 2/3"));
  assert.ok(tree.includes('"hover"'));
  handler("on_click", WORKSPACE_CLEANUP_CHIP__BUTTON_ID)?.(
    {},
    { notify() {}, stop_propagation() {} },
  );
  assert.equal(
    (world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] as WorkspaceCleanupSnapshot).minimized,
    false,
  );
  assert.deepEqual(world.shared[WORKSPACE_CLEANUP__ACTION_KEY], {
    type: "toggle-card",
    runId: "run-1",
  });
  const opened = world.runs.find(([command]) => command === "openOverlay")?.[1];
  assert.equal(opened?.key, "cleanup-progress");
  assert.equal((opened?.props as { runId?: string }).runId, "run-1");
  handler("on_click", WORKSPACE_CLEANUP_CHIP__BUTTON_ID)?.(
    {},
    { notify() {}, stop_propagation() {} },
  );
  assert.equal(
    (world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] as WorkspaceCleanupSnapshot).minimized,
    true,
  );
  assert.ok(world.runs.some(([command]) => command === "closeOverlay"));
});

test.each([
  ["clean", snapshot({ done: 3, finished: true }), "check.svg"],
  ["failed", snapshot({ done: 2, failures: 1, finished: true }), "alert-circle.svg"],
] as const)("finished %s run shows its matching icon", (_name, value, asset) => {
  resetHost();
  world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] = value;
  const tree = treeOf(new WorkspaceCleanupButton().render());
  assert.ok(tree.includes(asset));
});

test("a run published expanded opens the cleanup progress route", () => {
  resetHost();
  world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] = snapshot({
    runId: "expanded-run",
    minimized: false,
  });
  new WorkspaceCleanupButton().render();
  const overlay = world.runs.find(([command]) => command === "openOverlay")?.[1];
  assert.equal(overlay?.key, "cleanup-progress");
  assert.equal((overlay?.props as { route?: string }).route, "cleanup-progress");
  assert.equal(overlay?.frame, "none");
});

test("progress card minimize button closes the card without dismissing the run", () => {
  resetHost();
  world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] = snapshot({ done: 2, minimized: false });
  const view = new WorkspaceCleanupButton();
  (view as unknown as { overlay: boolean }).overlay = true;
  const tree = treeOf(view.render());
  assert.ok(tree.includes("2/3"));
  assert.ok(tree.includes("Minimize cleanup progress"));
  handler("on_click", WORKSPACE_CLEANUP_CHIP__DISMISS_BUTTON_ID)?.();
  assert.equal(
    world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] &&
      (world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] as WorkspaceCleanupSnapshot).minimized,
    true,
  );
  assert.equal(
    (world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] as WorkspaceCleanupSnapshot).runId,
    "run-1",
  );
});

test("minimized clean finish holds 2700 ms, fades for 300 ms and then clears its slot", () => {
  resetHost();
  world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] = snapshot({ done: 3, finished: true });
  const timers: { ms: number; handler: (cx: never) => void }[] = [];
  const cx = fakeCx({
    timer: {
      every: () => undefined,
      after: (ms: number, next: (cx: never) => void) => {
        timers.push({ ms, handler: next });
        return { cancel: () => undefined };
      },
    },
  } as never);
  const view = new WorkspaceCleanupButton();
  view.init(undefined, cx as never);
  view.render();
  assert.equal(timers[0]?.ms, WORKSPACE_CLEANUP__FINISH_HOLD_MS);
  timers[0]?.handler({
    notify() {},
    timer: {
      after: (ms: number, next: (cx: never) => void) => {
        timers.push({ ms, handler: next });
        return { cancel: () => undefined };
      },
    },
  } as never);
  assert.equal(timers[1]?.ms, WORKSPACE_CLEANUP__FADE_MS);
  assert.ok(treeOf(view.render()).includes("opacity"));
  timers[1]?.handler({ notify() {} } as never);
  assert.equal(world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY], null);
});

test("minimized finish with failures remains visible and does not schedule dismissal", () => {
  resetHost();
  world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] = snapshot({
    done: 2,
    failures: 1,
    finished: true,
  });
  const after = vi.fn(() => ({ cancel: () => undefined }));
  const view = new WorkspaceCleanupButton();
  view.init(undefined, fakeCx({ timer: { every: () => undefined, after } } as never) as never);
  assert.ok(treeOf(view.render()).includes("Deleted 2 of 3 workspaces"));
  assert.equal(after.mock.calls.length, 0);
});
