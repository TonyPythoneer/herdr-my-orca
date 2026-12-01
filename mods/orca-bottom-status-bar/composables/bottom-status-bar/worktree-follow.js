import { BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_INTERVAL_MS, BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS } from "./../../config/system-settings/bottom-status-bar-policy.js";
import { isAgentPane, readAgentCwds, readCheckout, withCheckouts } from "./../../services/worktrees/checkout-query.js";
import { movedState } from "./../../services/worktrees/follow-terminal.js";
import { moveIntoWorktree, planFollow } from "./../../services/worktrees/wt-follow.js";
import { checking, panes, spaces } from "herdr";

const isPresent = (value) => Boolean(value);
var WorktreeFollow = class {
	busy = false;
	checkouts;
	generation = 0;
	active = true;
	timer;
	start(cx) {
		this.stop();
		if (checking()) return;
		this.active = true;
		this.checkouts =                 new Map();
		const generation = this.generation;
		this.timer = cx.timer.every(BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_INTERVAL_MS, (tickCx) => {
			if (generation === this.generation) this.tick(tickCx);
		});
	}
	stop() {
		this.active = false;
		this.generation++;
		if (this.timer && typeof this.timer === "object" && "cancel" in this.timer && typeof this.timer.cancel === "function") this.timer.cancel();
		this.timer = void 0;
	}
	checkout(folder) {
		return readCheckout(folder, this.checkouts);
	}
	agentCwds(agentPanes) {
		return readAgentCwds(agentPanes);
	}
	knownSpaces(snapshot, checkouts =                 new Map()) {
		return withCheckouts(snapshot, checkouts, (folder) => this.checkout(folder));
	}
	tick(cx) {
		if (!this.active || this.busy) return;
		const agentPanes = (panes() ?? []).filter(isAgentPane);
		if (!agentPanes.length) return;
		this.busy = true;
		const generation = this.generation;
		cx.spawn(async (jobCx) => {
			try {
				const cwds = await this.agentCwds(agentPanes);
				const checkouts =                 new Map();
				for (const cwd of new Set(Object.values(cwds).filter(isPresent))) checkouts.set(cwd, await this.checkout(cwd));
				const known = await this.knownSpaces(spaces() ?? [], checkouts);
				const move = planFollow({
					spaces: known,
					panes: agentPanes,
					cwds,
					cwdCheckouts: Object.fromEntries(checkouts),
					moved: movedState()
				});
				if (move && generation === this.generation) await this.move(move, known, jobCx);
			} finally {
				this.busy = false;
			}
		});
	}
	async move(move, known, cx) {
		await moveIntoWorktree(move, known, cx, 50, BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS);
	}
};

export { WorktreeFollow };
