import { exec, hc, type PaneInfo } from "herdr";
import { STATUS_BAR__WORKTREE_CHECKOUT_CACHE_TTL_MS } from "../../config/system-settings/status-bar.js";
import { isRecord } from "../usage/usage.js";
import { parseCheckout, type Checkout, type SpaceRef } from "./wt-follow.js";

export type CheckoutCache = Map<string, { at: number; value: Checkout | null }>;

export type AgentPane = { terminal: string; cwd?: string | null };

export const isAgentPane = (pane: PaneInfo): pane is PaneInfo & { terminal: string } =>
  Boolean(pane.terminal && pane.program?.agent);

export async function readCheckout(
  folder: string,
  cache: CheckoutCache | undefined,
): Promise<Checkout | null> {
  const hit = cache?.get(folder);
  if (hit && Date.now() - hit.at < STATUS_BAR__WORKTREE_CHECKOUT_CACHE_TTL_MS) return hit.value;
  let value: Checkout | null = null;
  try {
    const r = await exec("git", [
      "-C",
      folder,
      "rev-parse",
      "--path-format=absolute",
      "--show-toplevel",
      "--git-dir",
      "--git-common-dir",
      "--abbrev-ref",
      "HEAD",
    ]);
    if (r.code === 0) value = parseCheckout(r.stdout);
  } catch {}
  cache?.set(folder, { at: Date.now(), value });
  return value;
}

function foregroundCwd(stdout: string): string | null {
  const parsed: unknown = JSON.parse(stdout);
  const foreground = isRecord(parsed) ? parsed.foreground : undefined;
  const cwd = isRecord(foreground) ? foreground.cwd : undefined;
  return (cwd ?? null) as string | null;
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
      if (r.code === 0) cwds[pane.terminal] = foregroundCwd(r.stdout);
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
