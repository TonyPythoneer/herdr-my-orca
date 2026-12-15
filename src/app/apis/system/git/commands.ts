import { exec, type ExecResult } from "herdr";
import { GIT_OPTIONS } from "@/app/apis/system/git/options";

export type CommandRoot = { root?: string | null; on?: string | null };
export type GitLocation = { cwd?: string; on?: string | null; timeout?: number };

export const runGit = (args: string[], location: GitLocation): Promise<ExecResult> =>
  exec("git", [...GIT_OPTIONS, ...args], location);

export const gitIn =
  (target: CommandRoot) =>
  (args: string[]): Promise<ExecResult> =>
    runGit(args, { cwd: target.root as string, on: target.on });

export const runGh = (args: string[], location: GitLocation): Promise<ExecResult> =>
  exec("gh", args, location);

export const ghIn =
  (target: CommandRoot) =>
  (args: string[]): Promise<ExecResult> =>
    runGh(args, { cwd: target.root as string, on: target.on });
