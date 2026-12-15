import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { openSpaceManager } from "@/app/components/footer/resource-manager/workspace-space-row";
import WorkspaceSpaceRow from "@/app/components/footer/resource-manager/WorkspaceSpaceRow.herdr";
import ResourceManagerButton from "@/app/components/footer/resource-manager/ResourceManagerButton.herdr";
import {
  WORKSPACE_SPACE__ROW_ID,
  WORKSPACE_SPACE__CANCEL_DELETE_BUTTON_ID,
  WORKSPACE_SPACE__MANAGER_ID,
  WORKSPACE_SPACE__REVIEW_CLOSE_ID,
  WORKSPACE_SPACE__REVIEW_DELETE_SELECTED_ID,
  WORKSPACE_SPACE__REVIEW_GROUP_ID_PREFIX,
  WORKSPACE_SPACE__REVIEW_SELECT_ALL_ID,
} from "@/settings/definitions/ui-ids/workspace-space-ids";
import {
  fakeCx,
  handler,
  resetHost,
  treeOf,
  world,
} from "@/test/app/components/footer/status-bar/host";
import { GIT_OPTIONS } from "@/app/apis/system/git/options";
import { recordedElement } from "@/test/stubs/gpui-recording";

const input = {
  change: (_event: unknown, _cx: ReturnType<typeof fakeCx>) => {},
  value: "",
};

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit(),
);
vi.mock("@/test/stubs/gpui-base.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiBase({
    Checkbox: { new: (id: string) => recordedElement("checkbox").id(id) },
    Input: { new: () => recordedElement("input") },
    InputState: {
      new: () => ({
        on: (_event: string, callback: typeof input.change) => {
          input.change = callback;
        },
        value: () => input.value,
        focus: () => {},
      }),
    },
  }),
);
vi.mock("@/test/stubs/herdr.ts", async () => {
  const api = (await import("@/test/app/components/footer/status-bar/host")).herdr({
    agents: () => [],
  });
  return {
    ...api,
    shared: (key: string) =>
      key === "projects.catalog.v1" ? [{ folder: "/repo", machine: null }] : api.shared(key),
  };
});

const initial = { state: "idle" as const, workspaces: [], error: null, scannedAt: null };
test.each([
  [initial, "Not scanned", "Scan"],
  [{ ...initial, state: "scanning" as const }, "Scanning", "Cancel"],
  [{ ...initial, state: "cancelling" as const }, "Cancelling scan", "Cancelling scan"],
  [{ ...initial, state: "failed" as const, error: "du unavailable" }, "Scan failed", "Retry"],
  [
    {
      ...initial,
      scannedAt: 1000,
      workspaces: [
        {
          path: "/repo/work",
          on: null,
          repo: {
            top: "/repo/work",
            main: "/repo/main",
            common: "/repo/.git",
            name: "repo",
            linked: true,
          },
          name: "work",
          branch: "work",
          main: false,
          sizeBytes: 1024,
          changedFiles: [],
          ignoredPaths: [],
          active: false,
          agentCount: 0,
          terminalCount: 0,
        },
      ],
    },
    "1 KB reclaimable",
    "Rescan",
  ],
] as const)("compact row renders state %s", (state, expected, action) => {
  resetHost();
  const tree = treeOf(WorkspaceSpaceRow({ snapshot: state }));
  assert.ok(tree.includes("Clean up workspaces"));
  assert.ok(!tree.includes("Beta"));
  assert.ok(tree.includes(expected));
  assert.ok(tree.includes(action));
});

test("cancelling disables the action and does not start another scan", async () => {
  resetHost();
  let commands = 0;
  world.exec = async () => {
    commands++;
    return { code: 0, stdout: "", stderr: "" };
  };
  const tree = treeOf(WorkspaceSpaceRow({ snapshot: { ...initial, state: "cancelling" } }));
  assert.ok(tree.includes('"disabled",[true]'));
  const click = handler("on_click", WORKSPACE_SPACE__ROW_ID);
  assert.ok(click);
  click({}, fakeCx());
  await Promise.resolve();
  assert.equal(commands, 0);
});

test("review opens in a sized native dialog that permits backdrop dismissal", () => {
  resetHost();
  openSpaceManager();
  const [, spec] = world.runs[0];
  assert.equal(spec?.kind, "dialog");
  assert.equal(spec?.modal, false);
  assert.deepEqual(spec?.props, { route: "space-manager" });
});

test("opening the dialog scans immediately and wires up review, selection, search and dismissal", async () => {
  resetHost();
  input.value = "";
  world.props = { route: "space-manager", overlay: "workspace-review-1" };
  world.spaces = [{ id: "main", folder: "/repo", machine: null, tabs: [] }];
  world.exec = async (command, args, options) => {
    const cwd = options && typeof options === "object" && "cwd" in options ? options.cwd : null;
    if (command === "du") return { code: 0, stdout: `10 ${args.at(-1)}\n`, stderr: "" };
    if (args[0] === GIT_OPTIONS[0]) args = args.slice(GIT_OPTIONS.length);
    const output = args.includes("--show-toplevel")
      ? "/repo"
      : args.includes("--git-common-dir")
        ? "/repo/.git"
        : args[0] === "worktree"
          ? "worktree /repo\nbranch refs/heads/main\n\nworktree /wt/ready\nbranch refs/heads/ready\n\nworktree /wt/dirty\nbranch refs/heads/dirty\n"
          : args[0] === "status" && cwd === "/wt/dirty"
            ? "?? notes.txt"
            : args[0] === "rev-parse"
              ? "a".repeat(40)
              : args[0] === "rev-list"
                ? "0"
                : "";
    return { code: 0, stdout: output, stderr: "" };
  };
  const jobs: Promise<unknown>[] = [];
  const cx = fakeCx({
    spawn: (job) => {
      jobs.push(Promise.resolve(job(cx)));
    },
  });
  const view = new ResourceManagerButton();
  view.init(world.props, cx as never);
  assert.ok(treeOf(view.render()).includes("Checking workspaces"));
  assert.equal(jobs.length, 1);
  await Promise.all(jobs);
  const click = (id: string): void => {
    const activate = handler("on_click", id);
    assert.ok(activate, id);
    activate({}, cx as never);
  };

  const review = treeOf(view.render());
  for (const label of [
    "Review workspaces",
    "Nothing local, 1",
    "Has local files, 1",
    "Can't delete, 1",
    "Select all 1",
  ]) {
    assert.ok(review.includes(label), label);
  }
  assert.ok(!review.includes("Folder sizes"));
  click(WORKSPACE_SPACE__REVIEW_SELECT_ALL_ID);
  assert.ok(treeOf(view.render()).includes("Delete 1 workspace"));
  click(`${WORKSPACE_SPACE__REVIEW_GROUP_ID_PREFIX}local-files`);
  assert.ok(treeOf(view.render()).includes("Select dirty"));
  click(WORKSPACE_SPACE__REVIEW_SELECT_ALL_ID);
  assert.ok(treeOf(view.render()).includes("Delete 2 workspaces"));
  click(WORKSPACE_SPACE__REVIEW_DELETE_SELECTED_ID);
  assert.ok(treeOf(view.render()).includes("notes.txt"));
  click(WORKSPACE_SPACE__CANCEL_DELETE_BUTTON_ID);
  assert.ok(treeOf(view.render()).includes("Delete 2 workspaces"));

  input.value = "dirty";
  input.change({}, cx);
  assert.ok(treeOf(view.render()).includes("Delete 1 workspace"));
  click(`${WORKSPACE_SPACE__REVIEW_GROUP_ID_PREFIX}cannot-delete`);
  treeOf(view.render());

  assert.ok(!treeOf(view.render()).includes(WORKSPACE_SPACE__REVIEW_SELECT_ALL_ID));
  const outside = handler("on_mouse_down_out", WORKSPACE_SPACE__MANAGER_ID);
  assert.ok(outside);
  outside({}, cx as never);
  click(WORKSPACE_SPACE__REVIEW_CLOSE_ID);
  const keyDown = handler("on_key_down", WORKSPACE_SPACE__MANAGER_ID);
  assert.ok(keyDown);
  keyDown({ key: "escape" }, { stop_propagation() {} } as never);
  assert.deepEqual(world.runs.slice(-3), [
    ["closeOverlay", { id: "workspace-review-1" }],
    ["closeOverlay", { id: "workspace-review-1" }],
    ["closeOverlay", { id: "workspace-review-1" }],
  ]);
});
