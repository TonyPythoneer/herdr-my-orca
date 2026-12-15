import {
  USAGE_STATS__CACHE_VERSION,
  type UsageStatsRange,
} from "@/settings/definitions/usage-stats-storage";

const HOUR_MS = 3_600_000;
const RANGE_DAYS: Readonly<Record<UsageStatsRange, number>> = {
  "24h": 1,
  "7d": 7,
  "30d": 30,
  "90d": 90,
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const UNKNOWN_MODEL = "unknown";

export type UsageRow = [number, string, string, number, number, number, number];
export type UsageFileCursor = { offset: number; total: number; model: string };
export type UsageFile = { sig: string; agent: string; rows: UsageRow[]; cursor?: UsageFileCursor };
export type ParsedUsageFile = { rows: UsageRow[]; cursor?: UsageFileCursor; incremental?: boolean };
export type UsageCache = { version: number; files: Record<string, UsageFile> };
export type ListedFile = { agent: string; sig: string; mtime: number; path: string };
export type UsageTotals = { input: number; cacheRead: number; cacheWrite: number; output: number };
export type UsageBucket = {
  start: number;
  label: string;
  byAgent: Record<string, number>;
  total: number;
};
export type UsageProvider = { agent: string; tokens: number; sessions: number; share: number };
export type UsageModel = { agent: string; model: string; tokens: number; share: number };
export type UsageSummary = {
  total: number;
  sessions: number;
  hourly: boolean;
  providers: UsageProvider[];
  buckets: UsageBucket[];
  totals: UsageTotals;
  models: UsageModel[];
};

export const emptyUsageCache = (): UsageCache => ({
  version: USAGE_STATS__CACHE_VERSION,
  files: {},
});

export function parseUsageCache(text: string | null | undefined): UsageCache {
  try {
    const value = JSON.parse(text ?? "") as Partial<UsageCache> | null;
    if (
      value?.version === USAGE_STATS__CACHE_VERSION &&
      value.files &&
      typeof value.files === "object"
    )
      return value as UsageCache;
  } catch {}
  return emptyUsageCache();
}

export function parseListing(stdout: string): ListedFile[] {
  return stdout.split("\n").flatMap((line) => {
    const [agent = "", size = "", mtime = "", ...rest] = line.split("\t");
    const path = rest.join("\t");
    return agent && path
      ? [{ agent, sig: `${size}:${mtime}`, mtime: Number(mtime) || 0, path }]
      : [];
  });
}

export function changedFiles(cache: UsageCache, listed: readonly ListedFile[]): ListedFile[] {
  return listed
    .filter((file) => {
      const known = cache.files[file.path];
      return known?.sig !== file.sig || known.agent !== file.agent;
    })
    .sort((a, b) => a.mtime - b.mtime || a.path.localeCompare(b.path));
}

const hourOf = (timestamp: string): number => Math.floor(Date.parse(timestamp) / HOUR_MS);
const count = (value: string | undefined): number => Math.max(0, Number(value) || 0);
const sessionOfPath = (path: string): string =>
  (path.slice(path.lastIndexOf("/") + 1) || path).replace(/\.jsonl$/, "");

class RowSink {
  private rows = new Map<string, UsageRow>();
  constructor(private sinceHour: number) {}

  add(hour: number, model: string, session: string, tokens: readonly number[]): void {
    if (!Number.isFinite(hour) || hour < this.sinceHour) return;
    if (tokens.every((value) => value === 0)) return;
    const name = model || UNKNOWN_MODEL;
    const key = `${hour}\t${name}\t${session}`;
    const row = this.rows.get(key) ?? [hour, name, session, 0, 0, 0, 0];
    row[3] += tokens[0] ?? 0;
    row[4] += tokens[1] ?? 0;
    row[5] += tokens[2] ?? 0;
    row[6] += tokens[3] ?? 0;
    this.rows.set(key, row);
  }

  list(): UsageRow[] {
    return [...this.rows.values()];
  }
}

type ParseState = { path: string; sink: RowSink; model: string; total: number };

function claudeLine(state: ParseState, f: string[]): void {
  if (f[2] === "<synthetic>") return;
  state.sink.add(hourOf(f[1] ?? ""), f[2] ?? "", f[4] || sessionOfPath(state.path), [
    count(f[5]),
    count(f[6]),
    count(f[7]),
    count(f[8]),
  ]);
}

function codexLine(state: ParseState, f: string[]): void {
  if (f[0] === "m") {
    state.model = f[1] ?? "";
    return;
  }
  const sessionTotal = count(f[2]);
  if (sessionTotal === state.total) return;
  state.total = sessionTotal;
  const cached = count(f[4]);
  const write = count(f[5]);
  const output = count(f[6]);
  const total = count(f[7]) || count(f[3]) + output;
  state.sink.add(hourOf(f[1] ?? ""), state.model, sessionOfPath(state.path), [
    Math.max(0, total - output - cached - write),
    cached,
    write,
    output,
  ]);
}

function piLine(state: ParseState, f: string[]): void {
  state.sink.add(hourOf(f[1] ?? ""), f[2] ?? "", sessionOfPath(state.path), [
    count(f[3]),
    count(f[4]),
    count(f[5]),
    count(f[6]),
  ]);
}

const LINE_PARSERS: Readonly<Record<string, (state: ParseState, f: string[]) => void>> = {
  c: claudeLine,
  m: codexLine,
  t: codexLine,
  p: piLine,
};

function offsetLine(f: readonly string[]): readonly [string, number] | null {
  if (f[0] !== "O") return null;
  const offset = Number(f[f.length - 1]);
  return [f.slice(1, -1).join("\t"), Number.isFinite(offset) && offset > 0 ? offset : 0];
}

export function parseExtractDetailed(
  stdout: string,
  sinceHour: number,
  initial: ReadonlyMap<string, UsageFileCursor> = new Map(),
): Map<string, ParsedUsageFile> {
  const states: ParseState[] = [];
  const offsets = new Map<string, number>();
  let state: ParseState | null = null;
  for (const line of stdout.split("\n")) {
    const f = line.split("\t");
    if (f[0] === "F") {
      const path = f.slice(1).join("\t");
      const cursor = initial.get(path);
      state = {
        path,
        sink: new RowSink(sinceHour),
        model: cursor?.model ?? "",
        total: cursor?.total ?? -1,
      };
      states.push(state);
    } else {
      const offset = offsetLine(f);
      if (offset) offsets.set(offset[0], offset[1]);
      else if (state) LINE_PARSERS[f[0] ?? ""]?.(state, f);
    }
  }
  return new Map(
    states.map((entry) => [
      entry.path,
      {
        rows: entry.sink.list(),
        cursor: {
          offset: offsets.get(entry.path) ?? initial.get(entry.path)?.offset ?? 0,
          total: entry.total,
          model: entry.model,
        },
      },
    ]),
  );
}

export function parseExtract(
  stdout: string,
  sinceHour: number,
  initial?: ReadonlyMap<string, UsageFileCursor>,
): Map<string, UsageRow[]> {
  return new Map(
    [...parseExtractDetailed(stdout, sinceHour, initial)].map(([path, parsed]) => [
      path,
      parsed.rows,
    ]),
  );
}

export function parseOpencode(
  path: string,
  stdout: string,
  sinceHour: number,
): Map<string, UsageRow[]> {
  const sink = new RowSink(sinceHour);
  for (const line of stdout.split("\n")) {
    const f = line.split("\t");
    if (f.length < 7) continue;
    sink.add(Number(f[0]), f[1] ?? "", f[2] ?? "", [
      count(f[3]),
      count(f[4]),
      count(f[5]),
      count(f[6]),
    ]);
  }
  return new Map([[path, sink.list()]]);
}

function combineRows(base: readonly UsageRow[], extra: readonly UsageRow[]): UsageRow[] {
  const grouped = new Map<string, UsageRow>();
  for (const row of [...base, ...extra]) {
    const key = `${row[0]}\t${row[1]}\t${row[2]}`;
    const existing = grouped.get(key);
    if (existing) {
      existing[3] += row[3];
      existing[4] += row[4];
      existing[5] += row[5];
      existing[6] += row[6];
    } else grouped.set(key, [...row]);
  }
  return [...grouped.values()];
}

export function mergeUsage(
  cache: UsageCache,
  listed: readonly ListedFile[],
  parsed: ReadonlyMap<string, ParsedUsageFile>,
  scanned: ReadonlySet<string>,
  sinceHour: number,
): UsageCache {
  const files: Record<string, UsageFile> = {};
  for (const [path, file] of Object.entries(cache.files))
    if (!scanned.has(file.agent)) files[path] = file;
  for (const file of listed) {
    const entry = parsed.get(file.path);
    const cached = cache.files[file.path];
    if (!entry) {
      if (cached)
        files[file.path] = { ...cached, rows: cached.rows.filter((row) => row[0] >= sinceHour) };
      continue;
    }
    const rows =
      entry.incremental && cached?.cursor ? combineRows(cached.rows, entry.rows) : entry.rows;
    const cursor = entry.cursor ?? cached?.cursor;
    files[file.path] = {
      sig: file.sig,
      agent: file.agent,
      rows: rows.filter((row) => row[0] >= sinceHour),
      ...(cursor ? { cursor } : {}),
    };
  }
  return { version: USAGE_STATS__CACHE_VERSION, files };
}

const rowTokens = (row: UsageRow): number => row[3] + row[4] + row[5] + row[6];

const dayKey = (time: number): string => {
  const d = new Date(time);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

export const dayLabel = (time: number): string => {
  const d = new Date(time);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};

const hourLabel = (time: number): string =>
  `${String(new Date(time).getHours()).padStart(2, "0")}:00`;

export function usageBuckets(range: UsageStatsRange, now: number): UsageBucket[] {
  const bucket = (start: number, label: string): UsageBucket => ({
    start,
    label,
    byAgent: {},
    total: 0,
  });
  if (range === "24h") {
    const last = Math.floor(now / HOUR_MS);
    return Array.from({ length: 24 }, (_, i) => (last - 23 + i) * HOUR_MS).map((start) =>
      bucket(start, hourLabel(start)),
    );
  }
  const today = new Date(now);
  const days = RANGE_DAYS[range];
  return Array.from({ length: days }, (_, i) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - i)).getTime(),
  ).map((start) => bucket(start, dayLabel(start)));
}

function bucketIndex(buckets: readonly UsageBucket[], hourly: boolean): (hour: number) => number {
  if (hourly) {
    const first = buckets[0] ? buckets[0].start / HOUR_MS : 0;
    return (hour) => (hour - first >= 0 && hour - first < buckets.length ? hour - first : -1);
  }
  const byDay = new Map(buckets.map((bucket, i) => [dayKey(bucket.start), i]));
  return (hour) => byDay.get(dayKey(hour * HOUR_MS)) ?? -1;
}

type Tally = {
  totals: UsageTotals;
  byAgent: Map<string, number>;
  sessions: Map<string, Set<string>>;
  models: Map<string, UsageModel>;
};

function tallyRow(tally: Tally, agent: string, row: UsageRow, bucket: UsageBucket): void {
  const tokens = rowTokens(row);
  bucket.byAgent[agent] = (bucket.byAgent[agent] ?? 0) + tokens;
  bucket.total += tokens;
  tally.totals.input += row[3];
  tally.totals.cacheRead += row[4];
  tally.totals.cacheWrite += row[5];
  tally.totals.output += row[6];
  tally.byAgent.set(agent, (tally.byAgent.get(agent) ?? 0) + tokens);
  tally.sessions.set(agent, (tally.sessions.get(agent) ?? new Set()).add(row[2]));
  const key = `${agent}\t${row[1]}`;
  const model = tally.models.get(key) ?? { agent, model: row[1], tokens: 0, share: 0 };
  model.tokens += tokens;
  tally.models.set(key, model);
}

export function summarizeUsage(
  cache: UsageCache,
  agents: readonly string[],
  range: UsageStatsRange,
  now: number,
  freebuffRows: readonly UsageRow[] = [],
): UsageSummary {
  const hourly = range === "24h";
  const buckets = usageBuckets(range, now);
  const indexOf = bucketIndex(buckets, hourly);
  const wanted = new Set(agents);
  const tally: Tally = {
    totals: { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 },
    byAgent: new Map(),
    sessions: new Map(),
    models: new Map(),
  };
  for (const file of Object.values(cache.files)) {
    if (!wanted.has(file.agent)) continue;
    for (const row of file.rows) {
      const bucket = buckets[indexOf(row[0])];
      if (bucket) tallyRow(tally, file.agent, row, bucket);
    }
  }
  if (!hourly && wanted.has("freebuff")) {
    for (const row of freebuffRows) {
      const bucket = buckets[indexOf(row[0])];
      if (bucket) tallyRow(tally, "freebuff", row, bucket);
    }
  }
  const total = [...tally.byAgent.values()].reduce((sum, value) => sum + value, 0);
  const share = (tokens: number): number => (total > 0 ? (tokens / total) * 100 : 0);
  const providers = agents.map((agent) => {
    const tokens = tally.byAgent.get(agent) ?? 0;
    return { agent, tokens, sessions: tally.sessions.get(agent)?.size ?? 0, share: share(tokens) };
  });
  return {
    total,
    sessions: providers.reduce((sum, provider) => sum + provider.sessions, 0),
    hourly,
    providers,
    buckets,
    totals: tally.totals,
    models: [...tally.models.values()]
      .map((model) => ({ ...model, share: share(model.tokens) }))
      .sort((a, b) => b.tokens - a.tokens || a.model.localeCompare(b.model)),
  };
}

const UNITS: readonly (readonly [string, number])[] = [
  ["", 1],
  ["K", 1e3],
  ["M", 1e6],
  ["B", 1e9],
  ["T", 1e12],
];

export function formatCompactTokens(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  let i = 0;
  while (i < UNITS.length - 1 && value >= UNITS[i + 1][1]) i++;
  let text = (value / UNITS[i][1]).toPrecision(3);
  if (Number(text) >= 1000 && i < UNITS.length - 1) text = (value / UNITS[++i][1]).toPrecision(3);
  if (i === 0) return String(Math.round(value));
  return `${text.replace(/\.0+$/, "")}${UNITS[i][0]}`;
}

export const formatShare = (share: number): string => `${share.toFixed(1)}%`;

export function niceAxisMax(max: number, steps: number): number {
  if (!(max > 0) || steps <= 0) return 0;
  const raw = max / steps;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  return step * steps;
}
