import { runGit } from "@/app/apis/system/git/commands";

const FORK_TAB_DEFAULT_NAME = "Session Fork";

export async function forkTabName(cwd: string | null | undefined): Promise<string> {
  if (!cwd) return FORK_TAB_DEFAULT_NAME;

  const gitTop = await runGit(["rev-parse", "--show-toplevel"], { cwd }).catch(() => null);
  if (gitTop?.code !== 0) return FORK_TAB_DEFAULT_NAME;
  const branchRes = await runGit(["branch", "--show-current"], { cwd }).catch(() => null);
  const currentBranch = branchRes?.code === 0 ? branchRes.stdout.trim() : "main";
  return `Fork: ${currentBranch || "session"}-fork`;
}
