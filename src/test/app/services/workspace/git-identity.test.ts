import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { ExecResult } from "@/test/stubs/herdr";
import {
  isFolderMissing,
  listPullRequests,
  listRepositoryWorktrees,
  openUrl,
  readBranchStatus,
  readGitInfo,
  readPullRequestChecks,
  reviewChecksStatusFromResponse,
  reviewFromPullRequests,
  type PullRequest,
} from "@/app/services/workspace/git-identity";
import { GIT_OPTIONS } from "@/app/apis/system/git/options";
import { PROJECTS__GIT_CHECK_TIMEOUT_MS } from "@/settings/system-settings/projects-policy";

type Route = (
  command: string,
  args: string[],
  options?: unknown,
) => ExecResult | Promise<ExecResult>;
const host = vi.hoisted(() => ({
  exec: (async () => ({ code: 0, stdout: "", stderr: "" })) as unknown as Route,
}));

vi.mock("@/test/stubs/herdr.ts", () => ({
  exec: (command: string, args: string[], options?: unknown) => host.exec(command, args, options),
}));

const ok = (stdout: string): ExecResult => ({ code: 0, stdout, stderr: "" });
const fail = (stdout = ""): ExecResult => ({ code: 1, stdout, stderr: "boom" });
const remotesOf = (urls: Record<string, string>): ExecResult =>
  ok(
    Object.entries(urls)
      .map(([name, url]) => `${name}\t${url} (fetch)\n${name}\t${url} (push)`)
      .join("\n"),
  );
const identity = {
  paths: ok("/repo\n/repo/.git\n"),
  remotes: remotesOf({ origin: "git@github.com:me/repo.git" }),
  worktrees: ok("worktree /repo\nHEAD abc\nbranch refs/heads/main\n"),
};

const routeGit = (
  overrides: Partial<Record<keyof typeof identity, ExecResult>> = {},
  gh: ExecResult = fail(),
) => {
  host.exec = async (command, args) => {
    if (command === "gh") return gh;
    const key = args.slice(GIT_OPTIONS.length).join(" ");
    if (key.startsWith("rev-parse")) return overrides.paths ?? identity.paths;
    if (key === "remote -v") return overrides.remotes ?? identity.remotes;
    if (key.startsWith("worktree list")) return overrides.worktrees ?? identity.worktrees;
    throw new Error(`unexpected git ${key}`);
  };
};

test("readGitInfo derives the branch, remote identity and worktrees", async () => {
  routeGit();
  const { info, commonDir } = await readGitInfo(
    "# branch.head main\n# branch.oid abc\n",
    "/repo",
    null,
  );
  assert.equal(info.name, "repo");
  assert.equal(info.top, "/repo");
  assert.equal(info.branch, "main");
  assert.equal(info.owner, "https://github.com/me.png?size=64");
  assert.equal(info.base, "me/repo");
  assert.equal(info.head, "me");
  assert.equal(info.repo, JSON.stringify([null, "/repo/.git"]));
  assert.equal(info.linked, false);
  assert.equal(info.worktrees?.[0]?.path, "/repo");
  assert.equal(commonDir, "/repo/.git");
});

test("readGitInfo marks linked worktrees and honours a remote host", async () => {
  routeGit({ paths: ok("/repo/wt\n/repo/.git\n") });
  const { info } = await readGitInfo("", "/repo/wt", "build");
  assert.equal(info.linked, true);
  assert.equal(info.repo, JSON.stringify(["build", "/repo/.git"]));
  assert.equal(info.branch, null);
});

test("readGitInfo rejects incomplete identities and unreadable worktrees", async () => {
  routeGit({ paths: fail() });
  await assert.rejects(() => readGitInfo("", "/not-a-repo", null), /Incomplete git identity/);
  routeGit({ worktrees: fail() });
  await assert.rejects(() => readGitInfo("", "/repo", null), /list git worktrees/);
});

test.each([
  { on: null, cwd: "/new-local-repo", expectedCommonDir: "/repo/.git" },
  { on: "build", cwd: "/new-remote-repo", expectedCommonDir: "/repo/.git" },
])(
  "readGitInfo immediately retries a failed identity for $cwd",
  async ({ on, cwd, expectedCommonDir }) => {
    routeGit({ paths: fail() });
    await assert.rejects(() => readGitInfo("", cwd, on), /Incomplete git identity/);
    routeGit();
    const { commonDir } = await readGitInfo("", cwd, on);
    assert.equal(commonDir, expectedCommonDir);
  },
);

test("readGitInfo falls back to the fork parent when upstream is missing", async () => {
  routeGit(
    {},
    ok(JSON.stringify({ isFork: true, parent: { owner: { login: "up" }, name: "repo" } })),
  );
  const { info } = await readGitInfo("", "/repo", null);
  assert.equal(info.base, "up/repo");
  assert.match(String(info.owner), /github\.com/);
});

test("readGitInfo prefers an upstream remote and ignores non-fork repos", async () => {
  routeGit({
    remotes: remotesOf({
      origin: "git@github.com:me/repo.git",
      upstream: "https://github.com/up/repo.git",
    }),
  });
  const { info } = await readGitInfo("", "/repo", null);
  assert.equal(info.base, "up/repo");
  assert.equal(info.head, "me");
  routeGit({}, ok(JSON.stringify({ isFork: false })));
  const { info: plain } = await readGitInfo("", "/repo", null);
  assert.equal(plain.base, "me/repo");
  assert.equal(plain.owner, "https://github.com/me.png?size=64");
});

test("reviewFromPullRequests selects the open PR from the head owner", () => {
  const list: PullRequest[] = [
    { number: 1, state: "closed", head: { repo: { owner: { login: "Me" } } } },
    { number: 2, state: "open", title: "T", html_url: "u", head: { user: { login: "me" } } },
  ];
  assert.deepEqual(reviewFromPullRequests(list, "ME"), {
    number: 2,
    title: "T",
    state: "open",
    url: "u",
  });
  assert.equal(
    reviewFromPullRequests([{ number: 3, state: "closed", merged_at: "x" }], "nobody"),
    null,
  );
  assert.equal(
    reviewFromPullRequests([{ number: 4, state: "merged", merged_at: "x", draft: true }], "").state,
    "merged",
  );
  assert.equal(reviewFromPullRequests([{ state: "open" }], ""), null);
});

test.each([
  [{}, "unavailable"],
  [{ data: {} }, "unavailable"],
  [{ data: { repository: {} } }, "unavailable"],
  [{ data: { repository: { pullRequest: {} } } }, "unavailable"],
  [{ data: { repository: { pullRequest: { statusCheckRollup: null } } } }, "none"],
  [
    { data: { repository: { pullRequest: { statusCheckRollup: { state: "SUCCESS" } } } } },
    "success",
  ],
  [{ data: { repository: { pullRequest: { statusCheckRollup: { state: "error" } } } } }, "failure"],
  [
    { data: { repository: { pullRequest: { statusCheckRollup: { state: "expected" } } } } },
    "pending",
  ],
  [
    { data: { repository: { pullRequest: { statusCheckRollup: { state: "weird" } } } } },
    "unavailable",
  ],
  [{ data: { repository: { pullRequest: { statusCheckRollup: { state: 1 } } } } }, "unavailable"],
] as const)("reviewChecksStatusFromResponse %j", (response, expected) => {
  assert.equal(reviewChecksStatusFromResponse(response), expected);
});

test("readPullRequestChecks handles invalid repositories, failures and responses", async () => {
  assert.equal(await readPullRequestChecks("nope", 1, "/repo"), "unavailable");
  assert.equal(await readPullRequestChecks("a/b/c", 1, "/repo"), "unavailable");
  host.exec = async () => fail();
  assert.equal(await readPullRequestChecks("a/b", 1, "/repo"), "unavailable");
  host.exec = async () => {
    throw new Error("offline");
  };
  assert.equal(await readPullRequestChecks("a/b", 1, "/repo"), "unavailable");
  host.exec = async () => ok("not json");
  assert.equal(await readPullRequestChecks("a/b", 1, "/repo"), "unavailable");
  host.exec = async () =>
    ok(
      JSON.stringify({
        data: { repository: { pullRequest: { statusCheckRollup: { state: "success" } } } },
      }),
    );
  assert.equal(await readPullRequestChecks("a/b", 7, "/repo"), "success");
});

test("isFolderMissing treats a thrown probe as present and codes as missing", async () => {
  const seen: unknown[] = [];
  host.exec = async (_command, _args, options) => {
    seen.push(options);
    return ok("");
  };
  assert.equal(await isFolderMissing("/repo"), false);
  assert.deepEqual(seen, [{ timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS }]);
  host.exec = async () => fail();
  assert.equal(await isFolderMissing("/repo"), true);
  host.exec = async () => {
    throw new Error("no test binary");
  };
  assert.equal(await isFolderMissing("/repo"), false);
});

test("listPullRequests parses successful output and falls back to empty", async () => {
  host.exec = async () => ok('[{"number":1}]');
  assert.deepEqual(await listPullRequests("q", "/repo"), [{ number: 1 }]);
  host.exec = async () => ok("");
  assert.deepEqual(await listPullRequests("q", "/repo"), []);
  host.exec = async () => fail();
  assert.deepEqual(await listPullRequests("q", "/repo"), []);
});

test("openUrl, readBranchStatus and worktree listing pass the platform and git arguments", async () => {
  const calls: Array<[string, string[], unknown]> = [];
  host.exec = async (command, args, options) => {
    calls.push([command, args, options]);
    return ok("");
  };
  await openUrl("https://x", "macos");
  await openUrl("https://x", "linux");
  await readBranchStatus("/repo", "build");
  await listRepositoryWorktrees("/repo/.git", "build");
  assert.deepEqual(calls[0], ["open", ["https://x"], { timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS }]);
  assert.deepEqual(calls[1], [
    "xdg-open",
    ["https://x"],
    { timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS },
  ]);
  assert.equal(calls[2]?.[0], "git");
  assert.deepEqual(calls[2]?.[1], [
    ...GIT_OPTIONS,
    "status",
    "--porcelain=v2",
    "--branch",
    "--untracked-files=no",
  ]);
  assert.deepEqual(calls[2]?.[2], {
    cwd: "/repo",
    on: "build",
    timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS,
  });
  assert.deepEqual(calls[3], [
    "git",
    [...GIT_OPTIONS, "--git-dir", "/repo/.git", "worktree", "list", "--porcelain"],
    { on: "build", timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS },
  ]);
});

test("concurrent worktree listings for one repository share a single exec", async () => {
  const calls: Array<[string, string[], unknown]> = [];
  const releases: Array<(result: ExecResult) => void> = [];
  host.exec = async (command, args, options) => {
    calls.push([command, args, options]);
    return await new Promise<ExecResult>((resolve) => {
      releases.push(resolve);
    });
  };
  const first = listRepositoryWorktrees("/repo/.git", null);
  const second = listRepositoryWorktrees("/repo/.git", null);
  const other = listRepositoryWorktrees("/other/.git", "build");
  assert.deepEqual(calls, [
    [
      "git",
      [...GIT_OPTIONS, "--git-dir", "/repo/.git", "worktree", "list", "--porcelain"],
      { on: null, timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS },
    ],
    [
      "git",
      [...GIT_OPTIONS, "--git-dir", "/other/.git", "worktree", "list", "--porcelain"],
      { on: "build", timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS },
    ],
  ]);
  for (const release of releases) release(ok("worktree /repo\n"));
  assert.deepEqual(await first, ok("worktree /repo\n"));
  assert.deepEqual(await second, ok("worktree /repo\n"));
  assert.deepEqual(await other, ok("worktree /repo\n"));

  const third = listRepositoryWorktrees("/repo/.git", null);
  assert.equal(calls.length, 3);
  releases[2]?.(ok("worktree /repo\n"));
  assert.deepEqual(await third, ok("worktree /repo\n"));
});
