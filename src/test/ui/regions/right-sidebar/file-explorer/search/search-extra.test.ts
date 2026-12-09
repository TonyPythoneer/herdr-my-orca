import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import { ContentSearch } from "@/apis/system/files/search";

type ExecResult = { code: number; stdout?: string; stderr?: string };
type Timer = { cancel: () => void; cancelled: boolean };

afterEach(() => vi.unstubAllGlobals());

function prepareHost(exec: (...args: unknown[]) => Promise<ExecResult>): void {
  vi.stubGlobal("__herdrSpaces", () => [
    { id: "s1", active: true, machine: null, folder: "/repo" },
  ]);
  vi.stubGlobal("__herdrExec", exec);
}

function searchState(query: string): ContentSearch {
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

function runSearch(
  search: ContentSearch,
  runtime: { root: string | null; isCurrent: () => boolean },
): { fire: () => void; done: () => Promise<unknown[]>; timer: Timer } {
  let fireTimer: (() => void) | undefined;
  let timer: Timer | undefined;
  const jobs: Promise<unknown>[] = [];
  const cx = {
    notify() {},
    spawn(job: (taskCx: never) => unknown) {
      jobs.push(Promise.resolve(job(cx as never)));
    },
    timer: {
      after(_ms: number, callback: (timerCx: never) => void): Timer {
        fireTimer = () => callback(cx as never);
        timer = { cancelled: false, cancel() {} };
        return timer;
      },
    },
  };
  search.rerun(cx as never, { ...runtime, on: null });
  return { fire: () => fireTimer?.(), done: () => Promise.all(jobs), timer: timer! };
}

test("init wires the search inputs to the surface", () => {
  const search = new ContentSearch();
  let changes = 0;
  search.init(() => {
    changes++;
  });
  search.query.set_value("hello");
  assert.equal(changes, 1);
  search.include.set_value("*.ts");
  search.exclude.set_value("dist/**");
  assert.equal(changes, 3);
  search.query.focus();
  assert.equal(search.focused, true);
  (search.query as unknown as { emit(event: string): void }).emit("blur");
  assert.equal(search.focused, false);
});

test("an empty query clears a pending search", () => {
  prepareHost(async () => ({ code: 0, stdout: "" }));
  const search = searchState("word");
  const run = runSearch(search, { root: "/repo", isCurrent: () => true });
  run.fire();
  search.query.set_value("");
  search.rerun({ notify() {} } as never, { root: "/repo", isCurrent: () => true });
  assert.equal(search.hits, null);
  assert.equal(search.searching, false);
  assert.equal(run.timer.cancelled, false);
});

test("a missing workspace root reports an actionable error", async () => {
  prepareHost(async () => ({ code: 0, stdout: "" }));
  const search = searchState("word");
  const run = runSearch(search, { root: null, isCurrent: () => true });
  run.fire();
  await run.done();
  assert.equal(search.error, "Select a workspace to search its files.");
  assert.equal(search.hits, null);
});

test("the search flags follow the toggles and the glob filters", async () => {
  const captured: string[][] = [];
  prepareHost(async (_command, args) => {
    captured.push(args as string[]);
    return { code: 0, stdout: "" };
  });
  const search = searchState("word");
  search.caseSensitive = true;
  search.wholeWord = true;
  search.useRegex = true;
  search.include.set_value("src/**/*.ts");
  search.exclude.set_value("dist/**");
  const run = runSearch(search, { root: "/repo", isCurrent: () => true });
  run.fire();
  await run.done();
  const args = captured.at(-1) ?? [];
  assert.ok(args.includes("--word-regexp"));
  assert.ok(args.includes("--glob"));
  assert.ok(args.includes("src/**/*.ts"));
  assert.ok(args.includes("!dist/**"));
  assert.ok(!args.includes("--ignore-case"));
  assert.ok(!args.includes("--fixed-strings"));
});

test("a runtime that turns stale mid-search drops the result", async () => {
  prepareHost(async () => ({ code: 0, stdout: "src/a.ts:1:1: word\n" }));
  const search = searchState("word");
  let checks = 0;
  const run = runSearch(search, {
    root: "/repo",
    isCurrent: () => ++checks <= 1,
  });
  run.fire();
  await run.done();
  assert.equal(search.hits, null);
  assert.equal(search.searching, true);
});

test("resetForWorkspace clears flags, filters and hits", () => {
  prepareHost(async () => ({ code: 0, stdout: "" }));
  const search = searchState("word");
  search.caseSensitive = true;
  search.wholeWord = true;
  search.useRegex = true;
  search.filtersOpen = true;
  search.collapsed.add("group");
  search.hits = { totalMatches: 1 } as never;
  search.error = "old";
  search.searching = true;
  const run = runSearch(search, { root: "/repo", isCurrent: () => true });
  run.fire();
  search.resetForWorkspace();
  assert.equal(search.caseSensitive, false);
  assert.equal(search.wholeWord, false);
  assert.equal(search.useRegex, false);
  assert.equal(search.filtersOpen, false);
  assert.equal(search.include.value(), "");
  assert.equal(search.exclude.value(), "");
  assert.equal(search.hits, null);
  assert.equal(search.error, null);
  assert.equal(search.searching, false);
  assert.equal(search.collapsed.size, 0);
  search.close();
});
