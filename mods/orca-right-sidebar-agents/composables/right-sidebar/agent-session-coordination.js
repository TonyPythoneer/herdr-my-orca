import { SESSION_HISTORY__REPAINT_INTERVAL_MS, SESSION_HISTORY__RESCAN_INTERVAL_MS } from "./../../config/system-settings/session-history.js";
import { discoverLiveAgents } from "./../../services/agent-sessions/live-agent-discovery.js";
import { scanSessionHistory } from "./../../services/agent-sessions/omp-session-history.js";

var AgentSessionCoordination = class {
	timers = [];
	seen = "";
	history = [];
	historyLoading = false;
	historyError = null;
	generation = 0;
	closed = true;
	start(cx) {
		this.closed = false;
		this.generation++;
		this.seen = "";
		this.history = [];
		this.historyLoading = false;
		this.historyError = null;
		this.timers = [cx.timer.every(SESSION_HISTORY__REPAINT_INTERVAL_MS, (tickCx) => {
			if (this.closed) return;
			const now = discoverLiveAgents().map((agent) => `${agent.address}:${agent.status}`).join(",");
			if (now === this.seen) return;
			this.seen = now;
			tickCx.notify();
		})];
		this.refreshHistory(cx);
		this.timers.push(cx.timer.every(SESSION_HISTORY__RESCAN_INTERVAL_MS, (tickCx) => this.refreshHistory(tickCx)));
	}
	refreshHistory(cx) {
		if (this.closed || this.historyLoading) return;
		const generation = this.generation;
		this.historyLoading = true;
		cx.spawn(async (jobCx) => {
			try {
				const history = await scanSessionHistory();
				if (generation === this.generation) {
					this.history = history;
					this.historyError = null;
				}
			} catch (e) {
				if (generation === this.generation) this.historyError = e instanceof Error ? e.message : String(e);
			} finally {
				if (generation === this.generation) {
					this.historyLoading = false;
					jobCx.notify();
				}
			}
		});
	}
	close() {
		this.closed = true;
		this.generation++;
		for (const timer of this.timers) timer.cancel();
		this.timers = [];
	}
};

export { AgentSessionCoordination };
