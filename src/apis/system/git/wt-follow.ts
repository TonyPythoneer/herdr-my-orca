import { PANE__COMMAND_ID } from "../../../config/definitions/pane-commands.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { notify, panes, setShared, shared, spaces } from "herdr";
import { run } from "../../native/herdr/core-routing.js";

export { BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_INTERVAL_MS as FOLLOW_EVERY_MS } from "../../../config/system-settings/bottom-status-bar-policy.js";
export const FOLLOW_STATE_KEY = "wt-follow.moved";

export type Checkout = { top: string; gitdir: string; common: string; branch: string | null };
export type TabRef = { id: string; name?: string; named?: boolean };
export type SpaceRef = {
  id: string;
  folder: string;
  machine?: string | null;
  active?: boolean;
  tabs?: TabRef[];
  checkout?: Checkout | null;
};
export type PaneRow = {
  terminal: string | null;
  tab: string | null;
  app?: string | null;
  program?: { agent?: boolean; name?: string } | null;
};
export type Move = {
  terminal: string;
  app: string;
  to: string;
  branch: string | null;
  from: {
    space: string;
    folder: string;
    tab: string | null;
    active: boolean;
    tabName?: string | null;
    onlyTerminal: boolean;
  };
};
type GitResult = { code: number; stdout: string };
type GitExec = (command: string, args: string[]) => Promise<GitResult>;
type Cwds = Record<string, string | null | undefined>;
type CwdCheckouts = Record<string, Checkout | null | undefined>;
type Sleeper = { sleep(ms: number): Promise<void> };
type TargetSpace = { id: string };

export function parseForegroundCwd(stdout: string): string | null {
  const parsed: unknown = JSON.parse(stdout);
  const foreground =
    typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>).foreground
      : null;
  const cwd =
    typeof foreground === "object" && foreground !== null && !Array.isArray(foreground)
      ? (foreground as Record<string, unknown>).cwd
      : null;
  return (cwd ?? null) as string | null;
}

async function till(
  cx: Sleeper,
  ok: () => boolean,
  pollMs: number,
  waitMs: number,
): Promise<boolean> {
  for (let i = 0; i < waitMs / pollMs; i++) {
    if (ok()) return true;
    await cx.sleep(pollMs);
  }
  return ok();
}

async function ensureTargetSpace(
  move: Move,
  known: SpaceRef[],
  cx: Sleeper,
  pollMs: number,
  waitMs: number,
): Promise<{ target: TargetSpace; spareTab: string | null } | null> {
  const existing = known.find((s) => s.checkout?.top === move.to);
  if (existing) return { target: existing, spareTab: null };
  run(HERDR__COMMAND_ID.spaceNew, { folder: move.to, focus: false });
  await till(cx, () => (spaces() ?? []).some((s) => s.folder === move.to), pollMs, waitMs);
  const target = (spaces() ?? []).find((s) => s.folder === move.to);
  if (!target) return null;
  return { target, spareTab: (target.tabs ?? [])[0]?.id ?? null };
}

function landedTab(move: Move, target: TargetSpace): string | null {
  const tab = (panes() ?? []).find((p) => p.terminal === move.terminal)?.tab;
  const space = (spaces() ?? []).find((s) => s.id === target.id);
  return tab && (space?.tabs ?? []).some((t) => t.id === tab) ? tab : null;
}

async function moveTerminalInto(
  move: Move,
  target: TargetSpace,
  cx: Sleeper,
  pollMs: number,
  waitMs: number,
): Promise<string | null> {
  const source = (spaces() ?? []).find((s) => s.id === move.from.space);
  if (move.from.onlyTerminal && source)
    run(HERDR__COMMAND_ID.tabNew, { space: source.id, folder: source.folder, focus: false });
  run(HERDR__COMMAND_ID.spaceSelect, { id: target.id });
  await till(cx, () => (spaces() ?? []).find((s) => s.active)?.id === target.id, pollMs, waitMs);
  run(HERDR__COMMAND_ID.terminalPark, { terminal: move.terminal });
  await till(cx, () => !(panes() ?? []).some((p) => p.terminal === move.terminal), pollMs, waitMs);
  run(HERDR__COMMAND_ID.terminalKeep, { terminal: move.terminal, place: "tab" });
  const landed = () => landedTab(move, target);
  if (landed()) return landed();
  await till(cx, () => Boolean(landed()), pollMs, waitMs);
  return landed();
}

function finishMove(
  move: Move,
  tabId: string,
  spareTab: string | null,
  before: string | null,
): void {
  run(HERDR__COMMAND_ID.tabRename, { id: tabId, name: move.from.tabName || move.app });
  if (spareTab && spareTab !== tabId) run(PANE__COMMAND_ID.closeTab, { id: spareTab });
  setShared(FOLLOW_STATE_KEY, {
    ...((shared(FOLLOW_STATE_KEY) ?? {}) as Record<string, unknown>),
    [move.terminal]: move.to,
  });
  if (!move.from.active && before) run(HERDR__COMMAND_ID.spaceSelect, { id: before });
  notify({
    title: `${move.app} is in ${move.branch || move.to.split("/").pop()}`,
    body: `Its tab moved to ${move.to}.`,
    level: "success",
  });
}

export async function moveIntoWorktree(
  move: Move,
  known: SpaceRef[],
  cx: Sleeper,
  pollMs: number,
  waitMs: number,
): Promise<void> {
  const before = (spaces() ?? []).find((s) => s.active)?.id ?? null;
  const found = await ensureTargetSpace(move, known, cx, pollMs, waitMs);
  if (!found) return;
  const tabId = await moveTerminalInto(move, found.target, cx, pollMs, waitMs);
  if (!tabId) {
    notify({
      title: `${move.app} lost its pane`,
      body: "It is still running without one; keep it from the Agents list.",
      level: "error",
    });
    return;
  }
  finishMove(move, tabId, found.spareTab, before);
}

export function parseCheckout(out: string | null | undefined): Checkout | null {
  const lines = String(out ?? "")
    .trim()
    .split(/\r?\n/);
  if (lines.length < 3 || !lines[0]) return null;
  const [top, gitdir, common, branch] = lines;
  if (!gitdir) return null;
  return { top, gitdir, common: common || gitdir, branch: branch || null };
}

export const isLinked = (checkout: Checkout | null | undefined): checkout is Checkout =>
  Boolean(checkout?.top && checkout.gitdir !== checkout.common);

export async function readCheckout(folder: string, exec: GitExec): Promise<Checkout | null> {
  try {
    const result = await exec("git", [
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
    return result.code === 0 ? parseCheckout(result.stdout) : null;
  } catch {
    return null;
  }
}

function linkedCheckoutOf(pane: PaneRow, cwds: Cwds, cwdCheckouts: CwdCheckouts): Checkout | null {
  if (!pane.terminal || !pane.program?.agent) return null;
  const cwd = cwds[pane.terminal];
  const there = cwd ? cwdCheckouts[cwd] : null;
  return isLinked(there) ? there : null;
}

function ownSpaceOf(pane: PaneRow, workspaceSpaces: SpaceRef[]): SpaceRef | null {
  const space = workspaceSpaces.find((s) => (s.tabs ?? []).some((t) => t.id === pane.tab));
  return space && !space.machine ? space : null;
}

function moveFor(
  pane: PaneRow,
  terminal: string,
  there: Checkout,
  space: SpaceRef,
  paneRows: PaneRow[],
): Move {
  const tab = (space.tabs ?? []).find((t) => t.id === pane.tab);
  return {
    terminal,
    app: pane.program?.name || pane.app || "Agent",
    to: there.top,
    branch: there.branch,
    from: {
      space: space.id,
      folder: space.folder,
      tab: pane.tab,
      active: Boolean(space.active),
      tabName: tab?.named ? tab.name : null,
      onlyTerminal:
        paneRows.filter((p) => p.terminal && (space.tabs ?? []).some((t) => t.id === p.tab))
          .length === 1,
    },
  };
}

type PlanInput = {
  spaces: SpaceRef[];
  panes: PaneRow[];
  cwds: Cwds;
  cwdCheckouts: CwdCheckouts;
  moved: Record<string, unknown>;
};

function planPane(pane: PaneRow, input: PlanInput): Move | null {
  const there = linkedCheckoutOf(pane, input.cwds, input.cwdCheckouts);
  if (!there || !pane.terminal) return null;
  const space = ownSpaceOf(pane, input.spaces);
  if (!space) return null;
  const from = space.checkout;
  if (!from?.top || from.common !== there.common) return null;
  if (there.top === from.top) return null;
  if (input.moved[pane.terminal] === there.top) return null;
  return moveFor(pane, pane.terminal, there, space, input.panes);
}

export function planFollow({
  spaces: workspaceSpaces = [],
  panes: paneRows = [],
  cwds = {},
  cwdCheckouts = {},
  moved = {},
}: Partial<PlanInput>): Move | null {
  for (const pane of paneRows) {
    const move = planPane(pane, {
      spaces: workspaceSpaces,
      panes: paneRows,
      cwds,
      cwdCheckouts,
      moved,
    });
    if (move) return move;
  }
  return null;
}
