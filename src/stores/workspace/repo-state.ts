import {
  checkouts,
  repoOf,
  type WorktreeCheckout,
  type WorktreeRepo,
} from "../../services/worktrees/helpers.js";
import { inspectRemoval, type WorktreeRemoval } from "../../services/worktrees/remove.js";

export type WorktreeRepoState = {
  repo: WorktreeRepo | null;
  list?: WorktreeCheckout[];
  removal?: WorktreeRemoval | string;
};

export async function loadWorktreeRepoState(
  folder: string,
  on: string | null,
  mode: { opening: boolean; switching: boolean; removing: boolean },
): Promise<WorktreeRepoState> {
  const repo = await repoOf(folder, on);
  if (!repo) return { repo };
  const state: WorktreeRepoState = { repo };
  if (mode.opening || mode.switching) state.list = await checkouts(repo, on);
  if (mode.removing) state.removal = await inspectRemoval(repo, on);
  return state;
}
