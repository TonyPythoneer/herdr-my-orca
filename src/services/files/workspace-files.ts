import { GIT_READ_OPTIONS } from "../source-control/git-options.js";
import { exec } from "herdr";
import { parseStatus } from "../source-control/git-status.js";

const normalizeSlashes = (path: string): string => path.replace(/\\/g, "/").replace(/\/+$/, "");

export async function readGitDecorations(
  cwd: string,
  on: string | null,
  root: string,
  limit: number,
): Promise<{ decorations: ReturnType<typeof parseStatus>; git: boolean }> {
  const top = await exec("git", [...GIT_READ_OPTIONS, "rev-parse", "--show-toplevel"], {
    cwd,
    on,
  }).catch(() => null);
  const base = top?.stdout.trim() ? normalizeSlashes(top.stdout.trim()) : "";
  let stdout = "";
  if (top?.code === 0) {
    const status = await exec(
      "git",
      [
        ...GIT_READ_OPTIONS,
        "status",
        "--porcelain=v1",
        "-z",
        "--untracked-files=all",
        "--ignored=matching",
      ],
      { cwd, on },
    ).catch(() => null);
    if (status?.code === 0) stdout = status.stdout;
  }
  return {
    decorations: parseStatus(stdout, base, normalizeSlashes(root), limit),
    git: top?.code === 0,
  };
}

export async function listWorkspacePaths(
  root: string,
  on: string | null,
  git: boolean,
): Promise<string[]> {
  let paths: string[] = [];
  if (git) {
    const tracked = await exec("git", [...GIT_READ_OPTIONS, "ls-files", "-z", "-c", "-o"], {
      cwd: root,
      on,
    }).catch(() => null);
    if (tracked?.code === 0) paths = tracked.stdout.split("\0");
  }
  if (!paths.length) {
    const listed = await exec("rg", ["--files", "--hidden", "--no-ignore", "--null"], {
      cwd: root,
      on,
    }).catch(() => null);
    if (listed?.stdout) paths = listed.stdout.split("\0").map((p) => p.replace(/^\.\//, ""));
  }
  return paths;
}

export async function searchWorkspaceText(
  args: string[],
  cwd: string,
  on: string | null,
): Promise<string> {
  const result = await exec("rg", ["--vimgrep", "--null", ...args], { cwd, on });
  if (result.code === 1) return "";
  if (result.code !== 0) throw new Error(result.stderr.trim() || "Could not search the workspace.");
  return result.stdout || "";
}

export const copyFileToClipboard = (path: string): Promise<unknown> =>
  exec("osascript", [
    "-e",
    "on run argv\nset the clipboard to (POSIX file (item 1 of argv))\nend run",
    path,
  ]).catch(() => {});
