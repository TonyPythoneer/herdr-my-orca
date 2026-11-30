import { exec } from "herdr";

                                              
const FORK_TAB_FALLBACK_NAME = "Session Fork";
async function forkTabName(cwd) {
	if (!cwd) return FORK_TAB_FALLBACK_NAME;
	if ((await exec("git", ["rev-parse", "--show-toplevel"], { cwd }).catch(() => null))?.code !== 0) return FORK_TAB_FALLBACK_NAME;
	const branchRes = await exec("git", ["branch", "--show-current"], { cwd }).catch(() => null);
	return `Fork: ${(branchRes?.code === 0 ? branchRes.stdout.trim() : "main") || "session"}-fork`;
}

export { forkTabName };
