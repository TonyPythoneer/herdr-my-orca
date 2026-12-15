import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import type { ForcePushTarget } from "@/app/models/source-control/push-target";
import type { OperationTarget } from "@/app/models/source-control/operation-target";
import type { PrSnapshot } from "@/app/services/source-control/create-pr";
import { handlers, plain } from "@/test/support/recording";
import { assertFlow, dialogTree, fire, ready } from "@/test/support/right-sidebar-drivers";
import { FILES, recFrom, settle } from "@/test/support/right-sidebar-host-fake";

const guardedMethods = [
  "runPrimary",
  "runCommitAndPush",
  "runPush",
  "runSync",
  "runFetch",
  "runPull",
  "runForcePush",
  "runPublish",
  "runRebase",
  "openCreatePrDialog",
] as const;

const guarded: Record<string, Record<string, unknown>> = {
  busy: { busy: true },
  loading: { loading: true },
  noRoot: { root: null },
  otherContext: { context: "other" },
};

const stagedFiles = FILES.filter((f) => f.section === "staged");
const guardedScenarios = [["ok", { message: "m", files: stagedFiles }], ...Object.entries(guarded)];
const flowScenarios = guardedMethods.flatMap((method) =>
  guardedScenarios.map(([name, patch]) => [method, name, patch] as const),
);
test.concurrent.each(flowScenarios)("source control flow: %s-%s", async (method, name, patch) => {
  const env = await ready(undefined, patch);
  let thrown: string | null = null;
  try {
    await env.view[method](env.cx);
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`${method}-${name}`, env, thrown);
});

test.concurrent("source control flow: runPrimary-stage", async () => {
  const env = await ready(undefined, { files: FILES.filter((f) => f.section === "changes") });
  let thrown: string | null = null;
  try {
    await env.view.runPrimary(env.cx);
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`runPrimary-stage`, env, thrown);
});

test.concurrent("source control flow: commit-and-push scenarios", async () => {
  const staged = FILES.filter((f) => f.section === "staged");
  const scenarios = [
    ["fail-commit", { script: { " commit ": { code: 1, stderr: "nope", stdout: "" } } }],
    [
      "fail-push",
      {
        script: {
          "push --no-follow-tags": {
            code: 1,
            stderr: "rejected https://u:p@example.com/r.git",
            stdout: "",
          },
        },
      },
    ],
    ["ok", {}],
  ];
  for (const [name, options] of scenarios) {
    const env = await ready(options, { message: "m", files: staged });
    let thrown: string | null = null;
    try {
      await env.view.runCommitAndPush(env.cx);
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`commit-and-push-${name}`, env, thrown);
  }
});

test.concurrent("source control flow: push scenarios", async () => {
  const scenarios = [
    ["ok", {}],
    ["fail", { script: { "push --no-follow-tags": { code: 1, stderr: "denied", stdout: "" } } }],
    ["no-target", { script: { "symbolic-ref --quiet HEAD": { code: 1, stdout: "", stderr: "" } } }],
    ["silent-fail", { script: { "push --no-follow-tags": { code: 1, stdout: "", stderr: "" } } }],
  ];
  for (const [name, options] of scenarios) {
    const env = await ready(options);
    let thrown: string | null = null;
    try {
      await env.view.runPush(env.cx);
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`push-${name}`, env, thrown);
  }
});

test.concurrent("source control flow: rebase scenarios", async () => {
  const scenarios = [
    ["ok", {}],
    [
      "no-base",
      { script: { "symbolic-ref refs/remotes/origin/HEAD": { code: 1, stdout: "", stderr: "" } } },
    ],
    ["fail", { script: { "rebase origin/main": { code: 1, stderr: "conflict", stdout: "" } } }],
  ];
  for (const [name, options] of scenarios) {
    const env = await ready(options);
    let thrown: string | null = null;
    try {
      await env.view.runRebase(env.cx);
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`rebase-${name}`, env, thrown);
  }
});

test.concurrent("source control flow: force-push dialog", async () => {
  const env = await ready();
  await env.view.runForcePush(env.cx);
  await settle(env);
  const dialog = dialogTree(env);
  assert.ok(dialog);
  const dialogTreeRecorded = plain(recFrom(dialog));
  assert.ok(dialogTreeRecorded);
  for (const h of handlers(recFrom(dialog))) await fire(env, h, [{}]);
});

test.concurrent("source control flow: force-push confirm", async () => {
  const forcePushTarget: ForcePushTarget = {
    branch: "topic",
    remote: "origin",
    ref: "refs/heads/topic",
    oid: "a".repeat(40),
    destination: "https://u:p@example.com/r.git",
    leaseTracking: "refs/remotes/origin/topic",
    expected: "b".repeat(40),
  };
  const env = await ready();
  let thrown: string | null = null;
  try {
    await env.view.confirmForcePush(env.view.operationTarget(), forcePushTarget, env.cx);
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`force-push-confirm`, env, thrown);
});

test.concurrent("source control flow: force-push confirm busy", async () => {
  const env = await ready(undefined, { busy: true });
  let thrown: string | null = null;
  try {
    await env.view.confirmForcePush(env.view.operationTarget(), {} as ForcePushTarget, env.cx);
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`force-push-confirm-busy`, env, thrown);
});

test.concurrent("source control flow: force-push no lease", async () => {
  const env = await ready({
    script: {
      "for-each-ref": {
        code: 0,
        stdout: "refs/heads/topic\0origin\0refs/heads/topic\0\0\0\0",
        stderr: "",
      },
    },
  });
  let thrown: string | null = null;
  try {
    await env.view.runForcePush(env.cx);
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`force-push-no-lease`, env, thrown);
});

test.concurrent("source control flow: create-pr dialog", async () => {
  const env = await ready({
    script: {
      "symbolic-ref --quiet HEAD": { code: 0, stdout: "refs/heads/topic\n", stderr: "" },
      "config --null --get-all branch.topic.remote": { code: 0, stdout: "origin\0", stderr: "" },
      "config --null --get-all branch.topic.merge": {
        code: 0,
        stdout: "refs/heads/topic\0",
        stderr: "",
      },
      "remote get-url --all origin": { code: 0, stdout: "git@github.com:o/r.git\n", stderr: "" },
      "api graphql": {
        code: 0,
        stdout: JSON.stringify({
          data: {
            repository: {
              id: "repo-id",
              nameWithOwner: "o/r",
              isArchived: false,
              isFork: false,
              defaultBranchRef: { name: "main", target: { oid: "b".repeat(40) } },
              ref: { prefix: "refs/heads/", name: "topic", target: { oid: "a".repeat(40) } },
            },
          },
        }),
        stderr: "",
      },
      gh: { code: 0, stdout: "", stderr: "" },
    },
  });
  await env.view.openCreatePrDialog(env.cx);
  await settle(env);
  assert.equal(env.log.dialogs.length, 1, "create-PR flow should open its dialog");
  const dialog = dialogTree(env);
  assert.ok(dialog);
  const dialogRecorded = plain(recFrom(dialog));
  assert.ok(dialogRecorded);
  for (const h of handlers(recFrom(dialog))) await fire(env, h, [{}]);
});

test.concurrent("source control flow: submit-create-pr", async () => {
  const env = await ready();
  let thrown: string | null = null;
  try {
    await env.view.submitCreatePr(
      env.view.operationTarget(),
      {} as PrSnapshot,
      { title: "t", body: "b", draft: true },
      env.cx,
    );
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`submit-create-pr`, env, thrown);
});

test.concurrent("source control flow: submit-create-pr busy", async () => {
  const env = await ready(undefined, { busy: true });
  let thrown: string | null = null;
  try {
    await env.view.submitCreatePr(
      env.view.operationTarget(),
      {} as PrSnapshot,
      { title: "t", body: "b", draft: true },
      env.cx,
    );
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`submit-create-pr-busy`, env, thrown);
});

test.concurrent("source control flow: apply", async () => {
  const applyCases: [string, OperationTarget | undefined][] = [
    ["ok", undefined],
    ["stale", { root: "/x", on: "host", context: "x" }],
  ];
  for (const [name, target] of applyCases) {
    const env = await ready();
    let thrown: string | null = null;
    try {
      await env.view.apply(
        [
          ["add", "--", "a"],
          ["commit", "-m", "x"],
        ],
        env.cx,
        () => {
          env.log.exec.push(["done"]);
        },
        target,
      );
      await settle(env);
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`apply-${name}`, env, thrown);
  }
});

test.concurrent("source control flow: apply fail", async () => {
  const env = await ready({ script: { "add -- a": { code: 1, stderr: "", stdout: "failed" } } });
  env.view.apply([["add", "--", "a"]], env.cx);
  await settle(env);
  assert.match(String(env.view.note), /failed/);
  assert.equal(env.view.busy, false);
});

test.concurrent("source control flow: apply-context-change", async () => {
  const env = await ready();
  env.view.apply(
    [
      ["add", "--", "a"],
      ["add", "--", "b"],
    ],
    env.cx,
  );
  env.state.spaces = [{ active: true, folder: "/other", machine: "host", id: "s" }];
  await settle(env);
  assertFlow("apply-context-change", env, null);
});

test.concurrent("source control flow: stage-paths and unstage-paths", async () => {
  const env = await ready();
  let thrown: string | null = null;
  try {
    await env.view.stagePaths(
      Array.from({ length: 450 }, (_, i) => `f${i}`),
      env.cx,
    );
    await settle(env);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`stage-paths`, env, thrown);

  const env2 = await ready();
  try {
    await env2.view.unstagePaths(["a", "b"], env2.cx);
    await settle(env2);
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`unstage-paths`, env2, thrown);
});
