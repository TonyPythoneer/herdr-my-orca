import { checking, notify, panes, spaces } from "herdr";
import {
  isAgentPane,
  readAgentCwds,
  readCheckout,
  withCheckouts,
  type AgentPane,
  type CheckoutCache,
} from "../../services/worktrees/checkout-query.js";
import {
  ensureTargetSpace,
  finishMove,
  moveTerminalInto,
  movedState,
  type Cx,
  type KnownSpace,
} from "../../services/worktrees/follow-terminal.js";
import {
  FOLLOW_EVERY_MS,
  planFollow,
  type Checkout,
  type Move,
  type SpaceRef,
} from "../../services/worktrees/wt-follow.js";

const isPresent = (value: string | null): value is string => Boolean(value);

export class WorktreeFollow {
  busy = false;
  checkouts: CheckoutCache | undefined;

  start(cx: Cx): void {
    if (checking()) return;
    this.busy = false;
    this.checkouts = new Map();
    cx.timer.every(FOLLOW_EVERY_MS, (tickCx) => this.tick(tickCx));
  }

  checkout(folder: string): Promise<Checkout | null> {
    return readCheckout(folder, this.checkouts);
  }

  agentCwds(agentPanes: AgentPane[]): Promise<Record<string, string | null>> {
    return readAgentCwds(agentPanes);
  }

  knownSpaces<S extends SpaceRef>(
    snapshot: S[],
    checkouts = new Map<string, Checkout | null>(),
  ): Promise<(S & { checkout: Checkout | null })[]> {
    return withCheckouts(snapshot, checkouts, (folder) => this.checkout(folder));
  }

  tick(cx: Cx): void {
    if (this.busy) return;
    const agentPanes = (panes() ?? []).filter(isAgentPane);
    if (!agentPanes.length) return;
    this.busy = true;
    cx.spawn(async (jobCx) => {
      try {
        const cwds = await this.agentCwds(agentPanes);
        const checkouts = new Map<string, Checkout | null>();
        for (const cwd of new Set(Object.values(cwds).filter(isPresent)))
          checkouts.set(cwd, await this.checkout(cwd));
        const known = await this.knownSpaces(spaces() ?? [], checkouts);
        const move = planFollow({
          spaces: known,
          panes: agentPanes,
          cwds,
          cwdCheckouts: Object.fromEntries(checkouts),
          moved: movedState(),
        });
        if (move) await this.move(move, known, jobCx);
      } finally {
        this.busy = false;
      }
    });
  }

  async move(move: Move, known: KnownSpace[], cx: Cx): Promise<void> {
    const before = (spaces() ?? []).find((s) => s.active)?.id ?? null;
    const found = await ensureTargetSpace(move, known, cx);
    if (!found) return;
    const tabId = await moveTerminalInto(move, found.target, cx);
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
}
