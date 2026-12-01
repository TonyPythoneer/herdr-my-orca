import { isAgentPane, readAgentCwds, readCheckout, withCheckouts } from "./checkout-query.js";
import { ensureTargetSpace, finishMove, moveTerminalInto, movedState } from "./follow-terminal.js";
import { FOLLOW_EVERY_MS, planFollow } from "./wt-follow.js";
import { checking, notify, panes, spaces } from "herdr";

                                                       
const isPresent = (value) => Boolean(value);
var WorktreeFollow = class {
	busy = false;
	checkouts;
	start(cx) {
		if (checking()) return;
		this.busy = false;
		this.checkouts =                 new Map();
		cx.timer.every(FOLLOW_EVERY_MS, (tickCx) => this.tick(tickCx));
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
		if (this.busy) return;
		const agentPanes = (panes() ?? []).filter(isAgentPane);
		if (!agentPanes.length) return;
		this.busy = true;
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
				if (move) await this.move(move, known, jobCx);
			} finally {
				this.busy = false;
			}
		});
	}
	async move(move, known, cx) {
		const before = (spaces() ?? []).find((s) => s.active)?.id ?? null;
		const found = await ensureTargetSpace(move, known, cx);
		if (!found) return;
		const tabId = await moveTerminalInto(move, found.target, cx);
		if (!tabId) {
			notify({
				title: `${move.app} lost its pane`,
				body: "It is still running without one; keep it from the Agents list.",
				level: "error"
			});
			return;
		}
		finishMove(move, tabId, found.spareTab, before);
	}
};

export { WorktreeFollow };
