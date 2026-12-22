import { exec, type ExecResult } from "herdr";
import { GIT_OPTIONS } from "@/app/apis/system/git/options";
import {
  SOURCE_CONTROL__NETWORK_GH_TIMEOUT_MS,
  SOURCE_CONTROL__NETWORK_GIT_TIMEOUT_MS,
} from "@/settings/system-settings/source-control";

export type CommandRoot = { root?: string | null; on?: string | null };
export type GitLocation = { cwd?: string; on?: string | null; timeout?: number };

const NETWORK_GIT_COMMANDS: ReadonlySet<string> = new Set([
  "push",
  "pull",
  "fetch",
  "clone",
  "ls-remote",
]);

const subcommandOf = (args: readonly string[]): string | undefined =>
  args.find((arg) => !arg.startsWith("-"));

export const gitCommandTimeoutMs = (args: readonly string[]): number | undefined =>
  NETWORK_GIT_COMMANDS.has(subcommandOf(args) ?? "")
    ? SOURCE_CONTROL__NETWORK_GIT_TIMEOUT_MS
    : undefined;

export const ghCommandTimeoutMs = (args: readonly string[]): number | undefined =>
  subcommandOf(args) === undefined ? undefined : SOURCE_CONTROL__NETWORK_GH_TIMEOUT_MS;

const withTimeout = (location: GitLocation, timeout: number | undefined): GitLocation =>
  location.timeout === undefined && timeout !== undefined ? { ...location, timeout } : location;

export const runGit = (args: string[], location: GitLocation): Promise<ExecResult> =>
  exec("git", [...GIT_OPTIONS, ...args], withTimeout(location, gitCommandTimeoutMs(args)));

export const gitIn =
  (target: CommandRoot) =>
  (args: string[]): Promise<ExecResult> =>
    runGit(args, { cwd: target.root as string, on: target.on });

export const runGh = (args: string[], location: GitLocation): Promise<ExecResult> =>
  exec("gh", args, withTimeout(location, ghCommandTimeoutMs(args)));

export const ghIn =
  (target: CommandRoot) =>
  (args: string[]): Promise<ExecResult> =>
    runGh(args, { cwd: target.root as string, on: target.on });
