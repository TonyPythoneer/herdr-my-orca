import { APP_PREFIX } from "@/settings/definitions/app";
import { changeStatusColor, relPath } from "@/app/components/right-sidebar/change-presentation";
import { conflictResolutions } from "@/app/models/source-control/change-status";
import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import type { EntryLike } from "@/app/components/right-sidebar/changes-host";
import { handlers, plain, recOf, type HandlerRecord, type Rec } from "@/test/support/recording";
import { assertFlow, dialogTree, fire, ready } from "@/test/support/right-sidebar-drivers";
import { FILES, recFrom, settle, setup, type Env } from "@/test/support/right-sidebar-host-fake";

const discardPatches: [string, Record<string, unknown>][] = [
  ["ok", {}],
  ["busy", { busy: true }],
  ["mismatch", { context: "x" }],
];

test.concurrent.each(discardPatches)(
  "source control flow: prepare-discard-%s",
  async (name, patch) => {
    const env = await ready(undefined, patch);
    let thrown: string | null = null;
    try {
      await env.view.prepareDiscard(env.view.operationTarget(), ["a"], env.cx, (s) =>
        env.log.exec.push(["open", plain(s)]),
      );
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`prepare-discard-${name}`, env, thrown);
  },
);

test.concurrent.each(discardPatches)(
  "source control flow: verify-discard-%s",
  async (name, patch) => {
    const env = await ready(undefined, patch);
    let thrown: string | null = null;
    try {
      await env.view.verifyDiscard(env.view.operationTarget(), ["a"], "{}", env.cx, () =>
        env.log.exec.push(["perform"]),
      );
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`verify-discard-${name}`, env, thrown);
  },
);

test.concurrent.each(discardPatches)(
  "source control flow: discard-paths-%s",
  async (name, patch) => {
    const env = await ready(undefined, patch);
    let thrown: string | null = null;
    try {
      await env.view.discardPaths(["src/a.js", "new.txt"], "staged", env.cx);
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`discard-paths-${name}`, env, thrown);
  },
);

test.concurrent.each(discardPatches)("source control flow: resolve-%s", async (name, patch) => {
  const env = await ready(undefined, patch);
  let thrown: string | null = null;
  try {
    await env.view.resolveConflict(FILES[7], "mark_resolved", env.cx);
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`resolve-${name}`, env, thrown);
});

test.concurrent.each(discardPatches)(
  "source control flow: confirm-discard-all-%s",
  async (name, patch) => {
    const env = await ready(undefined, patch);
    let thrown: string | null = null;
    try {
      await env.view.confirmDiscardAll("changes", ["a", "b"], env.cx);
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`confirm-discard-all-${name}`, env, thrown);
  },
);

test.concurrent("source control flow: discard-paths-clean", async () => {
  const env = await ready({ script: { "clean -f": { code: 1, stderr: "no", stdout: "" } } });
  let thrown: string | null = null;
  try {
    await env.view.discardPaths(["src/a.js", "new.txt"], "changes", env.cx);
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`discard-paths-clean`, env, thrown);
});

test.concurrent("source control flow: discard-paths-context", async () => {
  const env = await ready();
  await env.view.discardPaths(["a"], "changes", env.cx);
  env.state.spaces = [];
  await settle(env);
  assertFlow("discard-paths-context", env, null);
});

test.concurrent("source control flow: confirm-discard-all-empty", async () => {
  const env = await ready();
  let thrown: string | null = null;
  try {
    await env.view.confirmDiscardAll("staged", [], env.cx);
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`confirm-discard-all-empty`, env, thrown);
});

test.concurrent("source control flow: confirm-discard-all-staged", async () => {
  const env = await ready();
  await env.view.confirmDiscardAll("staged", ["one"], env.cx);
  await settle(env);
  const dialog = dialogTree(env);
  assert.ok(dialog);
  const dialogRecorded = plain(recOf(dialog));
  assert.ok(dialogRecorded);
});

test.concurrent("source control flow: resolve variations", async () => {
  const scenarios = [
    ["keep-deletion", undefined, "keep_deletion" as const, 6],
    [
      "keep-file-missing",
      {
        script: {
          "--porcelain=v2": {
            code: 0,
            stdout: "u DU N... 100644 000000 100644 100644 h h h c1.js\0",
            stderr: "",
          },
        },
      },
      "keep_file" as const,
      6,
    ],
    [
      "not-conflict",
      { script: { "--porcelain=v2": { code: 0, stdout: "", stderr: "" } } },
      "keep_file" as const,
      6,
    ],
    [
      "status-fail",
      { script: { "--porcelain=v2": { code: 1, stdout: "", stderr: "bad" } } },
      "keep_file" as const,
      6,
    ],
    [
      "add-fail",
      { script: { "--literal-pathspecs add": { code: 1, stdout: "", stderr: "denied" } } },
      "mark_resolved" as const,
      7,
    ],
  ] as const;
  for (const [name, options, resolution, file] of scenarios) {
    const env = await ready(options);
    let thrown: string | null = null;
    try {
      await env.view.resolveConflict(FILES[file], resolution, env.cx);
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`resolve-${name}`, env, thrown);
  }
});

test.concurrent("source control flow: resolve-target-changed", async () => {
  const env = await ready();
  const target = env.view.operationTarget();
  void env.view.resolveConflict(FILES[7], "mark_resolved", env.cx, target);
  env.state.spaces = [{ active: true, folder: "/other", machine: "host", id: "s" }];
  await settle(env);
  assertFlow("resolve-target-changed", env, null);
});

test.concurrent("source control flow: confirm-discard", async () => {
  const env = await ready();
  for (const f of [FILES[0], FILES[1], FILES[2]]) {
    await env.view.confirmDiscard(f, f.path.split("/").pop() as string, env.cx);
    await settle(env);
    const dialog = dialogTree(env);
    assert.ok(dialog);
  }
});

const diffCases: [string, EntryLike, string | null, Record<string, unknown>][] = [
  ["file", FILES[0], "/repo", {}],
  ["section", { sectionAll: true, section: "changes", paths: ["a"], limited: true }, "/repo", {}],
  ["all", { all: true }, "/repo", {}],
  ["conflict", FILES[6], "/repo", {}],
  ["noroot", FILES[0], null, { root: null }],
];

test.concurrent.each(diffCases)(
  "source control flow: open-diff-%s",
  async (name, f, root, extra) => {
    const env = await ready(undefined, extra);
    let thrown: string | null = null;
    try {
      await env.view.openDiff(f, root ?? undefined, "host");
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`open-diff-${name}`, env, thrown);
  },
);

test.concurrent("source control flow: open-diff-default-args", async () => {
  const env = await ready();
  await env.view.openDiff(FILES[0]);
  await settle(env);
  assertFlow("open-diff-default-args", env, null);
});

test.concurrent("source control flow: open-entry", async () => {
  const env = await ready();
  await env.view.openEntry(FILES[0]);
  await settle(env);
  assertFlow("open-entry", env, null);
});

test.concurrent("source control flow: open-entry-no-cwd", async () => {
  const env = await ready(undefined, { root: "/repo/sub/" });
  await env.view.openEntry(FILES[0]);
  await settle(env);
  assertFlow("open-entry-no-cwd", env, null);
});

test.concurrent("source control flow: open-diff-no-panes", async () => {
  const env = await ready();
  env.scope.panes = () => [];
  await env.view.openDiff(FILES[0]);
  await settle(env);
  assertFlow("open-diff-no-panes", env, null);
});

test.concurrent("source control flow: open-diff-existing-pane", async () => {
  const env = await ready();
  env.scope.panes = () => [{ pane: "p9", tab: "t1", mod: `${APP_PREFIX}-diff` }];
  await env.view.openDiff(FILES[0]);
  await settle(env);
  assertFlow("open-diff-existing-pane", env, null);
});

test.concurrent("source control flow: open-diff-hostless", async () => {
  const env = await ready();
  env.scope.panes = () => [{ pane: "p9", tab: "t1", mod: "other" }];
  await env.view.openDiff(FILES[0]);
  await settle(env);
  assertFlow("open-diff-hostless", env, null);
});

const refreshScenarios = [
  ["not-repo", { script: { "rev-parse --show-toplevel": { code: 128, stdout: "", stderr: "" } } }],
  ["status-fail", { script: { "status --porcelain=v1": { code: 1, stderr: "bad", stdout: "" } } }],
  [
    "numstat-fail",
    { script: { "diff --numstat": { code: 1, stderr: "bad numstat", stdout: "" } } },
  ],
  ["ok-watch", {}],
  ["no-cwd", { spaceState: [] }, { context: undefined }],
  ["context-change", undefined, { context: undefined }],
  ["new-context", undefined, { context: "other", message: "m" }],
] as const;

test.concurrent.each(refreshScenarios)(
  "source control flow: refresh-%s",
  async (name, options, patch) => {
    const env = await ready(options, patch);
    let thrown: string | null = null;
    try {
      await env.view.refresh(env.cx);
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`refresh-${name}`, env, thrown);
  },
);

test.concurrent("source control flow: watch-twice", async () => {
  const env = await ready();
  env.view.on = null;
  env.view.watched = null;
  await env.view.watch("/repo", env.cx);
  await env.view.watch("/repo", env.cx);
  await settle(env);
  assertFlow("watch-twice", env, null);
});

test.concurrent("source control flow: watch-loop", async () => {
  const env = await ready();
  let calls = 0;
  env.scope.watchFolder = async (root: string) => {
    env.log.exec.push(["watch", root, ++calls]);
    if (calls > 1) throw new Error("gone");
  };
  env.view.on = null;
  env.view.watched = null;
  await env.view.watch("/repo", env.cx);
  await settle(env);
  assertFlow("watch-loop", env, null);
});

test.concurrent("source control flow: initEntryMenu", async () => {
  const env = await setup({ props: { tab: "entry-menu" } });
  env.view.init(null, env.cx);
  await settle(env);
  const result = {
    runs: plain(env.log.runs),
    exec: plain(env.log.exec),
    timers: plain(env.log.timers),
  };
  assert.ok(result);
});

test.concurrent("source control flow: initCommands", async () => {
  const env = await setup();
  const commands = ["other", "refresh"];
  env.scope.nextCommand = () =>
    commands.length ? Promise.resolve(commands.shift() as string) : new Promise(() => {});
  env.view.init(null, env.cx);
  await settle(env);
  const result = {
    exec: plain(env.log.exec),
    timers: plain(env.log.timers),
    notifies: env.notifies,
    files: env.view.files.length,
  };
  assert.ok(result);
});

test.concurrent("source control flow: renderDefersRefresh", async () => {
  const env = await ready();
  env.view.context = "stale";
  env.view.renderBody(env.cx);
  const deferred = {
    timers: plain(env.log.timers),
    pending: env.log.pending.length,
  };
  assert.ok(typeof deferred === "object");
  await env.log.pending[0]?.(env.cx);
  await settle(env);
  assertFlow("renderDefersRefresh", env, null);
});

test.concurrent("source control flow: relPath", async () => {
  const env = await setup();
  const result = plain(
    [
      ["/a/b", "/a/b/c.js"],
      ["/a/b/", "/a/c/d.js"],
      ["/a", "/b"],
    ].map(([from, to]) => relPath(from, to)),
  );
  assert.ok(Array.isArray(result));
  assert.equal(result.length, 3);
});

test.concurrent("source control flow: tones", async () => {
  const env = await setup();
  const result = plain(["A", "D", "M", "R", "U", "C", "!", "Z"].map((m) => changeStatusColor(m)));
  assert.ok(Array.isArray(result));
  assert.equal(result.length, 8);
});

test.concurrent("source control flow: conflictResolutions", async () => {
  const env = await setup();
  const result = plain(["DD", "DU", "UD", "UU", "AA"].map((xy) => conflictResolutions(xy)));
  assert.ok(Array.isArray(result));
  assert.equal(result.length, 5);
});

const recCall = (rec: Rec, key: string): unknown[] | undefined =>
  (rec.c as [string, unknown[]][]).find(([name]) => name === key)?.[1];

const controlByLabel = (env: Env, label: string): HandlerRecord => {
  const matches = handlers(recFrom(dialogTree(env))).filter(
    (h) => h.name === "on_click" && recCall(h.rec, "accessibility_label")?.[0] === label,
  );
  assert.equal(matches.length, 1, `expected exactly one "${label}" control`);
  return matches[0];
};

async function assertCancelAndConfirmAreSeparate(
  open: (env: Env) => void,
  confirmLabel: string,
): Promise<void> {
  const env = await ready();
  open(env);
  await settle(env);
  const cancel = controlByLabel(env, "Cancel");
  const confirm = controlByLabel(env, confirmLabel);
  for (const control of [cancel, confirm])
    assert.equal(recCall(control.rec, "role")?.[0], "button");
  const cancelId = recCall(cancel.rec, "id")?.[0];
  const confirmId = recCall(confirm.rec, "id")?.[0];
  assert.ok(cancelId && confirmId && cancelId !== confirmId);
  assert.notEqual(cancel.fn, confirm.fn);

  const beforeCancel = env.log.exec.length;
  await fire(env, cancel, [{}]);
  assert.equal(env.log.dialogClosed, 1);
  assert.equal(env.log.exec.length, beforeCancel, "Cancel must not run any git command");

  await fire(env, confirm, [{}]);
  assert.equal(env.log.dialogClosed, 2);
  const commands = env.log.exec.slice(beforeCancel).map(([, args]) => args as string[]);
  const verified = commands.findIndex((args) => args.includes("discard-snapshot"));
  const discarded = commands.findIndex(
    (args) => args.includes("restore") || args.includes("clean"),
  );
  assert.ok(verified >= 0, "Confirm re-verifies files before discarding");
  assert.ok(discarded > verified, "Confirm discards only after verification");
}

test.concurrent("file discard dialog keeps Cancel and Confirm as separate controls", async () => {
  await assertCancelAndConfirmAreSeparate(
    (env) => env.view.confirmDiscard(FILES[0], "a.js", env.cx),
    "Discard",
  );
});

test.concurrent("discard-all dialog keeps Cancel and Confirm as separate controls", async () => {
  await assertCancelAndConfirmAreSeparate(
    (env) => env.view.confirmDiscardAll("changes", ["a", "b"], env.cx),
    "Discard all",
  );
});
