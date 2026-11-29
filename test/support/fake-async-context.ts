import type { Context } from "gpui-kit";

type Job = (cx: { notify(): void }) => Promise<void>;

export function fakeCx() {
  const jobs: Job[] = [];
  let notified = 0;
  const cx = {
    spawn(body: Job) {
      jobs.push(body);
    },
  };
  return {
    cx: cx as unknown as Context,
    jobs,
    run: async () => {
      for (const job of jobs.splice(0)) await job({ notify: () => notified++ });
    },
    notified: () => notified,
  };
}
