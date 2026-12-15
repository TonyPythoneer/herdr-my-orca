import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import {
  createSearchState,
  prepareSearchHost,
  startSearch,
  type SearchExecResult,
} from "@/test/support/search-harness";

afterEach(() => vi.unstubAllGlobals());

test("search exposes host errors and genuine no-match results", async () => {
  let result: SearchExecResult = { code: 2, stderr: "regex parse error" };
  prepareSearchHost(async () => result);
  const invalid = createSearchState("[");
  const invalidRun = startSearch(invalid);
  invalidRun.fire();
  await invalidRun.done();
  assert.equal(invalid.error, "regex parse error");

  result = { code: 1, stdout: "" };
  const absent = createSearchState("absent");
  const absentRun = startSearch(absent);
  absentRun.fire();
  await absentRun.done();
  assert.equal(absent.hits?.totalMatches, 0);
  assert.equal(absent.searching, false);
});

test("a newer query rejects an older in-flight result", async () => {
  const replies: ((result: SearchExecResult) => void)[] = [];
  prepareSearchHost(() => new Promise((resolve) => replies.push(resolve)));
  const search = createSearchState("old");

  const oldRun = startSearch(search);
  oldRun.fire();
  search.query.set("current");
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
  prepareSearchHost(async () => ({ code: 1, stdout: "" }));
  const search = createSearchState("current");
  const first = startSearch(search);
  const latest = startSearch(search);

  assert.equal(first.timer.cancelled, true);
  latest.fire();
  await latest.done();
});

test("workspace reset cancels the debounce and invalidates running results", async () => {
  let resolveSearch: ((result: SearchExecResult) => void) | undefined;
  prepareSearchHost(() => new Promise((resolve) => (resolveSearch = resolve)));
  const search = createSearchState("current");

  const pending = startSearch(search);
  search.resetForWorkspace();
  assert.equal(pending.timer.cancelled, true);

  search.query.set("next workspace");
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
  let resolveSearch: ((result: SearchExecResult) => void) | undefined;
  prepareSearchHost(() => new Promise((resolve) => (resolveSearch = resolve)));
  const search = createSearchState("current");
  const run = startSearch(search);
  run.fire();
  search.close();

  resolveSearch?.({ code: 0, stdout: "src/app.tsx\u00004:9:needle\n" });
  await run.done();

  assert.equal(search.hits, null);
  assert.equal(search.searching, true);
});

test("closing before the spawned search starts prevents the host call", async () => {
  let hostCalls = 0;
  prepareSearchHost(async () => {
    hostCalls += 1;
    return { code: 1, stdout: "" };
  });
  const search = createSearchState("current");
  const run = startSearch(search, () => true, true);
  run.fire();
  search.close();
  run.start();
  await run.done();

  assert.equal(hostCalls, 0);
  assert.equal(search.hits, null);
});
