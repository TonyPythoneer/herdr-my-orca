import { stored } from "../../stores/workspace/persistence.js";

type Visibility = "shown" | "dismissed";

const KEY = "projects.discovered-worktrees.v1";

export function discoveredVisibility(repo: string): Visibility | undefined {
  return stored<Record<string, Visibility>>(KEY, {})[repo];
}

export function setDiscoveredVisibility(repo: string, visibility: Visibility | undefined): void {
  const next = { ...stored<Record<string, Visibility>>(KEY, {}) };
  if (visibility) next[repo] = visibility;
  else delete next[repo];
  localStorage.setItem(KEY, JSON.stringify(next));
}
