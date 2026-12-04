const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function nextResetCountdownTickDelay(
  resetTimes: readonly (string | number | null | undefined)[],
  now = Date.now(),
): number | null {
  const delays: number[] = [];
  for (const resetAt of resetTimes) {
    const timestamp = typeof resetAt === "number" ? resetAt : Date.parse(resetAt ?? "");
    if (!Number.isFinite(timestamp) || timestamp <= now) continue;
    const interval = timestamp - now >= DAY_MS ? HOUR_MS : MINUTE_MS;
    delays.push(interval - (now % interval) + 1);
  }
  return delays.length ? Math.min(...delays) : null;
}

export type ResetCountdownContext = {
  sleep(ms: number): Promise<void>;
  spawn(job: (cx: ResetCountdownContext) => unknown): unknown;
};

export class ResetCountdownClock {
  private generation = 0;

  start(
    cx: ResetCountdownContext,
    resetTimes: () => readonly (string | number | null | undefined)[],
    onTick: () => void,
  ): void {
    this.stop();
    const generation = this.generation;
    onTick();
    cx.spawn(async (jobCx) => {
      while (generation === this.generation) {
        const delay = nextResetCountdownTickDelay(resetTimes());
        if (delay === null) return;
        await jobCx.sleep(delay);
        if (generation !== this.generation) return;
        onTick();
      }
    });
  }

  stop(): void {
    this.generation++;
  }
}
