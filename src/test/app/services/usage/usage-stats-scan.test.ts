import { afterAll, afterEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { appendFile, mkdir, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { USAGE_STATS__PARSE_BATCH_FILES } from "@/settings/system-settings/usage-stats-policy";
import {
  BASE_ROOT,
  usageLocalPath,
  usageScanStorage,
  withUsageScanRoot,
  type UsageScanStore,
} from "@/test/support/usage-scan-harness";

vi.mock("@/test/stubs/herdr.ts", async () => {
  const harness = await import("@/test/support/usage-scan-harness");
  return {
    appHome: () => harness.harnessAppHome(),
    exec: (command: string, args: string[], options?: { timeout?: number }) =>
      harness.harnessExec(command, args, options),
    readTextFile: (path: string) => harness.harnessReadTextFile(path),
    writeTextFile: (path: string, text: string, expected: string | null) =>
      harness.harnessWriteTextFile(path, text, expected),
    knownAgents: async () => [],
  };
});

import {
  importFreebuffText,
  importFreebuffUsage,
  readUsageCache,
  scanUsage,
  USAGE_STATS_FREEBUFF_IMPORT_PATH,
  USAGE_STATS_FREEBUFF_PATH,
  USAGE_STATS_PATH,
} from "@/app/apis/system/usage-stats-scan";
import { summarizeUsage, type UsageRow } from "@/app/models/usage-stats";

const HOUR_MS = 3_600_000;
const dayRow = (daysAgo: number, tokens: number): UsageRow => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(0, 0, 0, 0);
  const label = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return [Math.floor(d.getTime() / HOUR_MS), "freebuff", `freebuff-${label}`, 0, 0, 0, tokens];
};
const emptyStored = () => ({
  cache: { version: 1 as const, files: {} },
  text: null,
  freebuff: {
    version: 1 as const,
    agent: "freebuff" as const,
    exportedAt: 0,
    importSig: "",
    rows: [],
  },
  freebuffText: null,
});

const at = new Date(Date.now() - 2 * 3_600_000).toISOString();
const record = (session: string, id: string, output: number, timestamp = at): string =>
  `${JSON.stringify({
    type: "assistant",
    timestamp,
    sessionId: session,
    requestId: `req_${id}`,
    message: {
      id: `msg_${id}`,
      model: "claude-opus-5-5",
      usage: {
        input_tokens: 1,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
        output_tokens: output,
      },
    },
  })}\n`;

const cachePathFor = (root: string): string => usageLocalPath(root, USAGE_STATS_PATH);
const freebuffPathFor = (root: string): string => usageLocalPath(root, USAGE_STATS_FREEBUFF_PATH);
const freebuffImportPathFor = (root: string): string =>
  usageLocalPath(root, USAGE_STATS_FREEBUFF_IMPORT_PATH);
const keysPathFor = (root: string): string => join(root, "usage-stats-claude-keys.tsv");

async function seedCacheAndSession(root: string) {
  await rm(cachePathFor(root), { force: true });
  await rm(join(root, "omp"), { recursive: true, force: true });
  await scanUsage(["omp"], await readUsageCache());
  const previous = await readUsageCache();
  assert.ok(previous.text);
  const sessions = join(root, "omp/sessions");
  await mkdir(sessions, { recursive: true });
  await writeFile(
    join(sessions, "session.jsonl"),
    `${JSON.stringify({
      type: "message",
      timestamp: at,
      message: {
        role: "assistant",
        model: "model",
        usage: { input: 10, cacheRead: 0, cacheWrite: 0, output: 20 },
      },
    })}\n`,
  );
  return previous;
}

afterEach(async () => {
  const store = usageScanStorage.getStore();
  if (store) await rm(store.root, { recursive: true, force: true });
});

afterAll(async () => {
  await rm(BASE_ROOT, { recursive: true, force: true });
});

test.concurrent("Claude messages count once across content blocks, resumed sessions and rescans", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const project = join(root, "claude/projects/p");
    await mkdir(project, { recursive: true });
    const a = join(project, "a.jsonl");
    const b = join(project, "b.jsonl");

    await writeFile(a, record("a", "1", 10) + record("a", "1", 10) + record("a", "2", 20));

    await writeFile(b, record("b", "1", 10) + record("b", "3", 40));
    const old = new Date(Date.now() - 3_600_000);
    await utimes(a, old, old);

    const total = async (): Promise<[number, number]> => {
      const stored = await scanUsage(["claude"], await readUsageCache());
      const summary = summarizeUsage(stored.cache, ["claude"], "24h", Date.now());
      return [summary.total, summary.sessions];
    };

    const results: Array<[number, number]> = [];
    results.push(await total());
    results.push(await total());
    await appendFile(a, record("a", "4", 80));
    results.push(await total());
    await appendFile(b, record("b", "5", 160));
    results.push(await total());
    assert.deepEqual(results[0], [11 + 21 + 41, 2]);
    assert.deepEqual(results[1], [11 + 21 + 41, 2], "an unchanged rescan adds nothing");
    assert.deepEqual(results[2], [11 + 21 + 41 + 81, 2], "the grown owner keeps its messages");
    assert.deepEqual(results[3], [11 + 21 + 41 + 81 + 161, 2], "the grown copy still skips them");
  });
});

test.concurrent.each([
  { canned: false, appended: [["1", 10]], expectedTotal: 11 },
  {
    canned: false,
    appended: [
      ["1", 10],
      ["2", 20],
    ],
    expectedTotal: 11 + 21,
  },
  {
    canned: false,
    appended: [
      ["2", 20],
      ["2", 20],
      ["3", 40],
    ],
    expectedTotal: 11 + 21 + 41,
  },
  { canned: true, appended: [["1", 10]], expectedTotal: 11 },
  {
    canned: true,
    appended: [
      ["1", 10],
      ["2", 20],
    ],
    expectedTotal: 11 + 21,
  },
  {
    canned: true,
    appended: [
      ["2", 20],
      ["2", 20],
      ["3", 40],
    ],
    expectedTotal: 11 + 21 + 41,
  },
] as const)(
  "an appended Claude tail skips messages read before the cursor (canned $canned, $expectedTotal)",
  async ({ canned, appended, expectedTotal }) => {
    await withUsageScanRoot({ canned }, async (store) => {
      const project = join(store.root, "claude/projects/tail");
      await mkdir(project, { recursive: true });
      const transcript = join(project, "a.jsonl");
      await writeFile(transcript, record("a", "1", 10));
      const first = await scanUsage(["claude"], await readUsageCache());
      assert.equal(first.cache.files[transcript]?.cursor?.offset, record("a", "1", 10).length);

      await appendFile(
        transcript,
        appended.map(([id, output]) => record("a", id, output)).join(""),
      );
      const second = await scanUsage(["claude"], await readUsageCache());
      assert.equal(
        summarizeUsage(second.cache, ["claude"], "24h", Date.now()).total,
        expectedTotal,
      );
      const third = await scanUsage(["claude"], await readUsageCache());
      assert.equal(third.text, second.text);
    });
  },
);

test.concurrent("deleting a duplicate owner reparses the surviving Claude transcript", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const project = join(root, "claude/projects/deleted-owner");
    await mkdir(project, { recursive: true });
    const owner = join(project, "a.jsonl");
    const survivor = join(project, "b.jsonl");
    await writeFile(owner, record("a", "1", 10) + record("a", "2", 20));
    await writeFile(survivor, record("b", "1", 10) + record("b", "3", 40));
    const older = new Date(Date.now() - 3_600_000);
    await utimes(owner, older, older);

    const first = await scanUsage(["claude"], await readUsageCache());
    assert.equal(summarizeUsage(first.cache, ["claude"], "24h", Date.now()).total, 11 + 21 + 41);
    const indexPath = keysPathFor(root);
    const indexedOwner = (await readFile(indexPath, "utf8"))
      .split("\n")
      .map((line) => line.split("\t"))
      .find(([key]) => key === "msg_1:req_1")?.[1];
    assert.ok(indexedOwner);

    await rm(indexedOwner);
    const second = await scanUsage(["claude"], await readUsageCache());
    const survivingMessageTotal = indexedOwner === owner ? 11 + 41 : 11 + 21;
    const secondSummary = summarizeUsage(second.cache, ["claude"], "24h", Date.now());
    assert.deepEqual([secondSummary.total, secondSummary.sessions], [survivingMessageTotal, 1]);
    assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), false);
  });
});

test.concurrent("a header-only Claude index rebuilds before parsing a new duplicate", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const project = join(root, "claude/projects/incomplete-index");
    await mkdir(project, { recursive: true });
    const owner = join(project, "owner.jsonl");
    await writeFile(owner, record("owner", "1", 10));
    const initial = await scanUsage(["claude"], await readUsageCache());
    const expectedTotal = summarizeUsage(initial.cache, ["claude"], "24h", Date.now()).total;
    const indexPath = keysPathFor(root);
    assert.ok((await readFile(indexPath, "utf8")).includes(`F\t${owner}`));
    await writeFile(indexPath, "key\tfile\ttime\n");
    await writeFile(join(project, "duplicate.jsonl"), record("duplicate", "1", 50));

    const rebuilt = await scanUsage(["claude"], await readUsageCache());
    assert.equal(
      summarizeUsage(rebuilt.cache, ["claude"], "24h", Date.now()).total,
      expectedTotal,
      await readFile(indexPath, "utf8"),
    );
    assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), false);
  });
});

test.concurrent("a failed Claude cache write keeps the rebuild pending for retry", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const project = join(root, "claude/projects/retry-owner");
    await mkdir(project, { recursive: true });
    const owner = join(project, "a.jsonl");
    const survivor = join(project, "b.jsonl");
    await writeFile(owner, record("a", "1", 10));
    await writeFile(survivor, record("b", "1", 10) + record("b", "3", 40));
    const older = new Date(Date.now() - 3_600_000);
    await utimes(owner, older, older);
    await scanUsage(["claude"], await readUsageCache());
    const indexPath = keysPathFor(root);
    const indexedOwner = (await readFile(indexPath, "utf8"))
      .split("\n")
      .map((line) => line.split("\t"))
      .find(([key]) => key === "msg_1:req_1")?.[1];
    assert.ok(indexedOwner);
    await rm(indexedOwner);
    const expectedTotal = indexedOwner === owner ? 11 + 41 : 11;

    const previous = await readUsageCache();
    store.writeTextFile = async () => {
      throw new Error("disk unavailable");
    };
    try {
      const failedScan = await scanUsage(["claude"], previous);
      assert.deepEqual(failedScan, previous);
      assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), true);
      assert.equal((await readUsageCache()).text, previous.text);
    } finally {
      store.writeTextFile = null;
    }

    const retried = await scanUsage(["claude"], await readUsageCache());
    assert.equal(summarizeUsage(retried.cache, ["claude"], "24h", Date.now()).total, expectedTotal);
    assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), false);
  });
});

async function seedResumeRebuild(root: string) {
  const project = join(root, "claude/projects/resume-rebuild");
  await mkdir(project, { recursive: true });
  const earlier = new Date(Date.now() - 3_600_000);
  const fillerPaths: string[] = [];
  for (let i = 0; i < USAGE_STATS__PARSE_BATCH_FILES + 1; i++) {
    const path = join(project, `f${String(i).padStart(3, "0")}.jsonl`);
    await writeFile(path, "");
    await utimes(path, earlier, earlier);
    fillerPaths.push(path);
  }
  const owner = join(project, "a.jsonl");
  const survivor = join(project, "b.jsonl");
  await writeFile(owner, record("a", "1", 10));
  await writeFile(survivor, record("b", "1", 10) + record("b", "3", 40));
  const older = new Date(Date.now() - 1_800_000);
  await utimes(owner, older, older);
  return { fillerPaths, owner, survivor };
}

function failSecondCheckpointWrite(store: UsageScanStore, root: string): void {
  const checkpointPath = `${keysPathFor(root)}.checkpoint.json`;
  let checkpointWrites = 0;
  store.writeTextFile = async (path, text, expected) => {
    if (path === checkpointPath && ++checkpointWrites === 2)
      throw new Error("interrupted during rebuild");
    const current = await readFile(path, "utf8").catch(() => null);
    if (current !== expected) throw new Error("stale snapshot");
    await writeFile(path, text);
  };
}

test.concurrent.each([{ canned: true }, { canned: false }] as const)(
  "a Claude rebuild interrupted after a batch resumes without reparsing it (canned $canned)",
  async ({ canned }) => {
    await withUsageScanRoot({ canned }, async (store) => {
      const root = store.root;
      const { fillerPaths, owner, survivor } = await seedResumeRebuild(root);
      const initial = await scanUsage(["claude"], await readUsageCache());
      assert.equal(summarizeUsage(initial.cache, ["claude"], "24h", Date.now()).total, 11 + 41);
      const indexPath = keysPathFor(root);
      const indexedOwner = (await readFile(indexPath, "utf8"))
        .split("\n")
        .map((line) => line.split("\t"))
        .find(([key]) => key === "msg_1:req_1")?.[1];
      assert.equal(indexedOwner, owner);
      await rm(owner);

      const previous = await readUsageCache();
      failSecondCheckpointWrite(store, root);
      let interrupted: Awaited<ReturnType<typeof scanUsage>>;
      try {
        interrupted = await scanUsage(["claude"], previous);
      } finally {
        store.writeTextFile = null;
      }
      assert.deepEqual(interrupted, previous);
      assert.equal((await readUsageCache()).text, previous.text);
      assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), true);
      const checkpoint = JSON.parse(await readFile(`${indexPath}.checkpoint.json`, "utf8")) as {
        files: Record<string, unknown>;
      };
      assert.equal(Object.keys(checkpoint.files).length, USAGE_STATS__PARSE_BATCH_FILES);
      assert.ok(checkpoint.files[fillerPaths[0] ?? ""]);
      assert.equal(checkpoint.files[owner], undefined);
      assert.equal(checkpoint.files[survivor], undefined);

      const resumed = await scanUsage(["claude"], await readUsageCache());
      assert.equal(
        summarizeUsage(resumed.cache, ["claude"], "24h", Date.now()).total,
        11 + 41,
        await readFile(indexPath, "utf8"),
      );
      assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), false);
      assert.ok((await readFile(indexPath, "utf8")).includes(`F\t${survivor}`));
      await assert.rejects(readFile(`${indexPath}.checkpoint.json`, "utf8"));
      await assert.rejects(readFile(`${indexPath}.stage`, "utf8"));
      const rescanned = await scanUsage(["claude"], await readUsageCache());
      assert.equal(rescanned.text, resumed.text);
    });
  },
);

test.concurrent("a corrupt Claude checkpoint is discarded and the rebuild starts fresh", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const { owner, survivor } = await seedResumeRebuild(root);
    await scanUsage(["claude"], await readUsageCache());
    const indexPath = keysPathFor(root);
    await rm(owner);
    await writeFile(
      `${indexPath}.checkpoint.json`,
      JSON.stringify({
        version: 1,
        files: { [survivor]: { sig: "1:1", rows: [], cursor: null } },
      }),
    );
    await writeFile(`${indexPath}.stage`, "key\tfile\ttime\n");

    const rebuilt = await scanUsage(["claude"], await readUsageCache());
    assert.equal(summarizeUsage(rebuilt.cache, ["claude"], "24h", Date.now()).total, 11 + 41);
    assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), false);
    await assert.rejects(readFile(`${indexPath}.checkpoint.json`, "utf8"));
  });
});

test.concurrent("a checkpointed Claude file grown since the interruption is tailed after the resume", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const { fillerPaths, owner, survivor } = await seedResumeRebuild(root);
    await scanUsage(["claude"], await readUsageCache());
    await rm(owner);
    failSecondCheckpointWrite(store, root);
    try {
      await scanUsage(["claude"], await readUsageCache());
    } finally {
      store.writeTextFile = null;
    }
    await appendFile(fillerPaths[0] ?? "", record("filler", "99", 7));

    const resumed = await scanUsage(["claude"], await readUsageCache());
    assert.equal(
      summarizeUsage(resumed.cache, ["claude"], "24h", Date.now()).total,
      11 + 41,
      await readFile(keysPathFor(root), "utf8"),
    );
    const tailed = await scanUsage(["claude"], await readUsageCache());
    assert.equal(summarizeUsage(tailed.cache, ["claude"], "24h", Date.now()).total, 11 + 41 + 8);
    assert.ok((await readFile(keysPathFor(root), "utf8")).includes(`F\t${survivor}`));
  });
});

test.concurrent.each([{ canned: true }, { canned: false }] as const)(
  "an expired Claude owner leaving the listing does not trigger a rebuild (canned $canned)",
  async ({ canned }) => {
    await withUsageScanRoot({ canned }, async (store) => {
      const root = store.root;
      const project = join(root, "claude/projects/aged-owner");
      await mkdir(project, { recursive: true });
      const aged = join(project, "aged.jsonl");
      const current = join(project, "current.jsonl");
      const agedTimestamp = new Date(Date.now() - 95 * 86_400_000).toISOString();
      await writeFile(aged, record("aged", "old", 10, agedTimestamp));
      await writeFile(current, record("current", "1", 10));
      const initial = await scanUsage(["claude"], await readUsageCache());
      assert.equal(summarizeUsage(initial.cache, ["claude"], "90d", Date.now()).total, 11);
      const indexPath = keysPathFor(root);
      assert.ok((await readFile(indexPath, "utf8")).includes(`F\t${aged}`));

      const hundredDaysAgo = new Date(Date.now() - 100 * 86_400_000);
      await utimes(aged, hundredDaysAgo, hundredDaysAgo);
      const scanned = await scanUsage(["claude"], await readUsageCache());
      assert.equal(summarizeUsage(scanned.cache, ["claude"], "90d", Date.now()).total, 11);
      assert.equal(scanned.cache.files[aged], undefined);
      assert.ok((await readFile(indexPath, "utf8")).includes(`F\t${aged}`));
      assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), false);
    });
  },
);

test.concurrent.each([
  { temp: ".scan.AbC123" },
  { temp: ".next.Xyz789" },
  { temp: ".stage.stream.QwE456" },
  { temp: ".stage.next.ZxCVBN" },
] as const)("a leftover Claude temp $temp is cleaned on scan", async ({ temp }) => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const project = join(root, "claude/projects/temp-cleanup");
    await mkdir(project, { recursive: true });
    await writeFile(join(project, "a.jsonl"), record("a", "1", 10));
    const leftover = `${keysPathFor(root)}${temp}`;
    await writeFile(leftover, "abandoned");
    await scanUsage(["claude"], await readUsageCache());
    await assert.rejects(readFile(leftover, "utf8"));
  });
});

test.concurrent("a missing log folder leaves the cache empty", async () => {
  await withUsageScanRoot({ canned: true }, async () => {
    const stored = await scanUsage(["omp"], {
      cache: { version: 1, files: {} },
      text: null,
      freebuff: { version: 1, agent: "freebuff", exportedAt: 0, importSig: "", rows: [] },
      freebuffText: null,
    });
    assert.deepEqual(stored.cache.files, {});
  });
});

test.concurrent.each([
  {
    failure: "listing",
    emptyFiles: 0,
    alreadyPending: true,
    expectedShellCode: 7,
    expectedTotal: 42,
  },
  {
    failure: "transcript",
    emptyFiles: 0,
    alreadyPending: false,
    expectedShellCode: 1,
    expectedTotal: 42,
  },
  {
    failure: "later transcript",
    emptyFiles: USAGE_STATS__PARSE_BATCH_FILES,
    alreadyPending: true,
    expectedShellCode: 1,
    expectedTotal: 42,
  },
] as const)(
  "an incomplete Claude $failure preserves the cache and index for retry",
  async ({ failure, emptyFiles, alreadyPending, expectedShellCode, expectedTotal }) => {
    await withUsageScanRoot({ canned: false }, async (store) => {
      const root = store.root;
      const indexPath = keysPathFor(root);
      const project = join(root, "claude/projects/interrupted");
      await mkdir(project, { recursive: true });
      const transcript = join(project, "blocked.jsonl");
      await writeFile(transcript, record("session", "1", 10));
      const previous = await scanUsage(["claude"], await readUsageCache());
      const index = await readFile(indexPath, "utf8");
      const pending = `__REBUILD_PENDING__\t__REBUILD_PENDING__\t${at}\n`;
      if (alreadyPending) await appendFile(indexPath, pending);

      await writeFile(transcript, record("session", "1", 10) + record("session", "2", 30));
      const earlier = new Date(Date.now() - 3_600_000);
      await Promise.all(
        Array.from({ length: emptyFiles }, async (_, i) => {
          const path = join(project, `${i}.jsonl`);
          await writeFile(path, "");
          await utimes(path, earlier, earlier);
        }),
      );
      const bin = join(root, "bin", failure);
      await mkdir(bin, { recursive: true });
      if (failure === "listing") {
        await writeFile(join(project, "visible.jsonl"), "");
        await writeFile(
          join(bin, "find"),
          `#!/bin/sh\n/usr/bin/find "$@" | awk '!/blocked[.]jsonl$/'\nexit 7\n`,
          { mode: 0o755 },
        );
      } else {
        await writeFile(
          join(bin, "grep"),
          '#!/bin/sh\nfor arg do\n  case "$arg" in */blocked.jsonl) exit 2;; esac\ndone\nexec /usr/bin/grep "$@"\n',
          { mode: 0o755 },
        );
      }

      store.bin = bin;
      store.exitCodes.length = 0;
      try {
        const result = await scanUsage(["claude"], previous);
        assert.deepEqual(
          store.exitCodes.filter((code) => code !== 0),
          [expectedShellCode],
        );
        assert.deepEqual(result, previous);
        assert.equal((await readUsageCache()).text, previous.text);
        const interruptedIndex = await readFile(indexPath, "utf8");
        const pendingLines = interruptedIndex
          .split("\n")
          .filter((line) => line.startsWith("__REBUILD_PENDING__\t"));
        assert.equal(pendingLines.length, 1);
        assert.equal(interruptedIndex.replace(`${pendingLines[0]}\n`, ""), index);
        if (alreadyPending) assert.equal(interruptedIndex, index + pending);
      } finally {
        store.bin = "";
      }

      const retried = await scanUsage(["claude"], await readUsageCache());
      assert.equal(
        summarizeUsage(retried.cache, ["claude"], "24h", Date.now()).total,
        expectedTotal,
      );
      assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), false);
    });
  },
);

test.concurrent("a newer cache written after the scan snapshot remains intact", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const previous = await seedCacheAndSession(root);
    const newerText = JSON.stringify({
      version: previous.cache.version,
      files: { "writer.jsonl": { sig: "newer", agent: "omp", rows: [] } },
    });
    let writes = 0;
    store.writeTextFile = async (path, text, expected) => {
      writes++;
      if (writes === 1) await writeFile(path, newerText);
      const current = await readFile(path, "utf8").catch(() => null);
      if (current !== expected) throw new Error("stale snapshot");
      await writeFile(path, text);
    };
    try {
      await scanUsage(["omp"], previous);
      assert.equal(writes, 1);
      const stored = await readUsageCache();
      assert.equal(stored.text, newerText);
      assert.deepEqual(stored.cache.files["writer.jsonl"], {
        sig: "newer",
        agent: "omp",
        rows: [],
      });
    } finally {
      store.writeTextFile = null;
    }
  });
});

test.concurrent("a failed recovery write leaves the existing cache unchanged", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const previous = await seedCacheAndSession(root);
    const original = previous.text;
    let writes = 0;
    store.writeTextFile = async (path, _text, expected) => {
      writes++;
      assert.equal(await readFile(path, "utf8"), expected);
      throw new Error("disk unavailable");
    };
    try {
      await scanUsage(["omp"], previous);
      assert.equal(writes, 2);
      assert.equal(await readFile(cachePathFor(root), "utf8"), original);
    } finally {
      store.writeTextFile = null;
    }
  });
});

test.concurrent("freebuff inbox is imported into the ledger without touching usage-stats.json", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const rows = [dayRow(1, 200), dayRow(0, 100)];
    const inbox = JSON.stringify({ version: 1, agent: "freebuff", exportedAt: Date.now(), rows });
    await writeFile(freebuffImportPathFor(root), inbox);

    const stored = await scanUsage([], emptyStored());
    assert.deepEqual(stored.freebuff.rows, rows);
    assert.equal(await readFile(freebuffPathFor(root), "utf8"), JSON.stringify(stored.freebuff));
    const mainText = await readFile(cachePathFor(root), "utf8");
    assert.ok(!mainText.includes("freebuff"));

    const d30 = summarizeUsage(stored.cache, ["freebuff"], "30d", Date.now(), stored.freebuff.rows);
    assert.equal(d30.total, 300);
    assert.equal(d30.providers.find((p) => p.agent === "freebuff")?.sessions, 2);
    const d24 = summarizeUsage(stored.cache, ["freebuff"], "24h", Date.now(), stored.freebuff.rows);
    assert.equal(d24.total, 0);

    await rm(freebuffImportPathFor(root), { force: true });
    const reread = await readUsageCache();
    assert.deepEqual(reread.freebuff.rows, rows);
    const rescanned = await scanUsage([], reread);
    assert.deepEqual(rescanned.freebuff.rows, rows);
  });
});

test.concurrent("importFreebuffUsage imports the inbox without a full scan", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const rows = [dayRow(1, 200), dayRow(0, 100)];
    await writeFile(
      freebuffImportPathFor(root),
      JSON.stringify({ version: 1, agent: "freebuff", exportedAt: Date.now(), rows }),
    );
    const stored = await importFreebuffUsage(emptyStored());
    assert.deepEqual(stored.freebuff.rows, rows);
    assert.equal(await readFile(freebuffPathFor(root), "utf8"), JSON.stringify(stored.freebuff));
    await assert.rejects(readFile(cachePathFor(root), "utf8"));
  });
});

test.concurrent("a stale snapshot adopts the ledger written by a clipboard import", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    const rows = [dayRow(1, 200), dayRow(0, 100)];
    const text = JSON.stringify({ version: 1, agent: "freebuff", exportedAt: Date.now(), rows });
    const stale = emptyStored();
    await importFreebuffText(await readUsageCache(), text);
    assert.deepEqual((await readUsageCache()).freebuff.rows, rows);

    const adopted = await importFreebuffUsage(stale);
    assert.deepEqual(adopted.freebuff.rows, rows);
    assert.equal(
      summarizeUsage(adopted.cache, ["freebuff"], "30d", Date.now(), adopted.freebuff.rows).total,
      300,
    );
    assert.deepEqual((await scanUsage([], stale)).freebuff.rows, rows);
    await rm(freebuffImportPathFor(root), { force: true });
  });
});

test.concurrent("a bad freebuff inbox leaves the ledger empty and never throws", async () => {
  await withUsageScanRoot({ canned: true }, async (store) => {
    const root = store.root;
    await writeFile(freebuffImportPathFor(root), "not json");
    const stored = await scanUsage([], emptyStored());
    assert.deepEqual(stored.freebuff.rows, []);
    await rm(freebuffImportPathFor(root), { force: true });
  });
});

test.concurrent.each([{ canned: true }, { canned: false }] as const)(
  "DeepAI Code sessions count as their own agent (canned: $canned)",
  async ({ canned }) => {
    await withUsageScanRoot({ canned }, async (store) => {
      const sessions = join(store.root, ".deepai-code/userdata/deepai/pi/deepai/sessions/repo");
      await mkdir(sessions, { recursive: true });
      await writeFile(
        join(sessions, "session.jsonl"),
        `${JSON.stringify({
          type: "message",
          timestamp: at,
          message: {
            role: "assistant",
            model: "flint",
            usage: { input: 10, cacheRead: 3, cacheWrite: 0, output: 20 },
          },
        })}\n`,
      );
      const stored = await scanUsage(["deepai-code"], await readUsageCache());
      const summary = summarizeUsage(stored.cache, ["deepai-code"], "24h", Date.now());
      assert.deepEqual([summary.total, summary.sessions], [33, 1]);
    });
  },
);
