import { type Context, type Task } from "gpui-kit";
import {
  SESSION_HISTORY__REPAINT_INTERVAL_MS,
  SESSION_HISTORY__RESCAN_INTERVAL_MS,
} from "../../config/system-settings/session-history.js";
import { discoverLiveAgents } from "../../services/agent-sessions/live-agent-discovery.js";
import {
  scanSessionHistory,
  type SessionHistoryCache,
  type Session,
} from "../../services/agent-sessions/omp-session-history.js";

export class AgentSessionCoordination {
  timers: Task[] = [];
  seen = "";
  history: Session[] = [];
  historyLoading = false;
  historyError: string | null = null;
  private generation = 0;
  private closed = true;
  private historyCache: SessionHistoryCache = new Map();

  start(cx: Context): void {
    this.closed = false;
    this.generation++;
    this.seen = "";
    this.history = [];
    this.historyLoading = false;
    this.historyError = null;
    this.historyCache = new Map();
    this.timers = [
      cx.timer.every(SESSION_HISTORY__REPAINT_INTERVAL_MS, (tickCx: Context) => {
        if (this.closed) return;
        const now = discoverLiveAgents()
          .map((agent) => `${agent.address}:${agent.status}`)
          .join(",");
        if (now === this.seen) return;
        this.seen = now;
        tickCx.notify();
      }),
    ];
    this.refreshHistory(cx);
    this.timers.push(
      cx.timer.every(SESSION_HISTORY__RESCAN_INTERVAL_MS, (tickCx: Context) =>
        this.refreshHistory(tickCx),
      ),
    );
  }

  refreshHistory(cx: Context): void {
    if (this.closed || this.historyLoading) return;
    const generation = this.generation;
    const cache = this.historyCache;
    this.historyLoading = true;
    cx.spawn(async (jobCx: Context) => {
      try {
        const history = await scanSessionHistory(cache);
        if (generation === this.generation) {
          this.history = history;
          this.historyError = null;
        }
      } catch (e) {
        if (generation === this.generation)
          this.historyError = e instanceof Error ? e.message : String(e);
      } finally {
        if (generation === this.generation) {
          this.historyLoading = false;
          jobCx.notify();
        }
      }
    });
  }

  close(): void {
    this.closed = true;
    this.generation++;
    for (const timer of this.timers) timer.cancel();
    this.timers = [];
  }
}
