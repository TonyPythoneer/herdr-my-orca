import assert from "node:assert/strict";
import { vi } from "vite-plus/test";
import { ContentSearch } from "@/app/components/right-sidebar/file-explorer/content-search";

export type SearchExecResult = { code: number; stdout?: string; stderr?: string };
export type SearchTimer = { cancel: () => void; cancelled: boolean };
export type SearchInput = {
  value: () => string;
  set: (value: string) => void;
  release: () => boolean;
};
export type SearchState = ContentSearch & {
  query: SearchInput;
  include: SearchInput;
  exclude: SearchInput;
};
export type SearchRun = {
  fire: () => void;
  start: () => void;
  done: () => Promise<unknown[]>;
  timer: SearchTimer;
};

export function prepareSearchHost(exec: (...args: unknown[]) => Promise<SearchExecResult>): void {
  vi.stubGlobal("__herdrSpaces", () => [
    { id: "s1", active: true, machine: null, folder: "/repo" },
  ]);
  vi.stubGlobal("__herdrExec", exec);
}

export function createSearchState(query: string): SearchState {
  const input = (initial: string): SearchInput => {
    let value = initial;
    return { value: () => value, set: (next: string) => (value = next), release: () => true };
  };
  return Object.assign(new ContentSearch(), {
    query: input(query),
    include: input(""),
    exclude: input(""),
  });
}

export function startSearchRun(
  search: ContentSearch,
  options: {
    root: string | null;
    isCurrent?: () => boolean;
    deferSpawn?: boolean;
    assertDelay?: boolean;
    recordCancellation?: boolean;
  } = { root: "/repo" },
): SearchRun {
  let fireTimer: (() => void) | undefined;
  let timer: SearchTimer | undefined;
  const jobs: Promise<unknown>[] = [];
  const queued: (() => void)[] = [];
  const cx = {
    notify() {},
    spawn(job: (taskCx: never) => unknown) {
      const start = () => jobs.push(Promise.resolve(job(cx as never)));
      if (options.deferSpawn) queued.push(start);
      else start();
    },
    timer: {
      after(ms: number, callback: (timerCx: never) => void): SearchTimer {
        if (options.assertDelay) assert.equal(ms, 200);
        fireTimer = () => callback(cx as never);
        timer = {
          cancelled: false,
          cancel() {
            if (options.recordCancellation) this.cancelled = true;
          },
        };
        return timer;
      },
    },
  };

  search.rerun(cx as never, {
    root: options.root,
    on: null,
    isCurrent: options.isCurrent ?? (() => true),
  });
  assert.ok(fireTimer);
  return {
    fire: () => fireTimer?.(),
    start: () => queued.splice(0).forEach((start) => start()),
    done: () => Promise.all(jobs),
    timer: timer!,
  };
}

export function startSearch(
  search: ContentSearch,
  current = () => true,
  deferSpawn = false,
): SearchRun {
  return startSearchRun(search, {
    root: "/repo",
    isCurrent: current,
    deferSpawn,
    assertDelay: true,
    recordCancellation: true,
  });
}

export function runSearch(
  search: ContentSearch,
  runtime: { root: string | null; isCurrent: () => boolean },
): SearchRun {
  return startSearchRun(search, { root: runtime.root, isCurrent: runtime.isCurrent });
}
