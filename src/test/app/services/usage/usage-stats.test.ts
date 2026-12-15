import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  changedFiles,
  emptyUsageCache,
  formatCompactTokens,
  mergeUsage,
  niceAxisMax,
  parseExtract,
  parseExtractDetailed,
  parseListing,
  parseOpencode,
  parseUsageCache,
  summarizeUsage,
  usageBuckets,
  type UsageCache,
  type UsageRow,
} from "@/app/models/usage-stats";

const HOUR = 3_600_000;
const T0 = "2026-12-03T07:41:30.861Z";
const H0 = Math.floor(Date.parse(T0) / HOUR);
const tsv = (...lines: (string | number)[][]): string => lines.map((l) => l.join("\t")).join("\n");

test.for([
  [0, "0"],
  [-5, "0"],
  [999, "999"],
  [148_000, "148K"],
  [999_950, "1M"],
  [1_480_000, "1.48M"],
  [14_000_000, "14M"],
  [37_000_000, "37M"],
  [222_000_000, "222M"],
  [1_050_000_000, "1.05B"],
  [1_500_000_000, "1.50B"],
  [12_400_000_000, "12.4B"],
] as const)("formatCompactTokens(%d) is %s", ([value, expected]) => {
  assert.equal(formatCompactTokens(value), expected);
});

test.for([
  [1_170_000_000, 3, 1_500_000_000],
  [864_000_000, 3, 1_500_000_000],
  [90, 3, 150],
  [0, 3, 0],
] as const)("niceAxisMax(%d, %d) is %d", ([max, steps, expected]) => {
  assert.equal(niceAxisMax(max, steps), expected);
});

test("a listing line keeps tabs inside the path and builds a size:mtime signature", () => {
  assert.deepEqual(
    parseListing("claude\t10\t20\t/a/b c.jsonl\n\nbad\nopencode\t5\t6\t/x\ty.db\n"),
    [
      { agent: "claude", sig: "10:20", mtime: 20, path: "/a/b c.jsonl" },
      { agent: "opencode", sig: "5:6", mtime: 6, path: "/x\ty.db" },
    ],
  );
});

test("a listing line without a numeric mtime keeps a zero timestamp", () => {
  assert.deepEqual(parseListing("claude\t10\tabc\t/p/file.jsonl"), [
    { agent: "claude", sig: "10:abc", mtime: 0, path: "/p/file.jsonl" },
  ]);
});

test("a session falls back to the file name and then to the full path", () => {
  const stdout = tsv(
    ["F", "/p/named.jsonl"],
    ["c", T0, "claude-opus-5-5", "m1:r1", "", 5, 0, 0, 0],
    ["F", "/p/"],
    ["c", T0, "claude-opus-5-5", "m2:r2", "", 7, 0, 0, 0],
  );
  assert.deepEqual(Object.fromEntries(parseExtract(stdout, 0)), {
    "/p/named.jsonl": [[H0, "claude-opus-5-5", "named", 5, 0, 0, 0]],
    "/p/": [[H0, "claude-opus-5-5", "/p/", 7, 0, 0, 0]],
  });
});

test("lines with missing fields are ignored instead of failing the extract", () => {
  const stdout = tsv(["F", "/p/s.jsonl"], ["c"], ["m"], ["t"], ["p"], [""], ["unknown", "x"]);
  assert.deepEqual(parseExtract(stdout, 0).get("/p/s.jsonl"), []);
});

test("changed files skip unchanged ones and come oldest first", () => {
  const cache: UsageCache = {
    version: 1,
    files: {
      "/same": { sig: "1:1", agent: "claude", rows: [] },
      "/moved": { sig: "1:1", agent: "pi", rows: [] },
    },
  };
  const listed = parseListing(
    [
      "claude\t1\t1\t/same",
      "claude\t2\t9\t/new",
      "claude\t1\t1\t/moved",
      "codex\t3\t5\t/grown",
    ].join("\n"),
  );
  assert.deepEqual(
    changedFiles(cache, listed).map((file) => file.path),
    ["/moved", "/grown", "/new"],
  );
});

test("Claude records sum per hour, model and session; synthetic and empty ones drop", () => {
  const stdout = tsv(
    ["F", "/p/s1.jsonl"],
    ["c", T0, "claude-opus-5-5", "m1:r1", "s1", 2, 100, 30, 5],
    ["c", T0, "claude-opus-5-5", "m2:r2", "s1", 1, 50, 0, 7],
    ["c", T0, "<synthetic>", "m3:r3", "s1", 9, 9, 9, 9],
    ["c", T0, "claude-haiku-5-5", "m4:r4", "", 0, 0, 0, 0],
    ["F", "/p/empty.jsonl"],
  );
  assert.deepEqual(Object.fromEntries(parseExtract(stdout, 0)), {
    "/p/s1.jsonl": [[H0, "claude-opus-5-5", "s1", 3, 150, 30, 12]],
    "/p/empty.jsonl": [],
  });
});

test.for([
  ["inside", 150, 30],
  ["outside", 160, 40],
  ["unlogged", "", 30],
] as const)(
  "Codex splits cached tokens out of input when cache writes are %s",
  ([, total, uncached]) => {
    const stdout = tsv(
      ["F", "/c/rollout-a.jsonl"],
      ["m", "gpt-6.2-sol"],
      ["t", T0, 250, 140, 100, 10, 10, total],
    );
    assert.deepEqual(parseExtract(stdout, 0).get("/c/rollout-a.jsonl"), [
      [H0, "gpt-6.2-sol", "rollout-a", uncached, 100, 10, 10],
    ]);
  },
);

test("Codex counts each request once and follows the model of the latest turn", () => {
  const stdout = tsv(
    ["F", "/c/rollout-a.jsonl"],
    ["m", "gpt-6-luna"],
    ["t", T0, 100, 90, 60, 0, 10, 100],
    ["t", T0, 100, 90, 60, 0, 10, 100],
    ["m", "gpt-6.2-sol"],
    ["t", T0, 250, 140, 100, 0, 10, 150],
  );
  assert.deepEqual(parseExtract(stdout, 0).get("/c/rollout-a.jsonl"), [
    [H0, "gpt-6-luna", "rollout-a", 30, 60, 0, 10],
    [H0, "gpt-6.2-sol", "rollout-a", 40, 100, 0, 10],
  ]);
});

test("Pi records use the file name as the session and skip hours before the window", () => {
  const stdout = tsv(
    ["F", "/pi/2026_abc.jsonl"],
    ["p", T0, "kilo-auto/free", 10, 20, 0, 3],
    ["p", "2020-01-01T00:00:00Z", "old", 1, 1, 1, 1],
    ["p", "not a time", "bad", 1, 1, 1, 1],
  );
  assert.deepEqual(parseExtract(stdout, H0 - 24).get("/pi/2026_abc.jsonl"), [
    [H0, "kilo-auto/free", "2026_abc", 10, 20, 0, 3],
  ]);
});

test("OpenCode rows keep their session and an unknown model is named", () => {
  assert.deepEqual(
    parseOpencode("/db", tsv([H0, "", "ses_1", 1, 2, 3, 4], ["short"]), 0).get("/db"),
    [[H0, "unknown", "ses_1", 1, 2, 3, 4]],
  );
});

test("merging keeps unscanned agents, unread changed files and drops unlisted or expired rows", () => {
  const row = (hour: number): UsageRow => [hour, "m", "s", 1, 0, 0, 0];
  const cache: UsageCache = {
    version: 1,
    files: {
      "/kept-agent": { sig: "1:1", agent: "pi", rows: [row(H0)] },
      "/gone": { sig: "1:1", agent: "claude", rows: [row(H0)] },
      "/failed": { sig: "1:1", agent: "claude", rows: [row(H0)] },
      "/fresh": { sig: "1:1", agent: "claude", rows: [row(H0 - 100), row(H0)] },
    },
  };
  const listed = parseListing(
    ["claude\t2\t2\t/failed", "claude\t1\t1\t/fresh", "claude\t3\t3\t/new"].join("\n"),
  );
  const next = mergeUsage(
    cache,
    listed,
    new Map([["/new", { rows: [row(H0)] }]]),
    new Set(["claude"]),
    H0 - 10,
  );
  assert.deepEqual(next.files, {
    "/kept-agent": { sig: "1:1", agent: "pi", rows: [row(H0)] },
    "/failed": { sig: "1:1", agent: "claude", rows: [row(H0)] },
    "/fresh": { sig: "1:1", agent: "claude", rows: [row(H0)] },
    "/new": { sig: "3:3", agent: "claude", rows: [row(H0)] },
  });
});

test("an incremental extract resumes Codex cumulative totals and reports the consumed offset", () => {
  const full = parseExtractDetailed(
    tsv(
      ["F", "/c/rollout-a.jsonl"],
      ["m", "gpt-6.2-sol"],
      ["t", T0, 250, 140, 100, 10, 10, 150],
      ["O", "/c/rollout-a.jsonl", 123],
    ),
    0,
  );
  assert.deepEqual(full.get("/c/rollout-a.jsonl")?.cursor, {
    offset: 123,
    total: 250,
    model: "gpt-6.2-sol",
  });
  const cursor = full.get("/c/rollout-a.jsonl")?.cursor;
  assert.ok(cursor);
  const tail = parseExtractDetailed(
    tsv(
      ["F", "/c/rollout-a.jsonl"],
      ["t", T0, 400, 200, 120, 10, 20, 180],
      ["O", "/c/rollout-a.jsonl", 200],
    ),
    0,
    new Map([["/c/rollout-a.jsonl", cursor]]),
  );
  assert.deepEqual(tail.get("/c/rollout-a.jsonl")?.rows, [
    [H0, "gpt-6.2-sol", "rollout-a", 30, 120, 10, 20],
  ]);
  assert.deepEqual(tail.get("/c/rollout-a.jsonl")?.cursor, {
    offset: 200,
    total: 400,
    model: "gpt-6.2-sol",
  });
});

test("merging an incremental parse adds tail rows to the cached file rows", () => {
  const cache: UsageCache = {
    version: 1,
    files: {
      "/a": {
        sig: "1:1",
        agent: "claude",
        rows: [[H0, "opus", "s1", 10, 0, 0, 0]],
        cursor: { offset: 50, total: -1, model: "" },
      },
    },
  };
  const listed = parseListing("claude\t2\t2\t/a");
  const next = mergeUsage(
    cache,
    listed,
    new Map([
      [
        "/a",
        {
          rows: [
            [H0, "opus", "s1", 5, 0, 0, 0],
            [H0, "opus", "s2", 7, 0, 0, 0],
          ],
          cursor: { offset: 80, total: -1, model: "" },
          incremental: true,
        },
      ],
    ]),
    new Set(["claude"]),
    H0 - 10,
  );
  assert.deepEqual(next.files["/a"], {
    sig: "2:2",
    agent: "claude",
    rows: [
      [H0, "opus", "s1", 15, 0, 0, 0],
      [H0, "opus", "s2", 7, 0, 0, 0],
    ],
    cursor: { offset: 80, total: -1, model: "" },
  });
});

test.for([
  ["", "empty"],
  ["{", "broken"],
  ['{"version":99,"files":{}}', "old version"],
] as const)("an unreadable cache (%s, %s) starts empty", ([text]) => {
  assert.deepEqual(parseUsageCache(text), emptyUsageCache());
});

test.for([
  ["24h", 24],
  ["7d", 7],
  ["30d", 30],
  ["90d", 90],
] as const)("%s has %d chronological buckets ending now", ([range, length]) => {
  const now = Date.parse(T0);
  const buckets = usageBuckets(range, now);
  assert.equal(buckets.length, length);
  assert.ok(buckets.every((b, i) => i === 0 || b.start > buckets[i - 1].start));
  assert.ok(buckets[length - 1].start <= now && now - buckets[length - 1].start < 86_400_000);
});

test("the summary splits tokens by agent, type, model and bucket within the range", () => {
  const now = Date.parse(T0);
  const cache: UsageCache = {
    version: 1,
    files: {
      "/a": {
        sig: "",
        agent: "claude",
        rows: [
          [H0, "opus", "s1", 10, 70, 10, 10],
          [H0 - 1, "opus", "s2", 0, 0, 0, 100],
        ],
      },
      "/b": { sig: "", agent: "codex", rows: [[H0, "luna", "r1", 50, 0, 0, 50]] },
      "/old": { sig: "", agent: "codex", rows: [[H0 - 24 * 40, "luna", "r0", 999, 0, 0, 0]] },
      "/off": { sig: "", agent: "pi", rows: [[H0, "kilo", "p", 5, 0, 0, 0]] },
    },
  };
  const summary = summarizeUsage(cache, ["claude", "codex", "opencode"], "24h", now);
  assert.equal(summary.total, 300);
  assert.equal(summary.sessions, 3);
  assert.deepEqual(summary.totals, { input: 60, cacheRead: 70, cacheWrite: 10, output: 160 });
  assert.deepEqual(
    summary.providers.map(({ agent, tokens, sessions, share }) => [
      agent,
      tokens,
      sessions,
      Math.round(share),
    ]),
    [
      ["claude", 200, 2, 67],
      ["codex", 100, 1, 33],
      ["opencode", 0, 0, 0],
    ],
  );
  assert.deepEqual(
    summary.models.map((m) => [m.agent, m.model, m.tokens]),
    [
      ["claude", "opus", 200],
      ["codex", "luna", 100],
    ],
  );
  assert.deepEqual(summary.buckets.at(-1)?.byAgent, { claude: 100, codex: 100 });
  assert.deepEqual(summary.buckets.at(-2)?.byAgent, { claude: 100 });
  assert.equal(summarizeUsage(cache, ["codex"], "90d", now).total, 1099);
});

test("daily summaries skip rows outside every bucket and order equal models by name", () => {
  const now = Date.parse(T0);
  const cache: UsageCache = {
    version: 1,
    files: {
      "/a": {
        sig: "",
        agent: "claude",
        rows: [
          [H0 - 24 * 400, "ancient", "s0", 10, 0, 0, 0],
          [H0, "zulu", "s1", 10, 0, 0, 0],
          [H0, "alpha", "s2", 10, 0, 0, 0],
        ],
      },
    },
  };
  const summary = summarizeUsage(cache, ["claude"], "7d", now);

  assert.equal(summary.total, 20);
  assert.deepEqual(
    summary.models.map((model) => model.model),
    ["alpha", "zulu"],
  );
});
