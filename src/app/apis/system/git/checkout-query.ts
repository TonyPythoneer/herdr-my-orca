import { exec, hc, type PaneInfo } from "herdr";
import { BOTTOM_STATUS_BAR__WORKTREE_CHECKOUT_CACHE_TTL_MS } from "@/settings/system-settings/bottom-status-bar-policy";
import {
  parseForegroundCwd,
  readCheckout as queryGitCheckout,
  type Checkout,
  type SpaceRef,
} from "@/app/apis/system/git/wt-follow";

export type CheckoutCache = Map<string, { at: number; value: Checkout | null }>;

export type AgentPane = { terminal: string; cwd?: string | null };

export const isAgentPane = (pane: PaneInfo): pane is PaneInfo & { terminal: string } =>
  Boolean(pane.terminal && pane.program?.agent);

export async function readCheckout(
  folder: string,
  cache: CheckoutCache | undefined,
): Promise<Checkout | null> {
  const hit = cache?.get(folder);
  if (hit && Date.now() - hit.at < BOTTOM_STATUS_BAR__WORKTREE_CHECKOUT_CACHE_TTL_MS)
    return hit.value;
  const value = await queryGitCheckout(folder, exec);
  cache?.set(folder, { at: Date.now(), value });
  return value;
}

export async function readAgentCwds(
  agentPanes: AgentPane[],
): Promise<Record<string, string | null>> {
  const cwds: Record<string, string | null> = {};
  for (const pane of agentPanes) {
    cwds[pane.terminal] = typeof pane.cwd === "string" && pane.cwd ? pane.cwd : null;
    if (cwds[pane.terminal]) continue;
    try {
      const r = await hc(["get", pane.terminal, "--json"]);
      if (r.code === 0) cwds[pane.terminal] = parseForegroundCwd(r.stdout);
    } catch {}
  }
  return cwds;
}

export async function withCheckouts<S extends SpaceRef>(
  snapshot: S[],
  checkouts: Map<string, Checkout | null>,
  read: (folder: string) => Promise<Checkout | null>,
): Promise<(S & { checkout: Checkout | null })[]> {
  const known: (S & { checkout: Checkout | null })[] = [];
  for (const space of snapshot) {
    if (!space.machine && !checkouts.has(space.folder))
      checkouts.set(space.folder, await read(space.folder));
    known.push({
      ...space,
      checkout: space.machine ? null : (checkouts.get(space.folder) ?? null),
    });
  }
  return known;
}
