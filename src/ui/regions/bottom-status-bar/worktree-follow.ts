import { checking, panes, spaces } from "herdr";
import {
  BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_INTERVAL_MS,
  BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_POLL_INTERVAL_MS,
  BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS,
} from "../../../config/system-settings/bottom-status-bar-policy.js";
import {
  isAgentPane,
  readAgentCwds,
  readCheckout,
  withCheckouts,
  type AgentPane,
  type CheckoutCache,
} from "../../../apis/system/git/checkout-query.js";
import {
  movedState,
  type Cx,
  type KnownSpace,
} from "../../../apis/native/herdr/follow-terminal.js";
import {
  moveIntoWorktree,
  planFollow,
  type Checkout,
  type Move,
  type SpaceRef,
} from "../../../apis/system/git/wt-follow.js";

const isPresent = (value: string | null): value is string => Boolean(value);

export class WorktreeFollow {
  busy = false;
  checkouts: CheckoutCache | undefined;
  private generation = 0;
  private active = true;
  private timer: ReturnType<Cx["timer"]["every"]> | undefined;

  start(cx: Cx): void {
    this.stop();
    if (checking()) return;
    this.active = true;
    this.checkouts = new Map();
    const generation = this.generation;
    this.timer = cx.timer.every(BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_INTERVAL_MS, (tickCx) => {
      if (generation === this.generation) this.tick(tickCx);
    });
  }

  stop(): void {
    this.active = false;
    this.generation++;
    if (
      this.timer &&
      typeof this.timer === "object" &&
      "cancel" in this.timer &&
      typeof this.timer.cancel === "function"
    )
      this.timer.cancel();
    this.timer = undefined;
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
    if (!this.active || this.busy) return;
    const agentPanes = (panes() ?? []).filter(isAgentPane);
    if (!agentPanes.length) return;
    this.busy = true;
    const generation = this.generation;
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
        if (move && generation === this.generation) await this.move(move, known, jobCx);
      } finally {
        this.busy = false;
      }
    });
  }

  async move(move: Move, known: KnownSpace[], cx: Cx): Promise<void> {
    await moveIntoWorktree(
      move,
      known,
      cx,
      BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_POLL_INTERVAL_MS,
      BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS,
    );
  }
}
