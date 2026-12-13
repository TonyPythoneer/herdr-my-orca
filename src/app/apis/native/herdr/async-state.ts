import { setShared } from "herdr";
import type { AsyncContext, Context, View } from "gpui-kit";

export type AsyncStatus = "idle" | "running" | "success" | "error";

export interface AsyncSnapshot<T> {
  readonly status: AsyncStatus;
  readonly data: T | undefined;
  readonly error: string | undefined;
}

export interface AsyncState<T, A extends unknown[] = []> extends AsyncSnapshot<T> {
  execute(cx: Context | AsyncContext, ...args: A): void;
  cancel(): void;
  dispose(): void;
}

type Task = { cancel(): void; is_done(): boolean };

type Holder<T> = {
  status: AsyncStatus;
  settledStatus: AsyncStatus;
  data: T | undefined;
  error: string | undefined;
  generation: number;
  disposed: boolean;
  task: Task | null;
  lastCx: Context | AsyncContext | null;
};

type Config<T, A extends unknown[]> = {
  run: (cx: AsyncContext, ...args: A) => Promise<T>;
  sharedKey: string | null;
  viewOwner: View | null;
  concurrency: "replace" | "skip";
};

function ownerParts(owner: View | { sharedKey: string }): {
  sharedKey: string | null;
  viewOwner: View | null;
} {
  if ("sharedKey" in owner) {
    return { sharedKey: owner.sharedKey, viewOwner: null };
  }
  return { sharedKey: null, viewOwner: owner };
}

function snapshotOf<T>(holder: Holder<T>): AsyncSnapshot<T> {
  return { status: holder.status, data: holder.data, error: holder.error };
}

function publish<T>(holder: Holder<T>, sharedKey: string | null, cx: Context | AsyncContext): void {
  if (sharedKey !== null) {
    setShared(sharedKey, snapshotOf(holder));
    return;
  }
  cx.notify?.();
}

function applySettled<T>(
  holder: Holder<T>,
  sharedKey: string | null,
  cx: Context | AsyncContext,
  next: AsyncStatus,
): void {
  holder.status = next;
  holder.settledStatus = next;
  publish(holder, sharedKey, cx);
}

function isCurrent<T>(holder: Holder<T>, gen: number): boolean {
  return !holder.disposed && gen === holder.generation;
}

function errorMessage(caught: unknown): string {
  return caught instanceof Error ? caught.message : String(caught);
}

type RunJobArgs<T, A extends unknown[]> = {
  holder: Holder<T>;
  sharedKey: string | null;
  gen: number;
  executeCx: Context | AsyncContext;
  jobCx: AsyncContext;
  run: (cx: AsyncContext, ...args: A) => Promise<T>;
  args: A;
};

async function runJob<T, A extends unknown[]>(job: RunJobArgs<T, A>): Promise<void> {
  const { holder, sharedKey, gen, executeCx, jobCx, run, args } = job;
  if (!isCurrent(holder, gen)) {
    return;
  }
  holder.status = "running";
  publish(holder, sharedKey, executeCx);
  try {
    const value = await run(jobCx, ...args);
    if (!isCurrent(holder, gen)) {
      return;
    }
    holder.data = value;
    holder.error = undefined;
    applySettled(holder, sharedKey, executeCx, "success");
  } catch (caught: unknown) {
    if (!isCurrent(holder, gen)) {
      return;
    }
    holder.error = errorMessage(caught);
    applySettled(holder, sharedKey, executeCx, "error");
  } finally {
    if (isCurrent(holder, gen)) {
      holder.task = null;
    }
  }
}

function execute<T, A extends unknown[]>(
  holder: Holder<T>,
  config: Config<T, A>,
  cx: Context | AsyncContext,
  args: A,
): void {
  if (holder.disposed || !cx) {
    return;
  }
  if (config.concurrency === "skip" && holder.status === "running") {
    return;
  }
  holder.generation += 1;
  const gen = holder.generation;
  holder.lastCx = cx;
  if (config.concurrency === "replace") {
    holder.task?.cancel();
  }
  holder.task =
    config.sharedKey !== null
      ? cx.spawn(
          (jobCx: AsyncContext) =>
            runJob({
              holder,
              sharedKey: config.sharedKey,
              gen,
              executeCx: cx,
              jobCx,
              run: config.run,
              args,
            }),
          { owner: null },
        )
      : cx.spawn((jobCx: AsyncContext) =>
          runJob({
            holder,
            sharedKey: config.sharedKey,
            gen,
            executeCx: cx,
            jobCx,
            run: config.run,
            args,
          }),
        );
}

function cancel<T>(holder: Holder<T>, sharedKey: string | null): void {
  if (holder.status !== "running") {
    return;
  }
  holder.generation += 1;
  holder.task?.cancel?.();
  holder.task = null;
  holder.status = holder.settledStatus;
  if (sharedKey !== null) {
    setShared(sharedKey, snapshotOf(holder));
  } else if (holder.lastCx) {
    holder.lastCx.notify?.();
  }
}

function dispose<T>(holder: Holder<T>): void {
  holder.disposed = true;
  holder.generation += 1;
  holder.task?.cancel?.();
  holder.task = null;
}

export function createAsyncState<T, A extends unknown[] = []>(options: {
  run: (cx: AsyncContext, ...args: A) => Promise<T>;
  owner: View | { sharedKey: string };
  concurrency?: "replace" | "skip";
}): AsyncState<T, A> {
  const { sharedKey, viewOwner } = ownerParts(options.owner);
  const config: Config<T, A> = {
    run: options.run,
    sharedKey,
    viewOwner,
    concurrency: options.concurrency ?? "replace",
  };
  const holder: Holder<T> = {
    status: "idle",
    settledStatus: "idle",
    data: undefined,
    error: undefined,
    generation: 0,
    disposed: false,
    task: null,
    lastCx: null,
  };
  return {
    get status() {
      return holder.status;
    },
    get data() {
      return holder.data;
    },
    get error() {
      return holder.error;
    },
    execute(cx, ...args) {
      execute(holder, config, cx, args);
    },
    cancel() {
      cancel(holder, sharedKey);
    },
    dispose() {
      dispose(holder);
    },
  };
}
