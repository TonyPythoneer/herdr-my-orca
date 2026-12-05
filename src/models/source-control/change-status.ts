import type { Run } from "../../services/source-control/create-pr.js";

export type Section = "conflicts" | "changes" | "staged";
export type Resolution = "mark_resolved" | "keep_file" | "keep_deletion";
export type Stats = { add: number; del: number; binary?: boolean };

export type Entry = {
  path: string;
  section: Section;
  status: string;
  fresh: boolean;
  add: number;
  del: number;
  binary?: boolean;
  xy?: string;
};

export const isKeepDeletion = (resolution: Resolution): boolean => resolution === "keep_deletion";

export function conflictResolutions(xy: string | undefined): Resolution[] {
  if (xy === "DD") return ["keep_deletion"];
  if (xy === "DU" || xy === "UD") return ["keep_file", "keep_deletion"];
  return ["mark_resolved"];
}

export function parseNumstat(stdout: string): Record<string, Stats> {
  const stats: Record<string, Stats> = {};
  for (const entry of stdout.split("\0")) {
    const [a, d, ...parts] = entry.split("\t");
    if (!parts.length) continue;
    stats[parts.join("\t")] = { add: Number(a) || 0, del: Number(d) || 0, binary: a === "-" };
  }
  return stats;
}

export async function readNumstat(git: Run, args: string[]): Promise<Record<string, Stats>> {
  const r = await git(args);
  if (r.code !== 0) throw new Error(r.stderr);
  return parseNumstat(r.stdout);
}

const rowStatus = (letter: string): string => (letter === "A" || letter === "D" ? letter : "M");

export function statusSections(xy: string): Section[] {
  if (xy === "??") return ["changes"];
  if (xy.includes("U") || xy === "AA" || xy === "DD") return ["conflicts"];
  const sections: Section[] = [];
  if (xy[0] !== " " && xy[0] !== "?") sections.push("staged");
  if (xy[1] !== " " && xy[1] !== "?") sections.push("changes");
  return sections;
}

export function statusRows(
  entry: string,
  stagedStats: Record<string, Stats>,
  unstagedStats: Record<string, Stats>,
): Entry[] {
  const xy = entry.slice(0, 2),
    path = entry.slice(3);
  if (xy === "??") return [{ path, section: "changes", status: "U", fresh: true, add: 0, del: 0 }];
  return statusSections(xy).map((section) => {
    if (section === "conflicts")
      return { path, section, status: "!", xy, fresh: false, add: 0, del: 0 };
    const staged = section === "staged";
    return {
      path,
      section,
      status: rowStatus(xy[staged ? 0 : 1]),
      fresh: false,
      ...((staged ? stagedStats : unstagedStats)[path] ?? { add: 0, del: 0 }),
    };
  });
}
