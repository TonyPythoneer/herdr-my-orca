import { afterEach, expect, test } from "vite-plus/test";
import {
  ghCommandTimeoutMs,
  gitCommandTimeoutMs,
  gitIn,
  ghIn,
} from "@/app/apis/system/git/commands";
import {
  SOURCE_CONTROL__NETWORK_GH_TIMEOUT_MS,
  SOURCE_CONTROL__NETWORK_GIT_TIMEOUT_MS,
} from "@/settings/system-settings/source-control";

type Host = typeof globalThis & {
  __herdrExec?: (
    command: string,
    args?: string[],
    options?: Record<string, unknown>,
  ) => Promise<{ code: number; stdout: string; stderr: string }>;
};

const host = globalThis as Host;

afterEach(() => {
  delete host.__herdrExec;
});

test.each([
  { args: ["push"], expected: SOURCE_CONTROL__NETWORK_GIT_TIMEOUT_MS },
  { args: ["push", "--force-with-lease"], expected: SOURCE_CONTROL__NETWORK_GIT_TIMEOUT_MS },
  { args: ["pull", "--rebase"], expected: SOURCE_CONTROL__NETWORK_GIT_TIMEOUT_MS },
  { args: ["fetch", "--prune"], expected: SOURCE_CONTROL__NETWORK_GIT_TIMEOUT_MS },
  {
    args: ["push", "--set-upstream", "origin", "HEAD"],
    expected: SOURCE_CONTROL__NETWORK_GIT_TIMEOUT_MS,
  },
  { args: ["status", "--porcelain"], expected: undefined },
  { args: ["rebase", "origin/main"], expected: undefined },
  { args: ["--literal-pathspecs", "add", "--", "a.ts"], expected: undefined },
  { args: ["commit", "-m", "x"], expected: undefined },
])("git $args timeout is $expected", ({ args, expected }) => {
  expect(gitCommandTimeoutMs(args)).toBe(expected);
});

test.each([
  { args: ["pr", "create", "--fill"], expected: SOURCE_CONTROL__NETWORK_GH_TIMEOUT_MS },
  { args: ["api", "repos/x/y"], expected: SOURCE_CONTROL__NETWORK_GH_TIMEOUT_MS },
  { args: ["--version"], expected: undefined },
  { args: [], expected: undefined },
])("gh $args timeout is $expected", ({ args, expected }) => {
  expect(ghCommandTimeoutMs(args)).toBe(expected);
});

test.each([
  {
    name: "git push",
    run: () => gitIn({ root: "/repo" })(["push"]),
    timeout: SOURCE_CONTROL__NETWORK_GIT_TIMEOUT_MS,
  },
  { name: "git status", run: () => gitIn({ root: "/repo" })(["status"]), timeout: undefined },
  {
    name: "gh pr create",
    run: () => ghIn({ root: "/repo" })(["pr", "create"]),
    timeout: SOURCE_CONTROL__NETWORK_GH_TIMEOUT_MS,
  },
])("$name passes its timeout to exec", async ({ run, timeout }) => {
  const seen: Array<Record<string, unknown> | undefined> = [];
  host.__herdrExec = async (_command, _args, options) => {
    seen.push(options);
    return { code: 0, stdout: "", stderr: "" };
  };
  await run();
  expect(seen[0]?.timeout).toBe(timeout);
  expect(seen[0]?.cwd).toBe("/repo");
});
