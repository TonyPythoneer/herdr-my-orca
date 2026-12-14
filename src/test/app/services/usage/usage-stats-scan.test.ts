import { afterAll, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { appendFile, mkdir, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { USAGE_STATS__PARSE_BATCH_FILES } from "@/settings/system-settings/usage-stats-policy";

const dirs = vi.hoisted(() => ({
  root: "",
  bin: "",
  exitCodes: [] as number[],
  writeTextFile: null as
    | null
    | ((path: string, text: string, expected: string | null) => Promise<void>),
}));

vi.mock("@/test/stubs/herdr.ts", async () => {
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir: tmp } = await import("node:os");
  dirs.root = mkdtempSync(`${tmp()}/usage-stats-scan-`);
  return {
    appHome: () => dirs.root,
    exec: (command: string, args: string[], options?: { timeout?: number }) =>
      new Promise((resolve) =>
        execFile(
          command,
          args,
          {
            timeout: options?.timeout,
            env: {
              ...process.env,
              PATH: dirs.bin ? `${dirs.bin}:${process.env.PATH}` : process.env.PATH,
              CLAUDE_CONFIG_DIR: `${dirs.root}/claude`,
              OMP_CODING_AGENT_DIR: `${dirs.root}/omp`,
            },
          },
          (error, stdout, stderr) => {
            const code = error ? Number(error.code) || 1 : 0;
            dirs.exitCodes.push(code);
            resolve({ code, stdout, stderr });
          },
        ),
      ),
    readTextFile: async (path: string) => readFile(path, "utf8").catch(() => null),
    writeTextFile: async (path: string, text: string, expected: string | null) => {
      if (dirs.writeTextFile) return dirs.writeTextFile(path, text, expected);
      const current = await readFile(path, "utf8").catch(() => null);
      if (current !== expected) throw new Error("stale snapshot");
      await writeFile(path, text);
      return null;
    },
    knownAgents: async () => [],
  };
});

import {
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
const record = (session: string, id: string, output: number): string =>
  `${JSON.stringify({
    type: "assistant",
    timestamp: at,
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

async function seedCacheAndSession() {
  await rm(USAGE_STATS_PATH, { force: true });
  await rm(join(dirs.root, "omp"), { recursive: true, force: true });
  await scanUsage(["omp"], await readUsageCache());
  const previous = await readUsageCache();
  assert.ok(previous.text);
  const sessions = join(dirs.root, "omp/sessions");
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

afterAll(async () => {
  await rm(dirs.root, { recursive: true, force: true });
});

test("Claude messages count once across content blocks, resumed sessions and rescans", async () => {
  const project = join(dirs.root, "claude/projects/p");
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

  assert.deepEqual(await total(), [11 + 21 + 41, 2]);
  assert.deepEqual(await total(), [11 + 21 + 41, 2], "an unchanged rescan adds nothing");

  await appendFile(a, record("a", "4", 80));
  assert.deepEqual(await total(), [11 + 21 + 41 + 81, 2], "the grown owner keeps its messages");

  await appendFile(b, record("b", "5", 160));
  assert.deepEqual(await total(), [11 + 21 + 41 + 81 + 161, 2], "the grown copy still skips them");
});

test("deleting a duplicate owner reparses the surviving Claude transcript", async () => {
  await rm(join(dirs.root, "claude"), { recursive: true, force: true });
  await rm(USAGE_STATS_PATH, { force: true });
  await rm(join(dirs.root, "usage-stats-claude-keys.tsv"), { force: true });
  const project = join(dirs.root, "claude/projects/deleted-owner");
  await mkdir(project, { recursive: true });
  const owner = join(project, "a.jsonl");
  const survivor = join(project, "b.jsonl");
  await writeFile(owner, record("a", "1", 10) + record("a", "2", 20));
  await writeFile(survivor, record("b", "1", 10) + record("b", "3", 40));
  const older = new Date(Date.now() - 3_600_000);
  await utimes(owner, older, older);

  const first = await scanUsage(["claude"], await readUsageCache());
  assert.equal(summarizeUsage(first.cache, ["claude"], "24h", Date.now()).total, 11 + 21 + 41);
  const indexPath = join(dirs.root, "usage-stats-claude-keys.tsv");
  const indexedOwner = (await readFile(indexPath, "utf8"))
    .split("\n")
    .map((line) => line.split("\t"))
    .find(([key]) => key === "msg_1:req_1")?.[1];
  assert.ok(indexedOwner);

  await rm(indexedOwner);
  const second = await scanUsage(["claude"], await readUsageCache());
  const survivingMessageTotal = indexedOwner === owner ? 11 + 41 : 11 + 21;
  assert.deepEqual(
    [
      summarizeUsage(second.cache, ["claude"], "24h", Date.now()).total,
      summarizeUsage(second.cache, ["claude"], "24h", Date.now()).sessions,
    ],
    [survivingMessageTotal, 1],
  );
  assert.equal(
    (await readFile(join(dirs.root, "usage-stats-claude-keys.tsv"), "utf8")).includes(
      "__REBUILD_PENDING__",
    ),
    false,
  );
});

test("a header-only Claude index rebuilds before parsing a new duplicate", async () => {
  await rm(join(dirs.root, "claude"), { recursive: true, force: true });
  await rm(USAGE_STATS_PATH, { force: true });
  await rm(join(dirs.root, "usage-stats-claude-keys.tsv"), { force: true });
  const project = join(dirs.root, "claude/projects/incomplete-index");
  await mkdir(project, { recursive: true });
  const owner = join(project, "owner.jsonl");
  await writeFile(owner, record("owner", "1", 10));
  const initial = await scanUsage(["claude"], await readUsageCache());
  const expectedTotal = summarizeUsage(initial.cache, ["claude"], "24h", Date.now()).total;
  const indexPath = join(dirs.root, "usage-stats-claude-keys.tsv");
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

test("a failed Claude cache write keeps the rebuild pending for retry", async () => {
  await rm(join(dirs.root, "claude"), { recursive: true, force: true });
  await rm(USAGE_STATS_PATH, { force: true });
  await rm(join(dirs.root, "usage-stats-claude-keys.tsv"), { force: true });
  const project = join(dirs.root, "claude/projects/retry-owner");
  await mkdir(project, { recursive: true });
  const owner = join(project, "a.jsonl");
  const survivor = join(project, "b.jsonl");
  await writeFile(owner, record("a", "1", 10));
  await writeFile(survivor, record("b", "1", 10) + record("b", "3", 40));
  const older = new Date(Date.now() - 3_600_000);
  await utimes(owner, older, older);
  await scanUsage(["claude"], await readUsageCache());
  const indexPath = join(dirs.root, "usage-stats-claude-keys.tsv");
  const indexedOwner = (await readFile(indexPath, "utf8"))
    .split("\n")
    .map((line) => line.split("\t"))
    .find(([key]) => key === "msg_1:req_1")?.[1];
  assert.ok(indexedOwner);
  await rm(indexedOwner);
  const expectedTotal = indexedOwner === owner ? 11 + 41 : 11;

  const previous = await readUsageCache();
  dirs.writeTextFile = async () => {
    throw new Error("disk unavailable");
  };
  try {
    const failed = await scanUsage(["claude"], previous);
    assert.deepEqual(failed, previous);
    assert.equal(
      (await readFile(join(dirs.root, "usage-stats-claude-keys.tsv"), "utf8")).includes(
        "__REBUILD_PENDING__",
      ),
      true,
    );
    assert.equal((await readUsageCache()).text, previous.text);
  } finally {
    dirs.writeTextFile = null;
  }

  const retried = await scanUsage(["claude"], await readUsageCache());
  assert.equal(summarizeUsage(retried.cache, ["claude"], "24h", Date.now()).total, expectedTotal);
  assert.equal(
    (await readFile(join(dirs.root, "usage-stats-claude-keys.tsv"), "utf8")).includes(
      "__REBUILD_PENDING__",
    ),
    false,
  );
});

test("a missing log folder leaves the cache empty", async () => {
  const stored = await scanUsage(["omp"], {
    cache: { version: 1, files: {} },
    text: null,
    freebuff: { version: 1, agent: "freebuff", exportedAt: 0, importSig: "", rows: [] },
    freebuffText: null,
  });
  assert.deepEqual(stored.cache.files, {});
});

test.each([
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
    await rm(join(dirs.root, "claude"), { recursive: true, force: true });
    await rm(USAGE_STATS_PATH, { force: true });
    const indexPath = join(dirs.root, "usage-stats-claude-keys.tsv");
    await rm(indexPath, { force: true });
    const project = join(dirs.root, "claude/projects/interrupted");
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
    const bin = join(dirs.root, "bin", failure);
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

    dirs.bin = bin;
    dirs.exitCodes = [];
    try {
      const result = await scanUsage(["claude"], previous);
      assert.deepEqual(
        dirs.exitCodes.filter((code) => code !== 0),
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
      dirs.bin = "";
    }

    const retried = await scanUsage(["claude"], await readUsageCache());
    assert.equal(summarizeUsage(retried.cache, ["claude"], "24h", Date.now()).total, expectedTotal);
    assert.equal((await readFile(indexPath, "utf8")).includes("__REBUILD_PENDING__"), false);
  },
);

test("a newer cache written after the scan snapshot remains intact", async () => {
  const previous = await seedCacheAndSession();
  const newerText = JSON.stringify({
    version: previous.cache.version,
    files: { "writer.jsonl": { sig: "newer", agent: "omp", rows: [] } },
  });
  let writes = 0;
  dirs.writeTextFile = async (path, text, expected) => {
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
    dirs.writeTextFile = null;
  }
});

test("a failed recovery write leaves the existing cache unchanged", async () => {
  const previous = await seedCacheAndSession();
  const original = previous.text;
  let writes = 0;
  dirs.writeTextFile = async (path, _text, expected) => {
    writes++;
    assert.equal(await readFile(path, "utf8"), expected);
    throw new Error("disk unavailable");
  };
  try {
    await scanUsage(["omp"], previous);
    assert.equal(writes, 2);
    assert.equal(await readFile(USAGE_STATS_PATH, "utf8"), original);
  } finally {
    dirs.writeTextFile = null;
  }
});

test("freebuff inbox is imported into the ledger without touching usage-stats.json", async () => {
  await rm(USAGE_STATS_FREEBUFF_PATH, { force: true });
  await rm(USAGE_STATS_FREEBUFF_IMPORT_PATH, { force: true });
  await rm(USAGE_STATS_PATH, { force: true });
  const rows = [dayRow(1, 200), dayRow(0, 100)];
  const inbox = JSON.stringify({ version: 1, agent: "freebuff", exportedAt: Date.now(), rows });
  await writeFile(USAGE_STATS_FREEBUFF_IMPORT_PATH, inbox);

  const stored = await scanUsage([], emptyStored());
  assert.deepEqual(stored.freebuff.rows, rows);
  assert.equal(await readFile(USAGE_STATS_FREEBUFF_PATH, "utf8"), JSON.stringify(stored.freebuff));
  const mainText = await readFile(USAGE_STATS_PATH, "utf8");
  assert.ok(!mainText.includes("freebuff"));

  const d30 = summarizeUsage(stored.cache, ["freebuff"], "30d", Date.now(), stored.freebuff.rows);
  assert.equal(d30.total, 300);
  assert.equal(d30.providers.find((p) => p.agent === "freebuff")?.sessions, 2);
  const d24 = summarizeUsage(stored.cache, ["freebuff"], "24h", Date.now(), stored.freebuff.rows);
  assert.equal(d24.total, 0);

  await rm(USAGE_STATS_FREEBUFF_IMPORT_PATH, { force: true });
  const reread = await readUsageCache();
  assert.deepEqual(reread.freebuff.rows, rows);
  const rescanned = await scanUsage([], reread);
  assert.deepEqual(rescanned.freebuff.rows, rows);
});

test("importFreebuffUsage imports the inbox without a full scan", async () => {
  await rm(USAGE_STATS_FREEBUFF_PATH, { force: true });
  await rm(USAGE_STATS_FREEBUFF_IMPORT_PATH, { force: true });
  await rm(USAGE_STATS_PATH, { force: true });
  const rows = [dayRow(1, 200), dayRow(0, 100)];
  await writeFile(
    USAGE_STATS_FREEBUFF_IMPORT_PATH,
    JSON.stringify({ version: 1, agent: "freebuff", exportedAt: Date.now(), rows }),
  );
  const stored = await importFreebuffUsage(emptyStored());
  assert.deepEqual(stored.freebuff.rows, rows);
  assert.equal(await readFile(USAGE_STATS_FREEBUFF_PATH, "utf8"), JSON.stringify(stored.freebuff));
  await assert.rejects(readFile(USAGE_STATS_PATH, "utf8"));
});

test("a bad freebuff inbox leaves the ledger empty and never throws", async () => {
  await rm(USAGE_STATS_FREEBUFF_PATH, { force: true });
  await writeFile(USAGE_STATS_FREEBUFF_IMPORT_PATH, "not json");
  const stored = await scanUsage([], emptyStored());
  assert.deepEqual(stored.freebuff.rows, []);
  await rm(USAGE_STATS_FREEBUFF_IMPORT_PATH, { force: true });
});
