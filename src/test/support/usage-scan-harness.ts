import { AsyncLocalStorage } from "node:async_hooks";
import { execFile } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

export type UsageScanWriteTextFile = (
  path: string,
  text: string,
  expected: string | null,
) => Promise<void>;

export type UsageScanStore = {
  root: string;
  bin: string;
  exitCodes: number[];
  canned: boolean;
  writeTextFile: UsageScanWriteTextFile | null;
};

type ExecOptions = { timeout?: number };
type ExecOutcome = { code: number; stdout: string; stderr: string };
type ListedNow = { path: string; size: number; mtimeMs: number };

export const BASE_ROOT = mkdtempSync(join(tmpdir(), "usage-stats-scan-base-"));

export const usageScanStorage = new AsyncLocalStorage<UsageScanStore>();

const defaultStore: UsageScanStore = {
  root: BASE_ROOT,
  bin: "",
  exitCodes: [],
  canned: true,
  writeTextFile: null,
};

export const currentUsageScanStore = (): UsageScanStore =>
  usageScanStorage.getStore() ?? defaultStore;

export function translateUsagePath(root: string, path: string): string {
  if (path === BASE_ROOT) return root;
  if (path.startsWith(`${BASE_ROOT}/`)) return `${root}${path.slice(BASE_ROOT.length)}`;
  return path;
}

export const usageLocalPath = (root: string, exportedPath: string): string =>
  translateUsagePath(root, exportedPath);

export async function withUsageScanRoot<T>(
  options: { canned?: boolean },
  run: (store: UsageScanStore) => Promise<T>,
): Promise<T> {
  const root = await mkdtemp(join(tmpdir(), "usage-stats-scan-case-"));
  const store: UsageScanStore = {
    root,
    bin: "",
    exitCodes: [],
    canned: options.canned ?? true,
    writeTextFile: null,
  };
  try {
    return await usageScanStorage.run(store, () => run(store));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

export const harnessAppHome = (): string => currentUsageScanStore().root;

export async function harnessReadTextFile(path: string): Promise<string | null> {
  const store = currentUsageScanStore();
  return readFile(translateUsagePath(store.root, path), "utf8").catch(() => null);
}

export async function harnessWriteTextFile(
  path: string,
  text: string,
  expected: string | null,
): Promise<null> {
  const store = currentUsageScanStore();
  const target = translateUsagePath(store.root, path);
  if (store.writeTextFile) {
    await store.writeTextFile(target, text, expected);
    return null;
  }
  const current = await readFile(target, "utf8").catch(() => null);
  if (current !== expected) throw new Error("stale snapshot");
  await writeFile(target, text);
  return null;
}

function realExec(
  store: UsageScanStore,
  command: string,
  args: string[],
  options?: ExecOptions,
): Promise<ExecOutcome> {
  return new Promise((resolve) =>
    execFile(
      command,
      args.map((arg) => translateUsagePath(store.root, arg)),
      {
        timeout: options?.timeout,
        env: {
          ...process.env,
          PATH: store.bin ? `${store.bin}:${process.env.PATH}` : process.env.PATH,
          HOME: store.root,
          CLAUDE_CONFIG_DIR: `${store.root}/claude`,
          OMP_CODING_AGENT_DIR: `${store.root}/omp`,
        },
      },
      (error, stdout, stderr) => {
        const code = error ? Number(error.code) || 1 : 0;
        store.exitCodes.push(code);
        resolve({ code, stdout: String(stdout), stderr: String(stderr) });
      },
    ),
  );
}

export async function harnessExec(
  command: string,
  args: string[],
  options?: ExecOptions,
): Promise<ExecOutcome> {
  const store = currentUsageScanStore();
  if (!store.canned) return realExec(store, command, args, options);
  const outcome = await cannedExec(store, args);
  store.exitCodes.push(outcome.code);
  return outcome;
}

const ok = (stdout: string): ExecOutcome => ({ code: 0, stdout, stderr: "" });
const failed = (code = 1): ExecOutcome => ({ code, stdout: "", stderr: "" });

async function walkJsonl(dir: string): Promise<ListedNow[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const found: ListedNow[] = [];
  for (const entry of [...entries].sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await walkJsonl(path)));
    else if (entry.isFile() && entry.name.endsWith(".jsonl")) {
      const info = await stat(path).catch(() => null);
      if (info) found.push({ path, size: info.size, mtimeMs: info.mtimeMs });
    }
  }
  return found;
}

function agentDirs(root: string, agent: string): string[] {
  const dirsByAgent: Record<string, string[]> = {
    claude: [join(root, "claude/projects")],
    omp: [join(root, "omp/sessions")],
    codex: [join(root, "codex/sessions"), join(root, "codex/archived_sessions")],
    pi: [join(root, "pi/sessions")],
    "deepai-code": [join(root, ".deepai-code/userdata/deepai/pi/deepai/sessions")],
  };
  return dirsByAgent[agent] ?? [];
}

async function agentListingLines(
  store: UsageScanStore,
  agent: string,
  cutoff: number,
): Promise<string[]> {
  if (agent === "opencode") {
    const db = join(store.root, ".local/share/opencode/opencode.db");
    const info = await stat(db).catch(() => null);
    return info ? [`opencode\t${info.size}\t${Math.floor(info.mtimeMs / 1000)}\t${db}`] : [];
  }
  const lines: string[] = [];
  for (const dir of agentDirs(store.root, agent)) {
    for (const file of await walkJsonl(dir)) {
      if (file.mtimeMs >= cutoff)
        lines.push(`${agent}\t${file.size}\t${Math.floor(file.mtimeMs / 1000)}\t${file.path}`);
    }
  }
  return lines;
}

async function cannedListing(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  const cutoff = Date.now() - Number(actual[0] ?? "0") * 86_400_000;
  const lines: string[] = [];
  for (const agent of actual.slice(1))
    lines.push(...(await agentListingLines(store, agent, cutoff)));
  return ok(lines.length ? `${lines.join("\n")}\n` : "");
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const num = (value: unknown): number => (typeof value === "number" ? value : 0);
const str = (value: unknown): string => (typeof value === "string" ? value : "");

function jsonLine(line: string): Record<string, unknown> | null {
  try {
    return asRecord(JSON.parse(line) as unknown);
  } catch {
    return null;
  }
}

function claudeExtractLine(line: string): string | null {
  const json = jsonLine(line);
  const message = json ? asRecord(json.message) : null;
  const usage = message ? asRecord(message.usage) : null;
  if (!json || json.type !== "assistant" || !message || !usage) return null;
  return [
    "c",
    str(json.timestamp),
    str(message.model),
    `${str(message.id)}:${str(json.requestId)}`,
    str(json.sessionId),
    num(usage.input_tokens),
    num(usage.cache_read_input_tokens),
    num(usage.cache_creation_input_tokens),
    num(usage.output_tokens),
  ].join("\t");
}

function messageExtractLine(line: string): string | null {
  const json = jsonLine(line);
  const message = json ? asRecord(json.message) : null;
  const usage = message ? asRecord(message.usage) : null;
  if (!json || json.type !== "message" || !message || message.role !== "assistant" || !usage)
    return null;
  return [
    "p",
    str(json.timestamp),
    str(message.model),
    num(usage.input),
    num(usage.cacheRead),
    num(usage.cacheWrite),
    num(usage.output),
  ].join("\t");
}

function codexExtractLine(line: string): string | null {
  const json = jsonLine(line);
  if (!json) return null;
  const payload = asRecord(json.payload);
  if (json.type === "turn_context") return ["m", str(payload?.model)].join("\t");
  const info = payload ? asRecord(payload.info) : null;
  if (json.type !== "event_msg" || !payload || payload.type !== "token_count" || !info) return null;
  const last = asRecord(info.last_token_usage) ?? {};
  const total = asRecord(info.total_token_usage) ?? {};
  return [
    "t",
    str(json.timestamp),
    num(total.total_tokens),
    num(last.input_tokens),
    num(last.cached_input_tokens),
    num(last.cache_write_input_tokens),
    num(last.output_tokens),
    num(last.total_tokens),
  ].join("\t");
}

async function prepareKeys(keys: string, since: string, resetKeys: boolean): Promise<string> {
  if (resetKeys)
    await writeFile(keys, `key\tfile\ttime\n__REBUILD_PENDING__\t__REBUILD_PENDING__\t${since}\n`);
  const existing = await readFile(keys, "utf8").catch(() => null);
  if (existing) return existing;
  const header = "key\tfile\ttime\n";
  await writeFile(keys, header);
  return header;
}

function streamFiles(streamLines: string[], kind: "F" | "R"): Set<string> {
  const files = new Set<string>();
  for (const line of streamLines) if (line.startsWith(`${kind}\t`)) files.add(line.slice(2));
  return files;
}

function retainedIndex(
  keysText: string,
  seen: ReadonlySet<string>,
  mine: ReadonlySet<string>,
  since: string,
): { owner: Map<string, string>; outLines: string[] } {
  const owner = new Map<string, string>();
  const outLines: string[] = [];
  for (const line of keysText.split("\n")) {
    if (!line) continue;
    const fields = line.split("\t");
    if (fields[0] === "F") {
      if (!seen.has(fields.slice(1).join("\t"))) outLines.push(line);
      continue;
    }
    const ownerPath = fields[1] ?? "";
    if (!mine.has(ownerPath) && (fields[2] ?? "") >= since) {
      owner.set(fields[0] ?? "", ownerPath);
      outLines.push(line);
    }
  }
  return { owner, outLines };
}

function mergeStream(
  streamLines: string[],
  owner: Map<string, string>,
): { outLines: string[]; stdoutLines: string[] } {
  const outLines: string[] = [];
  const stdoutLines: string[] = [];
  let file = "";
  for (const line of streamLines) {
    const fields = line.split("\t");
    if (fields[0] === "F") {
      file = fields.slice(1).join("\t");
      stdoutLines.push(line);
      outLines.push(line);
      continue;
    }
    if (fields[0] === "O") {
      stdoutLines.push(line);
      continue;
    }
    if (fields[0] === "R") continue;
    const key = fields[3] ?? "";
    if (key !== ":") {
      if (owner.has(key)) continue;
      owner.set(key, file);
      outLines.push(`${key}\t${file}\t${fields[1] ?? ""}`);
    }
    stdoutLines.push(line);
  }
  return { outLines, stdoutLines };
}

async function claudeMerge(
  keys: string,
  since: string,
  resetKeys: boolean,
  streamLines: string[],
): Promise<ExecOutcome> {
  const keysText = await prepareKeys(keys, since, resetKeys);
  const retained = retainedIndex(
    keysText,
    streamFiles(streamLines, "F"),
    streamFiles(streamLines, "R"),
    since,
  );
  const merged = mergeStream(streamLines, retained.owner);
  const outLines = [...retained.outLines, ...merged.outLines];
  await writeFile(keys, outLines.map((line) => `${line}\n`).join(""));
  return ok(merged.stdoutLines.length ? `${merged.stdoutLines.join("\n")}\n` : "");
}

function extractLine(agent: string, line: string): string | null {
  if (agent === "claude") return line.includes('"output_tokens"') ? claudeExtractLine(line) : null;
  if (agent === "codex")
    return line.includes('"turn_context"') || line.includes('"token_count"')
      ? codexExtractLine(line)
      : null;
  return line.includes('"usage"') ? messageExtractLine(line) : null;
}

async function buildStreamLines(
  agent: string,
  entries: readonly { path: string; offset: number }[],
): Promise<string[] | null> {
  const streamLines: string[] = [];
  for (const { path: filePath, offset } of entries) {
    streamLines.push(`F\t${filePath}`);
    if (Math.max(0, offset) === 0) streamLines.push(`R\t${filePath}`);
    let buffer: Buffer;
    try {
      buffer = await readFile(filePath);
    } catch {
      return null;
    }
    const start = Math.min(Math.max(0, offset), buffer.length);
    const tail = buffer.subarray(start);
    const lastNewline = tail.lastIndexOf(0x0a);
    const consumed = lastNewline >= 0 ? lastNewline + 1 : 0;
    const text = tail.subarray(0, consumed).toString("utf8");
    for (const line of text.split("\n")) {
      if (!line) continue;
      const row = extractLine(agent, line);
      if (row) streamLines.push(row);
    }
    streamLines.push(`O\t${filePath}\t${start + consumed}`);
  }
  return streamLines;
}

async function cannedParse(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  const agent = actual[0] ?? "";
  const pairArgs = actual.slice(4);
  const entries: { path: string; offset: number }[] = [];
  for (let i = 0; i + 1 < pairArgs.length; i += 2)
    entries.push({ path: pairArgs[i] ?? "", offset: Number(pairArgs[i + 1]) || 0 });
  const streamLines = await buildStreamLines(agent, entries);
  if (streamLines === null) return failed();
  if (agent !== "claude") return ok(streamLines.length ? `${streamLines.join("\n")}\n` : "");
  const keys = translateUsagePath(store.root, actual[1] ?? "");
  return claudeMerge(keys, actual[2] ?? "", actual[3] === "1", streamLines);
}

async function cannedMv(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  try {
    await rename(
      translateUsagePath(store.root, actual[0] ?? ""),
      translateUsagePath(store.root, actual[1] ?? ""),
    );
    return ok("");
  } catch {
    return failed();
  }
}

async function cannedStage(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  const keys = translateUsagePath(store.root, actual[0] ?? "");
  const stage = translateUsagePath(store.root, actual[1] ?? "");
  const existing = await readFile(keys, "utf8").catch(() => null);
  await writeFile(stage, existing ?? "");
  return ok(`${stage}\n`);
}

async function cannedMarkPending(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  const keys = translateUsagePath(store.root, actual[0] ?? "");
  const marker = actual[1] ?? "";
  const time = actual[2] ?? "";
  const existing = await readFile(keys, "utf8").catch(() => "");
  if (existing.includes(marker)) return ok("");
  const base = existing || "key\tfile\ttime\n";
  const separator = base.endsWith("\n") ? "" : "\n";
  await writeFile(keys, `${base}${separator}${marker}\t${marker}\t${time}\n`);
  return ok("");
}

async function cannedPathExists(
  store: UsageScanStore,
  actual: string[],
  script: string,
): Promise<ExecOutcome> {
  const info = await stat(translateUsagePath(store.root, actual[0] ?? "")).catch(() => null);
  const present = script.includes("[ -s ") ? (info?.size ?? 0) > 0 : info !== null;
  return ok(present ? "ok\n" : "");
}

async function cannedWritePathList(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  const dest = translateUsagePath(store.root, actual[0] ?? "");
  await writeFile(dest, `${actual.slice(1).join("\n")}\n`);
  return ok("");
}

function cannedIndexRowStale(
  key: string,
  owner: string,
  time: string,
  current: ReadonlySet<string>,
  since: string,
): boolean {
  if (key === "__REBUILD_PENDING__") return true;
  if (key === "F") return owner === "";
  if (owner === "") return true;
  return !current.has(owner) && time >= since;
}

function cannedArg(actual: string[], index: number): string {
  return actual[index] ?? "";
}

async function cannedReadPathList(store: UsageScanStore, arg: string): Promise<Set<string>> {
  const text = await readFile(translateUsagePath(store.root, arg), "utf8").catch(() => "");
  return new Set(text.split("\n").filter((line) => line !== ""));
}

function cannedIndexScan(
  indexText: string,
  current: ReadonlySet<string>,
  since: string,
): { stale: boolean; indexed: Set<string> } {
  const indexed = new Set<string>();
  let stale = false;
  for (const line of indexText.split("\n")) {
    if (!line || line === "key\tfile\ttime") continue;
    const [key = "", owner = "", time = ""] = line.split("\t");
    if (key === "key") continue;
    if (key === "F" && owner !== "") indexed.add(owner);
    else if (cannedIndexRowStale(key, owner, time, current, since)) stale = true;
  }
  return { stale, indexed };
}

async function cannedIndexMode(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  const keys = translateUsagePath(store.root, cannedArg(actual, 0));
  const indexText = await readFile(keys, "utf8").catch(() => null);
  if (indexText === null) return failed();
  const current = await cannedReadPathList(store, cannedArg(actual, 1));
  const changed = await cannedReadPathList(store, cannedArg(actual, 2));
  const { stale, indexed } = cannedIndexScan(indexText, current, cannedArg(actual, 3));
  if (stale) return ok("rebuild\n");
  for (const path of current) if (!changed.has(path) && !indexed.has(path)) return ok("repair\n");
  return ok("current\n");
}

async function cannedCleanupTemps(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  const keys = translateUsagePath(store.root, actual[0] ?? "");
  const dir = dirname(keys);
  const base = basename(keys);
  const prefixes = [
    ".scan.",
    ".next.",
    ".stream.",
    ".keep.",
    ".stage.next.",
    ".stage.stream.",
    ".stage.keep.",
  ];
  const entries = await readdir(dir).catch(() => []);
  await Promise.all(
    entries
      .filter((name) => prefixes.some((prefix) => name.startsWith(`${base}${prefix}`)))
      .map((name) => rm(join(dir, name), { force: true })),
  );
  return ok("");
}

function cannedFinalizeLine(
  line: string,
  keepSet: ReadonlySet<string>,
  keepCount: number,
): boolean {
  const fields = line.split("\t");
  if (fields[0] === "F") return keepCount === 0 || keepSet.has(fields.slice(1).join("\t"));
  if (fields[0] === "key") return true;
  if (keepCount > 0 && fields[1] && !keepSet.has(fields[1])) return false;
  return fields[0] !== "__REBUILD_PENDING__";
}

async function cannedFinalize(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  const keys = translateUsagePath(store.root, actual[0] ?? "");
  const keep = actual.slice(1).map((path) => translateUsagePath(store.root, path));
  const text = await readFile(keys, "utf8").catch(() => null);
  if (text === null) return failed();
  const keepSet = new Set(keep);
  const kept = text
    .split("\n")
    .filter((line) => Boolean(line) && cannedFinalizeLine(line, keepSet, keep.length));
  await writeFile(keys, kept.map((line) => `${line}\n`).join(""));
  return ok("");
}

async function cannedStatSignature(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  const info = await stat(translateUsagePath(store.root, actual[0] ?? "")).catch(() => null);
  return info ? ok(`${info.size}:${Math.floor(info.mtimeMs / 1000)}\n`) : failed();
}

async function cannedRm(store: UsageScanStore, actual: string[]): Promise<ExecOutcome> {
  await rm(translateUsagePath(store.root, actual[0] ?? ""), { force: true });
  return ok("");
}

async function cannedSqlite(): Promise<ExecOutcome> {
  return ok("");
}

const CANNED_HANDLERS: readonly ((
  script: string,
) => ((store: UsageScanStore, actual: string[]) => Promise<ExecOutcome>) | null)[] = [
  (script) =>
    script.includes("printf ok")
      ? (store, actual) => cannedPathExists(store, actual, script)
      : null,
  (script) => (script.includes("dest=$1") ? cannedWritePathList : null),
  (script) => (script.includes('print "rebuild"') ? cannedIndexMode : null),
  (script) => (script === 'mv "$1" "$2"' ? cannedMv : null),
  (script) => (script === 'rm -f "$1"' ? cannedRm : null),
  (script) => (script.includes('>> "$1"') ? cannedMarkPending : null),
  (script) => (script.includes(".stage.next.") ? cannedCleanupTemps : null),
  (script) => (script.includes("stage=$2") ? cannedStage : null),
  (script) => (script.includes('"$keys.keep.XXXXXX"') ? cannedFinalize : null),
  (script) => (script.includes("extract()") ? cannedParse : null),
  (script) => (script.includes("roots()") ? cannedListing : null),
  (script) => (script.includes("sqlite3 -readonly -separator") ? cannedSqlite : null),
  (script) => (script.includes('stat -f "%z:%m"') ? cannedStatSignature : null),
];

async function cannedExec(store: UsageScanStore, args: string[]): Promise<ExecOutcome> {
  const script = args[1] ?? "";
  const actual = args.slice(3);
  for (const match of CANNED_HANDLERS) {
    const handler = match(script);
    if (handler) return handler(store, actual);
  }
  return failed();
}
