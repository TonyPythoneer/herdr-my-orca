import { exec } from "herdr";

const FORK_TAB_FALLBACK_NAME = "Session Fork";

export async function forkTabName(cwd: string | null | undefined): Promise<string> {
  if (!cwd) return FORK_TAB_FALLBACK_NAME;

  const gitTop = await exec("git", ["rev-parse", "--show-toplevel"], { cwd }).catch(() => null);
  if (gitTop?.code !== 0) return FORK_TAB_FALLBACK_NAME;
  const branchRes = await exec("git", ["branch", "--show-current"], { cwd }).catch(() => null);
  const currentBranch = branchRes?.code === 0 ? branchRes.stdout.trim() : "main";
  return `Fork: ${currentBranch || "session"}-fork`;
}
