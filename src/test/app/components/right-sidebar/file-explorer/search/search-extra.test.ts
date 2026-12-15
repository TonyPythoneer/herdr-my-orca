import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import { ContentSearch } from "@/app/components/right-sidebar/file-explorer/content-search";
import { createSearchState, prepareSearchHost, runSearch } from "@/test/support/search-harness";

afterEach(() => vi.unstubAllGlobals());

test("init wires the search inputs to the surface", () => {
  const search = new ContentSearch();
  let changes = 0;
  search.init(() => {
    changes++;
  });
  search.query.set("hello");
  assert.equal(changes, 1);
  search.include.set("*.ts");
  search.exclude.set("dist/**");
  assert.equal(changes, 3);
  search.query.focus();
  assert.equal(search.focused, true);
  (search.query.state as unknown as { emit(event: string): void }).emit("blur");
  assert.equal(search.focused, false);
});

test("an empty query clears a pending search", () => {
  prepareSearchHost(async () => ({ code: 0, stdout: "" }));
  const search = createSearchState("word");
  const run = runSearch(search, { root: "/repo", isCurrent: () => true });
  run.fire();
  search.query.set("");
  search.rerun({ notify() {} } as never, { root: "/repo", isCurrent: () => true });
  assert.equal(search.hits, null);
  assert.equal(search.searching, false);
  assert.equal(run.timer.cancelled, false);
});

test("a missing workspace root reports an actionable error", async () => {
  prepareSearchHost(async () => ({ code: 0, stdout: "" }));
  const search = createSearchState("word");
  const run = runSearch(search, { root: null, isCurrent: () => true });
  run.fire();
  await run.done();
  assert.equal(search.error, "Select a workspace to search its files.");
  assert.equal(search.hits, null);
});

test("the search flags follow the toggles and the glob filters", async () => {
  const captured: string[][] = [];
  prepareSearchHost(async (_command, args) => {
    captured.push(args as string[]);
    return { code: 0, stdout: "" };
  });
  const search = createSearchState("word");
  search.caseSensitive = true;
  search.wholeWord = true;
  search.useRegex = true;
  search.include.set("src/**/*.ts");
  search.exclude.set("dist/**");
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
  prepareSearchHost(async () => ({ code: 0, stdout: "src/a.ts:1:1: word\n" }));
  const search = createSearchState("word");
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
  prepareSearchHost(async () => ({ code: 0, stdout: "" }));
  const search = createSearchState("word");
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
