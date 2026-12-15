import { exec } from "herdr";
import { avatarUrlFor, parseRemote, type RemoteRepo } from "@/app/models/project";
import { base, parseWorktreeList, type GitInfo } from "@/app/services/worktrees/worktree-plan";
import { PROJECTS__GIT_CHECK_TIMEOUT_MS } from "@/settings/system-settings/projects-policy";

export type ReviewChecksStatus =
  | "success"
  | "failure"
  | "pending"
  | "neutral"
  | "none"
  | "unavailable";
export type Review = {
  number: number;
  title?: string | null;
  state: string;
  url?: string;
  checksStatus?: ReviewChecksStatus;
};

export type RemoteIdentity = { baseRepo: string | null; head: string | null; owner: string | null };
export type GitIdentity = { topDir: string; commonDir: string; name: string };
export type PullRequest = {
  number?: number;
  title?: string | null;
  state?: string;
  merged_at?: string | null;
  draft?: boolean;
  html_url?: string;
  head?: { repo?: { owner?: { login?: string } | null } | null; user?: { login?: string } | null };
  user?: { login?: string } | null;
};

async function readGitIdentity(cwd: string, on: string | null): Promise<GitIdentity> {
  const paths = await exec("git", ["rev-parse", "--show-toplevel", "--git-common-dir"], {
    cwd,
    on,
    timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS,
  });
  const [topDir = "", reported = ""] = paths.stdout.trim().split("\n");
  if (paths.code !== 0 || !topDir || !reported) throw new Error("Incomplete git identity");
  const commonDir = reported.startsWith("/")
    ? reported
    : new URL(reported, `file://${cwd.replace(/\/+$/, "")}/`).pathname;
  const name = commonDir.endsWith("/.git")
    ? base(commonDir.slice(0, -5))
    : base(commonDir).replace(/\.git$/, "");
  return { topDir, commonDir, name };
}

async function forkParent(
  origin: RemoteRepo,
  cwd: string,
): Promise<{ owner: string; repo: string } | null> {
  const q = await exec(
    "gh",
    ["repo", "view", `${origin.owner}/${origin.repo}`, "--json", "isFork,parent"],
    { cwd, timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS },
  ).catch(() => null);
  if (q?.code !== 0) return null;
  const d = JSON.parse(q.stdout);
  const owner = d?.parent?.owner?.login;
  const repo = d?.parent?.name;
  return d?.isFork && owner && repo ? { owner, repo } : null;
}

async function fillRemoteIdentity(
  found: RemoteIdentity,
  cwd: string,
  on: string | null,
): Promise<void> {
  const remotes = await readRemotes(cwd, on);
  const o = parseRemote(remotes.get("origin"));
  if (!o) return;
  found.head = o.owner;
  const u = parseRemote(remotes.get("upstream"));
  found.baseRepo = `${(u ?? o).owner}/${(u ?? o).repo}`;
  let slug = u && !(u.owner === o.owner && u.repo === o.repo) ? u : null;

  const parent = !slug && !on ? await forkParent(o, cwd) : null;
  if (parent) {
    slug = { host: o.host, owner: parent.owner, repo: parent.repo };

    found.baseRepo = `${parent.owner}/${parent.repo}`;
  }
  found.owner = avatarOwner(o, slug);
}

function avatarOwner(origin: RemoteRepo, slug: RemoteRepo | null): string | null {
  return avatarUrlFor(slug && slug.repo !== origin.repo ? origin : (slug ?? origin));
}

export function parseRemotes(stdout: string): Map<string, string> {
  const urls = new Map<string, string>();
  for (const line of stdout.split("\n")) {
    const [name, url] = line.split("\t");
    if (!name || !url?.endsWith("(fetch)")) continue;
    urls.set(name, url.replace(/\s+\(fetch\)$/, ""));
  }
  return urls;
}

async function readRemotes(cwd: string, on: string | null): Promise<Map<string, string>> {
  const list = await exec("git", ["remote", "-v"], {
    cwd,
    on,
    timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS,
  }).catch(() => null);
  return list?.code === 0 ? parseRemotes(list.stdout) : new Map<string, string>();
}

async function readRemoteIdentity(cwd: string, on: string | null): Promise<RemoteIdentity> {
  const found: RemoteIdentity = { baseRepo: null, head: null, owner: null };
  try {
    await fillRemoteIdentity(found, cwd, on);
  } catch {}
  return found;
}

function branchOf(status: string): string | null {
  let branch = null;
  for (const line of status.split("\n")) {
    if (line.startsWith("# branch.head ")) branch = line.slice(14);
  }
  return branch;
}

export async function readGitInfo(
  status: string,
  cwd: string,
  on: string | null,
): Promise<{ info: GitInfo; commonDir: string }> {
  const { topDir, commonDir, name } = await readGitIdentity(cwd, on);
  const { baseRepo, head, owner } = await readRemoteIdentity(cwd, on);
  const info: GitInfo = {
    name,
    top: topDir,
    branch: branchOf(status),
    owner,
    base: baseRepo,
    head,
    repo: JSON.stringify([on, commonDir]),
    linked: commonDir !== `${topDir}/.git`,
  };

  const wt = await exec("git", ["worktree", "list", "--porcelain"], {
    cwd,
    on,
    timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS,
  });
  if (wt.code !== 0) throw new Error("Couldn't list git worktrees");
  info.worktrees = parseWorktreeList(wt.stdout);
  return { info, commonDir };
}

function pullRequestState(pr: PullRequest): string {
  if (pr.merged_at) return "merged";
  if (pr.draft) return "draft";
  return String(pr.state ?? "").toLowerCase();
}

export function reviewFromPullRequests(list: PullRequest[], head: string): Review | null {
  const mine = list.filter((p) => {
    const o = String(
      p.head?.repo?.owner?.login ?? p.head?.user?.login ?? p.user?.login ?? "",
    ).toLowerCase();
    return o === String(head).toLowerCase();
  });
  const first = mine.find((p) => String(p.state ?? "").toLowerCase() === "open") ?? mine[0];
  if (!first?.number) return null;
  const review: Review = {
    number: first.number,
    title: first.title,
    state: pullRequestState(first),
  };

  if (first.html_url) review.url = first.html_url;
  return review;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkRollupFromResponse(response: unknown): { value: unknown } | null {
  if (!isRecord(response) || !isRecord(response.data)) return null;
  if (!isRecord(response.data.repository)) return null;
  if (!isRecord(response.data.repository.pullRequest)) return null;
  const pullRequest = response.data.repository.pullRequest;
  return "statusCheckRollup" in pullRequest ? { value: pullRequest.statusCheckRollup } : null;
}

const CHECK_STATUS_BY_GITHUB_STATE: Record<string, ReviewChecksStatus> = {
  success: "success",
  failure: "failure",
  error: "failure",
  pending: "pending",
  expected: "pending",
};

export function reviewChecksStatusFromResponse(response: unknown): ReviewChecksStatus {
  const rollup = checkRollupFromResponse(response);
  if (!rollup) return "unavailable";
  if (rollup.value === null) return "none";
  const value = isRecord(rollup.value) ? rollup.value.state : null;
  return typeof value === "string"
    ? (CHECK_STATUS_BY_GITHUB_STATE[value.toLowerCase()] ?? "unavailable")
    : "unavailable";
}

export async function readPullRequestChecks(
  repository: string,
  number: number,
  cwd: string | undefined,
): Promise<ReviewChecksStatus> {
  const [owner, name, ...extra] = repository.split("/");
  if (!owner || !name || extra.length > 0) return "unavailable";

  const query =
    "query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){statusCheckRollup{state}}}}";
  const result = await exec(
    "gh",
    [
      "api",
      "graphql",
      "-f",
      `query=${query}`,
      "-F",
      `owner=${owner}`,
      "-F",
      `name=${name}`,
      "-F",
      `number=${number}`,
    ],
    { cwd, timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS },
  ).catch(() => null);
  if (!result || result.code !== 0) return "unavailable";

  try {
    const response: unknown = JSON.parse(result.stdout || "null");
    return reviewChecksStatusFromResponse(response);
  } catch {
    return "unavailable";
  }
}

export async function isFolderMissing(folder: string): Promise<boolean> {
  const result = await exec("test", ["-d", folder], {
    timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS,
  }).catch(() => null);
  return result ? result.code !== 0 : false;
}

export const readBranchStatus = (cwd: string | undefined, on: string | null) =>
  exec(
    "git",
    [
      "--no-optional-locks",
      "-c",
      "core.fsmonitor=false",
      "status",
      "--porcelain=v2",
      "--branch",
      "--untracked-files=no",
    ],
    { cwd, on, timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS },
  );

const worktreeListFlights = new Map<string, ReturnType<typeof exec>>();

export const listRepositoryWorktrees = (gitDir: string, on: string | null) => {
  const flightKey = JSON.stringify([on, gitDir]);
  const existing = worktreeListFlights.get(flightKey);
  if (existing) return existing;
  const flight = exec("git", ["--git-dir", gitDir, "worktree", "list", "--porcelain"], {
    on,
    timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS,
  }).finally(() => {
    if (worktreeListFlights.get(flightKey) === flight) worktreeListFlights.delete(flightKey);
  });
  worktreeListFlights.set(flightKey, flight);
  return flight;
};

export async function listPullRequests(
  query: string,
  cwd: string | undefined,
): Promise<PullRequest[]> {
  const result = await exec("gh", ["api", query], { cwd, timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS });
  return (result.code === 0 ? JSON.parse(result.stdout || "[]") : []) as PullRequest[];
}

export const openUrl = (url: string, platform: string | undefined) =>
  exec(platform === "macos" ? "open" : "xdg-open", [url], {
    timeout: PROJECTS__GIT_CHECK_TIMEOUT_MS,
  });
