import { exec, type ExecResult } from "herdr";
import { runGit } from "@/app/apis/system/git/commands";
import {
  WORKTREE__ADD_TIMEOUT_MS,
  WORKTREE__ROOT_FOLDER,
} from "@/settings/system-settings/worktree-policy";

export const ROOT = (home: string): string => `${home}/${WORKTREE__ROOT_FOLDER}`;

export const tilde = (path: string, userHome: string): string => {
  const [p, h] = [path, userHome].map((s) => s.replace(/\\/g, "/"));
  return p.startsWith(h) ? `~${p.slice(h.length)}` : path;
};

export const slug = (branch: string): string =>
  branch.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");

const HOUR = 3600,
  DAY = 86400,
  DAYS_PER_MONTH = 30,
  MONTH_THRESHOLD_DAYS = 60;
export const ago = (s: number, now = Date.now()): string => {
  const d = now / 1000 - s;
  if (d < HOUR) return `${Math.max(1, Math.round(d / 60))}m`;
  if (d < DAY) return `${Math.round(d / HOUR)}h`;
  if (d < DAY * MONTH_THRESHOLD_DAYS) return `${Math.round(d / DAY)}d`;
  return `${Math.round(d / DAY / DAYS_PER_MONTH)}mo`;
};

export type TabRef = { id: string };
export type SpaceRef = {
  id?: string;
  folder?: string | null;
  machine?: string | null;
  name?: string;
  active?: boolean;
  tabs?: TabRef[];
};
export type PaneRef = { tab?: string | null; cwd?: string | null };
export type BranchRef = { branch: string; at?: number };
export type Checkout = { path: string; branch?: string | null; main?: boolean; at?: number };
export type BranchRow = { branch: string; at: number; current: boolean; held: string | null };

export function place(s: SpaceRef | null | undefined, all: PaneRef[] = []): string | null {
  if (!s) return null;
  const tabs = new Set<string | null | undefined>((s.tabs ?? []).map((c) => c.id));
  return all.find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder || null;
}

export const inside = (p: string, dir: string): boolean => p === dir || p.startsWith(dir + "/");

export function spaceOf(
  path: string,
  all: Checkout[],
  on: string | null | undefined,
  spaceList: SpaceRef[],
  paneList: PaneRef[],
): SpaceRef | undefined {
  return spaceList.find(
    (s) =>
      (s.machine ?? null) === (on ?? null) &&
      (() => {
        const at = place(s, paneList)?.replace(/\\/g, "/");
        if (!at || !inside(at, path)) return false;
        return !all.some(
          (c) => c.path !== path && c.path.length > path.length && inside(at, c.path),
        );
      })(),
  );
}

export function branchRows(
  refs: BranchRef[],
  checkoutList: Checkout[] = [],
  current: string | null = null,
): BranchRow[] {
  const held = new Map<string, string>();
  for (const c of checkoutList) if (c.branch && c.branch !== current) held.set(c.branch, c.path);
  return refs
    .map((r) => ({
      branch: r.branch,
      at: r.at ?? 0,
      current: r.branch === current,
      held: held.get(r.branch) ?? null,
    }))
    .sort((a, b) => Number(b.current) - Number(a.current) || b.at - a.at);
}

export function switchBlocker({
  agentWorking = false,
  statusKnown = true,
  dirtyCount = 0,
}: { agentWorking?: boolean; statusKnown?: boolean; dirtyCount?: number } = {}): string {
  if (agentWorking)
    return "An agent is working in this workspace. Switch branches after it finishes, or close its tab if it has stopped.";
  if (!statusKnown)
    return "Couldn't read this checkout's changes, so Git can't promise a safe switch.";
  if (dirtyCount > 0)
    return dirtyCount === 1
      ? "Commit or discard 1 changed file before switching branches."
      : `Commit or discard ${dirtyCount} changed files before switching branches.`;
  return "";
}

export type WorktreeRepo = {
  top: string;
  main: string;
  common: string;
  name: string;
  linked: boolean;
};
export type WorktreeCheckout = Checkout & { main: boolean; at: number };
type GitResult = { ok: boolean; out: string; err: string };

export const BRANCH_REF_ARGS = [
  "for-each-ref",
  "--format=%(refname:short)%09%(committerdate:unix)",
  "refs/heads",
];

export async function checkouts(
  repo: WorktreeRepo,
  on: string | null,
): Promise<WorktreeCheckout[]> {
  const list = await git(repo.main, ["worktree", "list", "--porcelain"], on);
  if (!list.ok) return [];
  const refs = await git(repo.main, BRANCH_REF_ARGS, on);
  const when = new Map<string, number>(
    refs.out
      .split("\n")
      .map((l) => l.split("\t"))
      .map(([b, at]): [string, number] => [b, Number(at) || 0]),
  );
  const out: WorktreeCheckout[] = [];
  for (const block of list.out.split(/\n\n+/)) {
    const lines = block.split("\n");
    const path = lines.find((l) => l.startsWith("worktree "))?.slice(9);
    if (!path || lines.some((l) => l === "bare" || l.startsWith("prunable"))) continue;
    const branch =
      lines
        .find((l) => l.startsWith("branch "))
        ?.slice(7)
        .replace(/^refs\/heads\//, "") ?? null;
    out.push({ path, branch, main: out.length === 0, at: branch ? (when.get(branch) ?? 0) : 0 });
  }
  return out.sort((a, b) => Number(b.main) - Number(a.main) || b.at - a.at);
}

export async function git(
  cwd: string,
  args: string[],
  on: string | null,
  timeout?: number,
): Promise<GitResult> {
  const r = await runGit(args, { cwd, on, ...(timeout === undefined ? {} : { timeout }) });
  return {
    ok: r.code === 0,
    out: (r.stdout ?? "").trim(),
    err: (r.stderr ?? r.stdout ?? "").trim(),
  };
}

export async function remoteHome(on: string): Promise<string> {
  let result: ExecResult | undefined;

  try {
    result = await exec("sh", ["-c", 'printf %s "$HOME"'], { on });
  } catch {}
  if (!result || result.code !== 0 || !result.stdout.trim())
    result = await exec("powershell.exe", ["-NoProfile", "-Command", "[Console]::Write($HOME)"], {
      on,
    });
  if (result.code !== 0 || !result.stdout.trim())
    throw new Error("Could not find the remote home folder.");
  return result.stdout.trim().replace(/\\/g, "/");
}

export async function repoOf(folder: string, on: string | null): Promise<WorktreeRepo | null> {
  const top = await git(folder, ["rev-parse", "--show-toplevel"], on);
  const common = await git(folder, ["rev-parse", "--path-format=absolute", "--git-common-dir"], on);
  if (!top.ok || !common.ok) return null;
  const main = common.out.endsWith("/.git") ? common.out.slice(0, -5) : common.out;
  return {
    top: top.out,
    main,
    common: common.out,
    name: main.split("/").pop() ?? "",
    linked: main !== top.out,
  };
}

export function branchNameError(branch: string): string | null {
  if (!branch) return "Type a branch name.";
  if (branch.startsWith("-")) return "Branch names cannot start with -.";
  if (!slug(branch)) return "Branch name must contain a letter or number.";
  return null;
}

export function worktreeAddArgs(branchExists: boolean, branch: string, path: string): string[] {
  return branchExists
    ? ["worktree", "add", path, branch]
    : ["worktree", "add", "-b", branch, path, "HEAD"];
}

export async function addWorktree(
  repoTop: string,
  repoMain: string,
  branch: string,
  path: string,
  on: string | null,
): Promise<string> {
  const exists = (
    await git(repoMain, ["show-ref", "--verify", "--quiet", `refs/heads/${branch}`], on)
  ).ok;
  const r = await git(repoTop, worktreeAddArgs(exists, branch, path), on, WORKTREE__ADD_TIMEOUT_MS);
  return r.ok ? "" : r.err || "git worktree add failed.";
}

export async function createCheckout(
  repo: WorktreeRepo,
  branch: string,
  userHome: string,
  on: string | null,
): Promise<{ path: string; error: string }> {
  const invalid = branchNameError(branch);
  if (invalid) return { path: "", error: invalid };
  const path = `${ROOT(userHome)}/${repo.name}/${slug(branch)}`;
  return { path, error: await addWorktree(repo.top, repo.main, branch, path, on) };
}

export async function loadBranchState(
  folder: string,
  repoMain: string,
  on: string | null,
  knownCheckouts: readonly Checkout[],
): Promise<{ current: string | null; branches: BranchRow[] }> {
  const head = await git(folder, ["symbolic-ref", "--quiet", "--short", "HEAD"], on);
  const refs = await git(repoMain, BRANCH_REF_ARGS, on);
  const list =
    refs.ok && refs.out
      ? refs.out
          .split("\n")
          .map((line) => line.split("\t"))
          .map(([branch, at]) => ({ branch, at: Number(at) || 0 }))
      : [];
  const current = head.ok ? head.out : null;
  return { current, branches: branchRows(list, [...knownCheckouts], current) };
}

export async function switchBlockerFor(
  folder: string,
  on: string | null,
  agentWorking: boolean,
): Promise<string> {
  const status = await git(folder, ["status", "--porcelain"], on);
  const dirtyCount = status.ok ? status.out.split("\n").filter(Boolean).length : 0;
  return switchBlocker({ agentWorking, statusKnown: status.ok, dirtyCount });
}

export async function switchToBranch(
  folder: string,
  branch: string,
  on: string | null,
): Promise<string> {
  const r = await git(folder, ["switch", branch], on);
  return r.ok ? "" : r.err || "git switch failed.";
}
