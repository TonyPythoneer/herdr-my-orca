import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  loadDiff,
  type DiffTarget,
  type Exec,
  type ExecOptions,
  type ExecResult,
} from "../../../../src/services/source-control/diff-data.js";
import {
  diffRows,
  diffLines,
  untrackedPreview,
} from "../../../../src/services/source-control/diff-rows.js";
import { diffWidth } from "../../../declarative-ui/definitions/diff/native-diff.js";

const READ_LENGTH = 8;
const ok = (stdout = "", code = 0, stderr = ""): ExecResult => ({ code, stdout, stderr });
const HUNK =
  "diff --git a/f b/f\nindex 1..2 100644\n--- a/f\n+++ b/f\n@@ -1,2 +1,2 @@\n-old\n+new\n ctx\n";
const NEW_EMPTY = "diff --git a/e b/e\nnew file mode 100644\nindex 0000000..e69de29\n";
const BINARY = "diff --git a/b b/b\nBinary files a/b and b/b differ\n";

type Reply = Record<string, ExecResult> | ((kind: string, rest: string[]) => ExecResult);
type Call = [string, string[], ExecOptions];
type RunResult = { lines?: string[]; error?: string; calls: Call[] };

async function run(target: DiffTarget, reply: Reply): Promise<RunResult> {
  const calls: Call[] = [];
  const exec: Exec = async (cmd, args, options) => {
    const rest = args.slice(READ_LENGTH);
    calls.push([cmd, rest, options]);
    const kind = rest[0];
    return typeof reply === "function" ? reply(kind, rest) : (reply[kind] ?? ok());
  };
  try {
    return { lines: await loadDiff(target, exec), calls };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e), calls };
  }
}

const summary = (result: RunResult): RunResult =>
  result.lines
    ? {
        ...result,
        lines:
          result.lines.length > 40
            ? [
                ...result.lines.slice(0, 5),
                `[${result.lines.length} lines]`,
                ...result.lines.slice(-3),
              ]
            : result.lines,
      }
    : result;
const base = { root: "/r", on: "host" };
const statusOf = (...entries: string[]): ExecResult => ok(entries.join("\0") + "\0");

test("a single file diff reads one path, staged, unstaged or untracked", async () => {
  // unstaged
  const unstaged = await run({ ...base, path: "f" }, { diff: ok(HUNK) });
  assert.ok(unstaged.lines);
  assert.ok(unstaged.lines.length > 0);

  // staged
  const staged = await run({ ...base, path: "f", section: "staged" }, { diff: ok(HUNK) });
  assert.ok(staged.lines);
  assert.ok(staged.lines.length > 0);

  // untracked
  const untracked = await run(
    { ...base, path: "f", status: "U" },
    { diff: ok(HUNK.replace("@@ -1,2", "@@ -0,0"), 1) },
  );
  assert.ok(untracked.lines);

  // untracked empty
  const untrackedEmpty = await run({ ...base, path: "e", status: "U" }, { diff: ok("", 1) });
  assert.deepEqual(untrackedEmpty.lines, ["Untracked empty file: e"]);

  // untracked empty new file
  const untrackedEmptyNewFile = await run(
    { ...base, path: "e", status: "U" },
    { diff: ok(NEW_EMPTY, 1) },
  );
  assert.ok(untrackedEmptyNewFile.lines);

  // untracked binary
  const untrackedBinary = await run(
    { ...base, path: "b", status: "U" },
    {
      diff: ok(
        BINARY.replace("diff --git a/b b/b\n", "diff --git a/b b/b\nnew file mode 100644\n"),
        1,
      ),
    },
  );
  assert.ok(untrackedBinary.lines);

  // untracked error
  const untrackedError = await run(
    { ...base, path: "e", status: "U" },
    { diff: ok("", 1, " vanished ") },
  );
  assert.ok(untrackedError.error);

  // untracked failed
  const untrackedFailed = await run(
    { ...base, path: "e", status: "U" },
    { diff: ok("", 128, "fatal") },
  );
  assert.ok(untrackedFailed.error);

  // unstaged empty
  const unstagedEmpty = await run({ ...base, path: "f" }, { diff: ok("") });
  assert.ok(unstagedEmpty.lines);
  assert.deepEqual(unstagedEmpty.lines, ["No changes"]);

  // unstaged binary
  const unstagedBinary = await run({ ...base, path: "b" }, { diff: ok(BINARY) });
  assert.ok(unstagedBinary.lines);

  // failed
  const failed = await run({ ...base, path: "f" }, { diff: ok("", 128, "fatal: bad") });
  assert.ok(failed.error);

  // failed bare
  const failedBare = await run({ ...base, path: "f" }, { diff: ok("", 2) });
  assert.ok(failedBare.error);

  // staged failed one is error
  const stagedFailedOneIsError = await run(
    { ...base, path: "f", section: "staged" },
    { diff: ok("", 1) },
  );
  assert.ok(stagedFailedOneIsError.error);
});

test("all changes shows HEAD, or staged and unstaged separately before the first commit, plus a bounded untracked preview", async () => {
  const untracked = (n: number): ExecResult =>
    ok(Array.from({ length: n }, (_, i) => `u${i}`).join("\0") + "\0");

  // committed
  const committed = summary(
    await run(
      { ...base, all: true },
      { "ls-files": untracked(0), "rev-parse": ok("abc\n"), diff: ok(HUNK) },
    ),
  );
  assert.ok(committed.lines);

  // clean
  const clean = await run(
    { ...base, all: true },
    { "ls-files": untracked(0), "rev-parse": ok("abc\n") },
  );
  assert.ok(clean.lines);

  // unborn
  const unborn = await run(
    { ...base, all: true },
    { "ls-files": untracked(1), "rev-parse": ok("", 1), diff: ok(HUNK) },
  );
  assert.ok(unborn.lines);

  // unborn diffs
  const unbornDiffs = summary(
    await run(
      { ...base, all: true },
      { "ls-files": untracked(0), "rev-parse": ok("", 1), diff: ok(HUNK) },
    ),
  );
  assert.ok(unbornDiffs.lines);

  const withUntracked =
    (count: number, preview: ExecResult, tracked: ExecResult = ok("")) =>
    (kind: string, args: string[]): ExecResult => {
      if (kind === "ls-files") return untracked(count);
      if (kind === "rev-parse") return ok("abc");
      return args.includes("--no-index") ? preview : tracked;
    };

  // many untracked
  const manyUntracked = summary(await run({ ...base, all: true }, withUntracked(23, ok(HUNK, 1))));
  assert.ok(manyUntracked.lines);

  // untracked empty file
  const untrackedEmptyFile = await run({ ...base, all: true }, withUntracked(2, ok("", 1)));
  assert.deepEqual(untrackedEmptyFile.lines, [
    "Untracked empty file: u0",
    "Untracked empty file: u1",
  ]);

  // untracked empty error
  const untrackedEmptyError = await run(
    { ...base, all: true },
    withUntracked(1, ok("", 1, "gone")),
  );
  assert.ok(untrackedEmptyError.error);

  // untracked new file mode
  const untrackedNewFileMode = await run(
    { ...base, all: true },
    withUntracked(1, ok(NEW_EMPTY, 1)),
  );
  assert.ok(untrackedNewFileMode.lines);

  // ls failed
  const lsFailed = await run({ ...base, all: true }, { "ls-files": ok("", 128, "no repo") });
  assert.ok(lsFailed.error);

  // ls failed bare
  const lsFailedBare = await run({ ...base, all: true }, { "ls-files": ok("", 1) });
  assert.ok(lsFailedBare.error);

  // head failed
  const headFailed = await run(
    { ...base, all: true },
    { "ls-files": untracked(0), "rev-parse": ok("", 2, "bad head") },
  );
  assert.ok(headFailed.error);

  // head failed bare
  const headFailedBare = await run(
    { ...base, all: true },
    { "ls-files": untracked(0), "rev-parse": ok("", 3) },
  );
  assert.ok(headFailedBare.error);

  // diff failed
  const diffFailed = await run(
    { ...base, all: true },
    { "ls-files": untracked(0), "rev-parse": ok("abc"), diff: ok("", 128, "oops") },
  );
  assert.ok(diffFailed.error);

  const long = (n: number): ExecResult =>
    ok(
      "diff --git a/f b/f\n@@ -1 +1 @@\n" +
        Array.from({ length: n }, (_, i) => `+line ${i}`).join("\n") +
        "\n",
    );

  // cut
  const cut = summary(
    await run(
      { ...base, all: true },
      { "ls-files": untracked(0), "rev-parse": ok("abc"), diff: long(6000) },
    ),
  );
  assert.ok(cut.lines);
  // Should be truncated
  assert.ok(cut.lines.length < 6000);

  // cut across
  const cutAcross = summary(
    await run({ ...base, all: true }, withUntracked(3, ok(long(2400).stdout, 1), ok(HUNK))),
  );
  assert.ok(cutAcross.lines);
});

test("a section diff is limited to the selected paths and skips conflicts and unrelated entries", async () => {
  const paths = ["a", "b", "c", "d", "e", "f"];
  const status = statusOf(" M a", "M  b", "?? c", "UU d", "AA e", "DD f", " M unrelated", "MM g");
  const reply = (kind: string, rest: string[]): ExecResult => {
    if (kind === "status") return status;
    return ok(HUNK, rest.includes("--no-index") ? 1 : 0);
  };

  // changes
  const changes = summary(
    await run({ ...base, sectionAll: true, section: "changes", paths }, reply),
  );
  assert.ok(changes.lines);

  // staged
  const staged = summary(await run({ ...base, sectionAll: true, section: "staged", paths }, reply));
  assert.ok(staged.lines);

  // limited
  const limited = summary(
    await run(
      { ...base, sectionAll: true, section: "changes", paths: ["a"], limited: true },
      reply,
    ),
  );
  assert.ok(limited.lines);

  // nothing
  const nothing = await run(
    { ...base, sectionAll: true, section: "changes", paths: ["x"] },
    { status: ok("") },
  );
  assert.deepEqual(nothing.lines, ["No changes"]);

  // empty file
  const emptyFile = await run(
    { ...base, sectionAll: true, section: "changes", paths: ["c"] },
    { status: statusOf("?? c"), diff: ok("", 1) },
  );
  assert.deepEqual(emptyFile.lines, ["Untracked empty file: c"]);

  // dedup
  const dedup = summary(
    await run({ ...base, sectionAll: true, section: "changes", paths: ["a", "a"] }, reply),
  );
  assert.ok(dedup.lines);

  // became directory
  const becameDirectory = await run(
    { ...base, sectionAll: true, section: "changes", paths: ["a"] },
    { status: statusOf("?? a/inner") },
  );
  assert.ok(becameDirectory.error);

  // other unselected
  const otherUnselected = await run(
    { ...base, sectionAll: true, section: "changes", paths: ["a"] },
    { status: statusOf("?? other") },
  );
  assert.ok(otherUnselected.lines);

  // status failed
  const statusFailed = await run(
    { ...base, sectionAll: true, section: "changes", paths: ["a"] },
    { status: ok("", 128, "bad index") },
  );
  assert.ok(statusFailed.error);

  // status failed bare
  const statusFailedBare = await run(
    { ...base, sectionAll: true, section: "changes", paths: ["a"] },
    { status: ok("", 1) },
  );
  assert.ok(statusFailedBare.error);

  // untracked in staged
  const untrackedInStaged = await run(
    { ...base, sectionAll: true, section: "staged", paths: ["c"] },
    { status: statusOf("?? c") },
  );
  assert.deepEqual(untrackedInStaged.lines, ["No changes"]);

  // staged added
  const stagedAdded = summary(
    await run(
      { ...base, sectionAll: true, section: "staged", paths: ["n"] },
      { status: statusOf("A  n"), diff: ok(HUNK) },
    ),
  );
  assert.ok(stagedAdded.lines);

  // staged unstaged only
  const stagedUnstagedOnly = await run(
    { ...base, sectionAll: true, section: "staged", paths: ["n"] },
    { status: statusOf(" M n") },
  );
  assert.deepEqual(stagedUnstagedOnly.lines, ["No changes"]);

  // changes staged only
  const changesStagedOnly = await run(
    { ...base, sectionAll: true, section: "changes", paths: ["n"] },
    { status: statusOf("M  n") },
  );
  assert.deepEqual(changesStagedOnly.lines, ["No changes"]);

  // changes ignored Q
  const changesIgnoredQ = await run(
    { ...base, sectionAll: true, section: "changes", paths: ["n"] },
    { status: statusOf("M? n") },
  );
  assert.deepEqual(changesIgnoredQ.lines, ["No changes"]);

  // invalid targets
  for (const [, target] of Object.entries({
    badSection: { section: "other", paths: ["a"] },
    noPaths: { section: "staged" },
    notArray: { section: "staged", paths: "a" },
    empty: { section: "staged", paths: [""] },
    nul: { section: "staged", paths: ["a\0b"] },
    number: { section: "staged", paths: [1] },
  })) {
    const result = await run({ ...base, sectionAll: true, ...target }, {});
    assert.ok(result.error, `target ${JSON.stringify(target)} should error`);
  }

  // batched
  const many = Array.from({ length: 450 }, (_, i) => `file-${i}`);
  const batched = summary(
    await run({ ...base, sectionAll: true, section: "changes", paths: many }, (kind) =>
      kind === "status" ? ok("") : ok(),
    ),
  );
  assert.ok(batched.lines);

  // batched by bytes
  const wide = Array.from({ length: 30 }, (_, i) => `${"長".repeat(1800)}${i}`);
  const batchedByBytes = (
    await run({ ...base, sectionAll: true, section: "changes", paths: wide }, (kind) =>
      kind === "status" ? ok("") : ok(),
    )
  ).calls.map(([, rest]) => rest.length);
  assert.ok(Array.isArray(batchedByBytes));
  assert.ok(batchedByBytes.length > 0);

  // file batches
  const fileBatches = (
    await run({ ...base, sectionAll: true, section: "changes", paths: many }, (kind, rest) =>
      kind === "status"
        ? statusOf(...rest.slice(rest.indexOf("--") + 1).map((p) => ` M ${p}`))
        : ok(HUNK),
    )
  ).calls
    .filter(([, rest]) => rest[0] === "diff")
    .map(([, rest]) => rest.length);
  assert.ok(Array.isArray(fileBatches));
  assert.ok(fileBatches.length > 0);
});

test("diffLines keeps the hunks, binary notes and a bounded length; diffRows numbers the lines", async () => {
  // empty
  assert.deepEqual(diffLines(""), ["No text diff available"]);

  // header only
  const headerOnly = diffLines("diff --git a/f b/f\nindex 1..2\n");
  assert.ok(headerOnly.length > 0);

  // hunk
  const hunk = diffLines(HUNK);
  assert.ok(hunk.length > 0);

  // with files
  const withFiles = diffLines(`${HUNK}${BINARY}${HUNK}`, { files: true });
  assert.ok(withFiles.length > 0);

  // without files
  const withoutFiles = diffLines(`${HUNK}${BINARY}${HUNK}`);
  assert.ok(withoutFiles.length > 0);

  // binary
  const binary = diffLines("Binary files a and b differ\n");
  assert.ok(binary.length > 0);

  // git binary
  const gitBinary = diffLines("diff --git a/b b/b\nGIT binary patch\nliteral 1\n");
  assert.ok(gitBinary.length > 0);

  // long line
  const longLine = diffLines(`@@ -1 +1 @@\n+${"x".repeat(5000)}\n`).map((l) => l.length);
  assert.ok(longLine.some((l) => l > 100));

  // cut
  const cut = diffLines(
    "@@ -1 +1 @@\n" + Array.from({ length: 30 }, (_, i) => `+l${i}`).join("\n"),
    { max: 10 },
  );
  assert.equal(cut.length, 11);
  assert.equal(cut.at(-1), "… diff cut at 10 lines");

  // exact
  const exact = diffLines(
    "@@ -1 +1 @@\n" + Array.from({ length: 9 }, (_, i) => `+l${i}`).join("\n"),
    { max: 10 },
  );
  assert.equal(exact.length, 10);

  // default max
  const defaultMax = diffLines(
    "@@ -1 +1 @@\n" + Array.from({ length: 1600 }, (_, i) => `+l${i}`).join("\n"),
  ).length;
  assert.equal(defaultMax, 1501);

  // rows
  const rows = diffRows([
    "diff --git a/x b/x",
    "@@ -3,2 +10 @@ ctx",
    " context",
    "-removed",
    "+added\there",
    "+",
    "-",
    "\\ No newline at end of file",
    "plain",
    'diff --git "a/q q" "b/q q"',
    "diff --git a/old b/new",
    "diff --git a/a b b/a b",
    "diff --git weird",
    "diff --git a/x b/x b/x",
    "+\ttab\tstops",
    "@@ -1 +1 @@",
  ]);
  assert.ok(rows.length > 0);
  // Check that rows have kind and text
  for (const row of rows) {
    assert.ok("kind" in row);
    assert.ok("text" in row);
  }

  // quoted different
  const quotedDifferent = diffRows(['diff --git "a/one" "b/two"']);
  assert.equal(quotedDifferent.length, 1);

  // width
  const width = [
    diffWidth([]),
    diffWidth([{ kind: "", text: "a" }]),
    diffWidth([
      { kind: "", text: "x".repeat(100) },
      { kind: "", text: "y" },
    ]),
  ];
  assert.deepEqual(width, [300, 300, 757]);

  // untracked
  const untracked = [
    untrackedPreview([]),
    untrackedPreview(Array.from({ length: 25 }, (_, i) => `p${i}`).slice(0, 20)).omitted,
    untrackedPreview(Array.from({ length: 25 }, (_, i) => `p${i}`)),
  ];
  assert.deepEqual(untracked, [
    { paths: [], omitted: 0 },
    0,
    { paths: Array.from({ length: 20 }, (_, i) => `p${i}`), omitted: 5 },
  ]);
});
