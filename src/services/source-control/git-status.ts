import type { ExecResult } from "herdr";

const RANK: Record<string, number> = { D: 5, M: 4, A: 3, U: 3, R: 2, C: 1 };

export type StatusParse = {
  marks: Record<string, string>;
  folderMarks: Record<string, string>;
  ignored: Set<string>;
};

function trackedMark(xy: string): string {
  let best = "M",
    rank = 0;
  for (const char of xy) {
    if (char === " " || char === ".") continue;
    const letter = "DMARC".includes(char) ? char : "M";
    if (RANK[letter] > rank) {
      best = letter;
      rank = RANK[letter];
    }
  }
  return best;
}

function folderStatuses(marks: Record<string, string>): Record<string, string> {
  const folders: Record<string, string> = {};
  for (const [path, letter] of Object.entries(marks)) {
    if (letter === "!" || letter === "D") continue;
    let folder = "";
    for (const name of path.split("/").slice(0, -1)) {
      folder = folder ? `${folder}/${name}` : name;
      const current = folders[folder];
      if (!current || RANK[letter] > (RANK[current] ?? 1)) folders[folder] = letter;
    }
  }
  return folders;
}

export function parseStatus(
  stdout: string,
  base: string,
  root: string,
  limit: number,
): StatusParse {
  const marks: Record<string, string> = {},
    ignored = new Set<string>();
  const fields = stdout.split("\0").filter(Boolean);
  for (let i = 0; i < fields.length && i < limit; i++) {
    const entry = fields[i],
      xy = entry.slice(0, 2);
    const absolute = `${base}/${entry.slice(3).replace(/\/$/, "")}`;
    if (!absolute.startsWith(root + "/")) continue;
    const path = absolute.slice(root.length + 1);
    if (xy === "!!") {
      marks[path] = "!";
      ignored.add(path);
      continue;
    }
    if (xy === "??") {
      marks[path] = "U";
      continue;
    }
    marks[path] = trackedMark(xy);
    if (xy[0] === "R" || xy[0] === "C") i++;
  }
  return { marks, folderMarks: folderStatuses(marks), ignored };
}

export type ChangeEntry = {
  path: string;
  section: "conflicts" | "changes" | "staged";
  status: string;
  fresh: boolean;
  add: number;
  del: number;
  binary?: boolean;
  xy?: string;
};

type Stats = { add: number; del: number; binary?: boolean };
type Run = (args: string[]) => Promise<ExecResult>;
type Git = (args: string[], options: { cwd: string; on: string | null }) => Promise<ExecResult>;

function readNumstat(stdout: string): Record<string, Stats> {
  const stats: Record<string, Stats> = {};
  for (const entry of stdout.split("\0")) {
    const [added, deleted, ...parts] = entry.split("\t");
    if (!parts.length) continue;
    stats[parts.join("\t")] = {
      add: Number(added) || 0,
      del: Number(deleted) || 0,
      binary: added === "-",
    };
  }
  return stats;
}

const rowStatus = (letter: string): string => (letter === "A" || letter === "D" ? letter : "M");

function statusRows(
  entry: string,
  stagedStats: Record<string, Stats>,
  unstagedStats: Record<string, Stats>,
): ChangeEntry[] {
  const xy = entry.slice(0, 2),
    path = entry.slice(3);
  if (xy === "??") return [{ path, section: "changes", status: "U", fresh: true, add: 0, del: 0 }];
  if (xy.includes("U") || xy === "AA" || xy === "DD")
    return [{ path, section: "conflicts", status: "!", xy, fresh: false, add: 0, del: 0 }];
  const rows: ChangeEntry[] = [];
  if (xy[0] !== " " && xy[0] !== "?")
    rows.push({
      path,
      section: "staged",
      status: rowStatus(xy[0]),
      fresh: false,
      ...(stagedStats[path] ?? { add: 0, del: 0 }),
    });
  if (xy[1] !== " " && xy[1] !== "?")
    rows.push({
      path,
      section: "changes",
      status: rowStatus(xy[1]),
      fresh: false,
      ...(unstagedStats[path] ?? { add: 0, del: 0 }),
    });
  return rows;
}

export async function loadStatus(
  cwd: string,
  on: string | null,
  limit: number,
  git: Git,
  isCurrent: () => boolean,
): Promise<{ root: string | null; files: ChangeEntry[]; limited: boolean; stale?: boolean }> {
  const top = await git(["rev-parse", "--show-toplevel"], { cwd, on });
  if (top.code !== 0) return { root: null, files: [], limited: false };
  if (!isCurrent()) return { root: null, files: [], limited: false, stale: true };
  const root = top.stdout.trim();
  const run: Run = (args) => git(args, { cwd: root, on });
  const status = await run([
    "status",
    "--porcelain=v1",
    "-z",
    "--no-renames",
    "--untracked-files=all",
  ]);
  if (status.code !== 0) throw new Error(status.stderr);
  const staged = await run(["diff", "--cached", "--numstat", "-z", "--no-renames"]);
  const unstaged = await run(["diff", "--numstat", "-z", "--no-renames"]);
  if (staged.code !== 0) throw new Error(staged.stderr);
  if (unstaged.code !== 0) throw new Error(unstaged.stderr);
  const stagedStats = readNumstat(staged.stdout),
    unstagedStats = readNumstat(unstaged.stdout),
    entries = status.stdout.split("\0").filter(Boolean);
  return {
    root,
    files: entries
      .slice(0, limit)
      .flatMap((entry) => statusRows(entry, stagedStats, unstagedStats)),
    limited: entries.length > limit,
  };
}
