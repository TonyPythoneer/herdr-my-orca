import { PANE__COMMAND_ID } from "../../../config/definitions/pane-commands.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { notify, panes, setShared, shared, spaces } from "herdr";
import { run } from "./core-routing.js";
import {
  BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_POLL_INTERVAL_MS,
  BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS,
} from "../../../config/system-settings/bottom-status-bar-policy.js";
import {
  FOLLOW_STATE_KEY,
  type Checkout,
  type Move,
  type SpaceRef,
} from "../../system/git/wt-follow.js";

export type Cx = {
  notify(): void;
  sleep(ms: number): Promise<void>;
  spawn(job: (cx: Cx) => unknown): unknown;
  timer: { every(ms: number, fn: (cx: Cx) => unknown): unknown };
};

export type KnownSpace = SpaceRef & { checkout: Checkout | null };

export type TargetSpace = { id: string };

export function movedState(): Record<string, unknown> {
  return (shared(FOLLOW_STATE_KEY) ?? {}) as Record<string, unknown>;
}

export async function till(
  cx: Cx,
  ok: () => boolean,
  ms = BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS,
): Promise<boolean> {
  for (let i = 0; i < ms / BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_POLL_INTERVAL_MS; i++) {
    if (ok()) return true;
    await cx.sleep(BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_POLL_INTERVAL_MS);
  }
  return ok();
}

export async function ensureTargetSpace(
  move: Move,
  known: KnownSpace[],
  cx: Cx,
): Promise<{ target: TargetSpace; spareTab: string | null } | null> {
  const existing = known.find((s) => s.checkout?.top === move.to);
  if (existing) return { target: existing, spareTab: null };
  run(HERDR__COMMAND_ID.spaceNew, { folder: move.to, focus: false });
  await till(cx, () => (spaces() ?? []).some((s) => s.folder === move.to));
  const target = (spaces() ?? []).find((s) => s.folder === move.to);
  if (!target) return null;
  return { target, spareTab: (target.tabs ?? [])[0]?.id ?? null };
}

function landedTab(move: Move, target: TargetSpace): string | null {
  const tab = (panes() ?? []).find((p) => p.terminal === move.terminal)?.tab;
  const space = (spaces() ?? []).find((s) => s.id === target.id);
  return tab && (space?.tabs ?? []).some((t) => t.id === tab) ? tab : null;
}

export async function moveTerminalInto(
  move: Move,
  target: TargetSpace,
  cx: Cx,
): Promise<string | null> {
  const source = (spaces() ?? []).find((s) => s.id === move.from.space);
  if (move.from.onlyTerminal && source)
    run(HERDR__COMMAND_ID.tabNew, { space: source.id, folder: source.folder, focus: false });
  run(HERDR__COMMAND_ID.spaceSelect, { id: target.id });
  await till(cx, () => (spaces() ?? []).find((s) => s.active)?.id === target.id);
  run(HERDR__COMMAND_ID.terminalPark, { terminal: move.terminal });
  await till(cx, () => !(panes() ?? []).some((p) => p.terminal === move.terminal));
  run(HERDR__COMMAND_ID.terminalKeep, { terminal: move.terminal, place: "tab" });
  const landed = () => landedTab(move, target);
  if (landed()) return landed();
  await till(cx, () => Boolean(landed()));
  return landed();
}

export function finishMove(
  move: Move,
  tabId: string,
  spareTab: string | null,
  before: string | null,
): void {
  run(HERDR__COMMAND_ID.tabRename, { id: tabId, name: move.from.tabName || move.app });
  if (spareTab && spareTab !== tabId) run(PANE__COMMAND_ID.closeTab, { id: spareTab });
  setShared(FOLLOW_STATE_KEY, { ...movedState(), [move.terminal]: move.to });
  if (!move.from.active && before) run(HERDR__COMMAND_ID.spaceSelect, { id: before });
  notify({
    title: `${move.app} is in ${move.branch || move.to.split("/").pop()}`,
    body: `Its tab moved to ${move.to}.`,
    level: "success",
  });
}
