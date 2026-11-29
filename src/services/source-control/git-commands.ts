import { exec, type ExecResult } from "herdr";
import { GIT_OPTIONS } from "./git-options.js";

export type CommandRoot = { root: string | null; on?: string | null };

export const gitIn =
  (target: CommandRoot) =>
  (args: string[]): Promise<ExecResult> =>
    exec("git", [...GIT_OPTIONS, ...args], { cwd: target.root as string, on: target.on });

export const ghIn =
  (target: CommandRoot) =>
  (args: string[]): Promise<ExecResult> =>
    exec("gh", args, { cwd: target.root as string, on: target.on });
