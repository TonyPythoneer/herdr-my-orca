import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import { ContentSearch } from "../../../../../../apis/system/files/search.js";

type ExecResult = { code: number; stdout?: string; stderr?: string };
type SearchState = ContentSearch & {
  query: { value: () => string; set_value: (value: string) => void };
  include: { value: () => string; set_value: (value: string) => void };
  exclude: { value: () => string; set_value: (value: string) => void };
};
type Timer = { cancel: () => void; cancelled: boolean };
type SearchRun = {
  fire: () => void;
  start: () => void;
  done: () => Promise<unknown[]>;
  timer: Timer;
};

afterEach(() => vi.unstubAllGlobals());

function searchState(query: string): SearchState {
  const input = (initial: string) => {
    let value = initial;
    return { value: () => value, set_value: (next: string) => (value = next) };
  };
  return Object.assign(new ContentSearch(), {
    query: input(query),
    include: input(""),
    exclude: input(""),
  });
}

function prepareHost(exec: (...args: unknown[]) => Promise<ExecResult>): void {
  vi.stubGlobal("__herdrSpaces", () => [
    { id: "s1", active: true, machine: null, folder: "/repo" },
  ]);
  vi.stubGlobal("__herdrExec", exec);
}

function startSearch(search: ContentSearch, current = () => true, deferSpawn = false): SearchRun {
  let fireTimer: (() => void) | undefined;
  let timer: Timer | undefined;
  const jobs: Promise<unknown>[] = [];
  const queued: (() => void)[] = [];
  const cx = {
    notify() {},
    spawn(job: (taskCx: never) => unknown) {
      const start = () => jobs.push(Promise.resolve(job(cx as never)));
      if (deferSpawn) queued.push(start);
      else start();
    },
    timer: {
      after(ms: number, callback: (timerCx: never) => void): Timer {
        assert.equal(ms, 200);
        fireTimer = () => callback(cx as never);
        timer = {
          cancelled: false,
          cancel() {
            this.cancelled = true;
          },
        };
        return timer;
      },
    },
  };

  search.rerun(cx as never, { root: "/repo", on: null, isCurrent: current });
  assert.ok(fireTimer);
  return {
    fire: () => fireTimer?.(),
    start: () => queued.splice(0).forEach((start) => start()),
    done: () => Promise.all(jobs),
    timer: timer!,
  };
}

test("search exposes host errors and genuine no-match results", async () => {
  let result: ExecResult = { code: 2, stderr: "regex parse error" };
  prepareHost(async () => result);
  const invalid = searchState("[");
  const invalidRun = startSearch(invalid);
  invalidRun.fire();
  await invalidRun.done();
  assert.equal(invalid.error, "regex parse error");

  result = { code: 1, stdout: "" };
  const absent = searchState("absent");
  const absentRun = startSearch(absent);
  absentRun.fire();
  await absentRun.done();
  assert.equal(absent.hits?.totalMatches, 0);
  assert.equal(absent.searching, false);
});

test("a newer query rejects an older in-flight result", async () => {
  const replies: ((result: ExecResult) => void)[] = [];
  prepareHost(() => new Promise((resolve) => replies.push(resolve)));
  const search = searchState("old");

  const oldRun = startSearch(search);
  oldRun.fire();
  search.query.set_value("current");
  const currentRun = startSearch(search);
  currentRun.fire();

  replies[1]({ code: 1, stdout: "" });
  await currentRun.done();
  replies[0]({ code: 2, stderr: "stale regex error" });
  await oldRun.done();

  assert.equal(search.hits?.totalMatches, 0);
  assert.equal(search.error, null);
  assert.equal(search.searching, false);
});

test("a newer query cancels the pending debounce", async () => {
  prepareHost(async () => ({ code: 1, stdout: "" }));
  const search = searchState("current");
  const first = startSearch(search);
  const latest = startSearch(search);

  assert.equal(first.timer.cancelled, true);
  latest.fire();
  await latest.done();
});

test("workspace reset cancels the debounce and invalidates running results", async () => {
  let resolveSearch: ((result: ExecResult) => void) | undefined;
  prepareHost(() => new Promise((resolve) => (resolveSearch = resolve)));
  const search = searchState("current");

  const pending = startSearch(search);
  search.resetForWorkspace();
  assert.equal(pending.timer.cancelled, true);

  search.query.set_value("next workspace");
  const running = startSearch(search);
  running.fire();
  search.resetForWorkspace();
  resolveSearch?.({ code: 2, stderr: "stale workspace error" });
  await running.done();

  assert.equal(search.hits, null);
  assert.equal(search.error, null);
  assert.equal(search.searching, false);
});

test("closing the owner drops a late result and does not claim to stop host I/O", async () => {
  let resolveSearch: ((result: ExecResult) => void) | undefined;
  prepareHost(() => new Promise((resolve) => (resolveSearch = resolve)));
  const search = searchState("current");
  const run = startSearch(search);
  run.fire();
  search.close();

  resolveSearch?.({ code: 0, stdout: "src/app.ts\u00004:9:needle\n" });
  await run.done();

  assert.equal(search.hits, null);
  assert.equal(search.searching, true);
});

test("closing before the spawned search starts prevents the host call", async () => {
  let hostCalls = 0;
  prepareHost(async () => {
    hostCalls += 1;
    return { code: 1, stdout: "" };
  });
  const search = searchState("current");
  const run = startSearch(search, () => true, true);
  run.fire();
  search.close();
  run.start();
  await run.done();

  assert.equal(hostCalls, 0);
  assert.equal(search.hits, null);
});
