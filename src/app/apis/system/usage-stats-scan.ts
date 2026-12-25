import { appHome, exec, readTextFile, writeTextFile } from "herdr";
import {
  USAGE_STATS__CACHE_FILE,
  USAGE_STATS__FREEBUFF_FILE,
  USAGE_STATS__FREEBUFF_IMPORT_FILE,
} from "@/settings/definitions/usage-stats-storage";
import {
  USAGE_STATS__LIST_TIMEOUT_MS,
  USAGE_STATS__PARSE_BATCH_FILES,
  USAGE_STATS__PARSE_TIMEOUT_MS,
  USAGE_STATS__RETENTION_DAYS,
} from "@/settings/system-settings/usage-stats-policy";
import {
  mergeFreebuffImport,
  parseFreebuffLedger,
  type FreebuffLedger,
} from "@/app/models/usage-stats-freebuff";
import {
  changedFiles,
  mergeUsage,
  parseExtractDetailed,
  parseListing,
  parseOpencode,
  parseUsageCache,
  type ListedFile,
  type ParsedUsageFile,
  type UsageCache,
  type UsageFileCursor,
  type UsageRow,
} from "@/app/models/usage-stats";
import { DEEPAI_CODE__APP_ID, DEEPAI_CODE__SESSIONS_DIR } from "@/settings/definitions/deepai-code";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const SHELL = "sh";
const SCRIPT_NAME = "usage-stats";
const CLAUDE_REBUILD_PENDING = "__REBUILD_PENDING__";
export const USAGE_STATS_PATH = `${appHome()}/${USAGE_STATS__CACHE_FILE}`;
export const USAGE_STATS_FREEBUFF_PATH = `${appHome()}/${USAGE_STATS__FREEBUFF_FILE}`;
export const USAGE_STATS_FREEBUFF_IMPORT_PATH = `${appHome()}/${USAGE_STATS__FREEBUFF_IMPORT_FILE}`;
export const USAGE_STATS_HOME_PATH = appHome();

const CLAUDE_KEYS_PATH = `${appHome()}/usage-stats-claude-keys.tsv`;
const CLAUDE_STAGE_PATH = `${CLAUDE_KEYS_PATH}.stage`;
const CLAUDE_CHECKPOINT_PATH = `${CLAUDE_KEYS_PATH}.checkpoint.json`;

const CLEANUP_CLAUDE_TEMPS_SCRIPT = `
rm -f "$1".scan.* "$1".next.* "$1".stream.* "$1".keep.* "$1".stage.next.* "$1".stage.stream.* "$1".stage.keep.*`;

const LIST_SCRIPT = `
if stat -f %z / >/dev/null 2>&1; then fmt=-f; spec='%z	%m	%N'; else fmt=-c; spec='%s	%Y	%n'; fi
roots() { case "$1" in
  claude) printf '%s\\n' "\${CLAUDE_CONFIG_DIR:-$HOME/.claude}/projects" ;;
  codex) printf '%s\\n' "\${CODEX_HOME:-$HOME/.codex}/sessions" "\${CODEX_HOME:-$HOME/.codex}/archived_sessions" ;;
  pi) printf '%s\\n' "\${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}/sessions" ;;
  omp) printf '%s\\n' "\${OMP_CODING_AGENT_DIR:-$HOME/.omp/agent}/sessions" ;;
  ${DEEPAI_CODE__APP_ID}) printf '%s\\n' "$HOME/${DEEPAI_CODE__SESSIONS_DIR}" ;;
esac; }
days=$1; shift
for agent; do
  if [ "$agent" = opencode ]; then
    db="\${XDG_DATA_HOME:-$HOME/.local/share}/opencode/opencode.db"
    [ -f "$db" ] && stat $fmt "$spec" "$db" "$db-wal" 2>/dev/null |
      awk -F'\\t' '{ s += $1; if ($2 > m) m = $2; if (p == "") p = $3 } END { if (p != "") printf "opencode\\t%s\\t%s\\t%s\\n", s, m, p }'
    continue
  fi
  roots "$agent" | while IFS= read -r dir; do
    [ -d "$dir" ] || continue
    find "$dir" -type f -name '*.jsonl' -mtime -"$days" -exec stat $fmt "$agent	$spec" {} + || exit "$?"
  done || exit "$?"
done
exit 0`;

const STAGE_CLAUDE_INDEX_SCRIPT = `
keys=$1
stage=$2
if [ -e "$keys" ] && ! cat "$keys" > "$stage"; then
  rm -f "$stage"
  exit 1
fi
printf '%s\\n' "$stage"`;

const PARSE_SCRIPT = `
agent=$1; keys=$2; since=$3; reset_keys=$4; shift 4
size_of() {
  if stat -f %z / >/dev/null 2>&1; then stat -f %z "$1"; else stat -c %s "$1"; fi
}
extract() {
  stage_dir=$(mktemp -d "\${TMPDIR:-/tmp}/usage-stats.XXXXXX") || exit 1
  { while [ "$#" -ge 2 ]; do
    f=$1; off=$2; shift 2
    printf '\\036%s\\n' "$f"
    size=$(size_of "$f") || size=$off
    case "$size" in ''|*[!0-9]*) size=$off ;; esac
    if [ "$size" -lt "$off" ]; then off=$size; fi
    [ "$off" -eq 0 ] && printf 'R\\t%s\\n' "$f"
    tmp="$stage_dir/\${f##*/}"
    tail -c +$((off + 1)) "$f" > "$tmp" 2>/dev/null || true
    case "$agent" in
      claude) LC_ALL=C grep -F '"output_tokens"' "$tmp"; status=$?; if [ "$status" -gt 1 ]; then printf '\\n\\036\\n'; break; fi ;;
      codex) LC_ALL=C grep -F -e '"turn_context"' -e '"token_count"' "$tmp" ;;
      *) LC_ALL=C grep -F '"usage"' "$tmp" ;;
    esac
    read_bytes=$(wc -c < "$tmp" | tr -d ' ')
    case "$read_bytes" in ''|*[!0-9]*) read_bytes=0 ;; esac
    partial=0
    [ -n "$(tail -c 1 "$tmp")" ] && partial=$(LC_ALL=C awk 'END { print length($0) }' "$tmp")
    case "$partial" in ''|*[!0-9]*) partial=0 ;; esac
    printf 'O\\t%s\\t%s\\n' "$f" $((off + read_bytes - partial))
  done
  rm -rf "$stage_dir"
  } | jq -rR --arg agent "$agent" '
    if . == "\\u001e" then "Claude transcript read failed\\n" | halt_error(1)
    elif startswith("\\u001e") then "F\\t" + .[1:]
    elif startswith("O\\t") or startswith("R\\t") then .
    else (fromjson? // {}) as $j
    | if $agent == "claude" then
        $j | select(.type == "assistant" and (.message.usage | type) == "object")
        | .message.usage as $u
        | ["c", .timestamp, (.message.model // ""), "\\(.message.id // ""):\\(.requestId // "")", (.sessionId // ""),
           ($u.input_tokens // 0), ($u.cache_read_input_tokens // 0), ($u.cache_creation_input_tokens // 0),
           ($u.output_tokens // 0)] | @tsv
      elif $agent == "codex" then
        if $j.type == "turn_context" then ["m", ($j.payload.model // "")] | @tsv
        elif $j.type == "event_msg" and $j.payload.type == "token_count" and ($j.payload.info | type) == "object" then
          $j.payload.info as $i
          | ["t", $j.timestamp, ($i.total_token_usage.total_tokens // 0), ($i.last_token_usage.input_tokens // 0),
             ($i.last_token_usage.cached_input_tokens // 0), ($i.last_token_usage.cache_write_input_tokens // 0),
             ($i.last_token_usage.output_tokens // 0), ($i.last_token_usage.total_tokens // 0)] | @tsv
        else empty end
      else
        $j | select(.type == "message" and .message.role == "assistant" and (.message.usage | type) == "object")
        | .message.usage as $u
        | ["p", .timestamp, (.message.model // ""), ($u.input // 0), ($u.cacheRead // 0), ($u.cacheWrite // 0),
           ($u.output // 0)] | @tsv
      end
    end'
}
if [ "$agent" != claude ]; then extract "$@"; exit 0; fi
stream=$(mktemp "$keys.stream.XXXXXX") || exit 1
next=$(mktemp "$keys.next.XXXXXX") || { rm -f "$stream"; exit 1; }
trap 'rm -f "$stream" "$next"' EXIT HUP INT TERM
extract "$@" > "$stream" || exit 1
if [ "$reset_keys" = 1 ]; then
  printf 'key\\tfile\\ttime\\n${CLAUDE_REBUILD_PENDING}\\t${CLAUDE_REBUILD_PENDING}\\t%s\\n' "$since" > "$next" || exit 1
  mv "$next" "$keys" || exit 1
  next=$(mktemp "$keys.next.XXXXXX") || exit 1
fi
[ -s "$keys" ] || printf 'key\\tfile\\ttime\\n' > "$keys"
awk -F'\\t' -v out="$next" -v since="$since" '
  FNR == 1 { pass++ }
  pass == 1 { if ($1 == "F") seen[$2] = 1; if ($1 == "R") mine[$2] = 1; next }
  pass == 2 {
    if ($1 == "O") next
    if ($1 == "F") { if (!($2 in seen)) print > out; next }
    if (!($2 in mine) && $3 >= since) { owner[$1] = $2; print > out }
    next
  }
  $1 == "O" { print; next }
  $1 == "R" { next }
  $1 == "F" { file = $2; print; print > out; next }
  $4 != ":" {
    if ($4 in owner) next
    owner[$4] = file
    print $4 "\\t" file "\\t" $2 > out
  }
  { print }' "$stream" "$keys" "$stream" || exit 1
mv "$next" "$keys"`;

const FINALIZE_CLAUDE_INDEX_SCRIPT = `
keys=$1
shift
keep=$(mktemp "$keys.keep.XXXXXX") || exit 1
next=$(mktemp "$keys.next.XXXXXX") || exit 1
trap 'rm -f "$keep" "$next"' EXIT HUP INT TERM
[ "$#" -gt 0 ] && { printf '%s\\n' "$@" > "$keep" || exit 1; }
count=$(wc -l < "$keep" | tr -d ' ')
awk -F'\\t' -v keep="$keep" -v count="$count" '
  BEGIN { while ((getline line < keep) > 0) alive[line] = 1 }
  $1 == "F" { if (count == 0 || ($2 in alive)) print; next }
  $1 == "key" { print; next }
  count > 0 && !($2 in alive) { next }
  $1 != "${CLAUDE_REBUILD_PENDING}" { print }' "$keys" > "$next" || exit 1
mv "$next" "$keys"`;

const OPENCODE_SCRIPT = `sqlite3 -readonly -separator '	' "$1" "select time_created / 3600000,
  coalesce(json_extract(data, '$.model.id'), ''), session_id,
  sum(coalesce(json_extract(data, '$.tokens.input'), 0)),
  sum(coalesce(json_extract(data, '$.tokens.cache.read'), 0)),
  sum(coalesce(json_extract(data, '$.tokens.cache.write'), 0)),
  sum(coalesce(json_extract(data, '$.tokens.output'), 0) + coalesce(json_extract(data, '$.tokens.reasoning'), 0))
from session_message where type in ('assistant', 'compaction') and time_created >= $2 group by 1, 2, 3"`;

export type StoredUsage = {
  cache: UsageCache;
  text: string | null;
  freebuff: FreebuffLedger;
  freebuffText: string | null;
};

export async function readUsageCache(): Promise<StoredUsage> {
  const [text, freebuffText] = await Promise.all([
    readTextFile(USAGE_STATS_PATH).catch(() => null),
    readTextFile(USAGE_STATS_FREEBUFF_PATH).catch(() => null),
  ]);
  return {
    cache: parseUsageCache(text),
    text,
    freebuff: parseFreebuffLedger(freebuffText),
    freebuffText,
  };
}

async function inboxSignature(): Promise<string> {
  const result = await exec(
    SHELL,
    [
      "-c",
      'stat -f "%z:%m" "$1" 2>/dev/null || stat -c "%s:%Y" "$1" 2>/dev/null',
      SCRIPT_NAME,
      USAGE_STATS_FREEBUFF_IMPORT_PATH,
    ],
    { timeout: USAGE_STATS__LIST_TIMEOUT_MS },
  ).catch(() => null);
  return result && result.code === 0 ? result.stdout.trim() : "";
}

async function nextFreebuff(previous: StoredUsage, now: number): Promise<FreebuffLedger> {
  const ledger = previous.freebuff ?? parseFreebuffLedger(previous.freebuffText);
  const [inboxText, sig] = await Promise.all([
    readTextFile(USAGE_STATS_FREEBUFF_IMPORT_PATH).catch(() => null),
    inboxSignature(),
  ]);
  return mergeFreebuffImport(ledger, {
    incomingText: inboxText,
    importSig: sig,
    now,
    retentionDays: USAGE_STATS__RETENTION_DAYS,
  });
}

async function saveFreebuff(ledger: FreebuffLedger, previous: StoredUsage): Promise<boolean> {
  const text = JSON.stringify(ledger);
  if (text === previous.freebuffText) return true;
  try {
    await writeTextFile(USAGE_STATS_FREEBUFF_PATH, text, previous.freebuffText);
    return true;
  } catch {
    return false;
  }
}

async function adoptDiskFreebuff(previous: StoredUsage, now: number): Promise<StoredUsage> {
  const fresh = await readUsageCache().catch(() => null);
  if (!fresh?.freebuffText) return previous;
  const freebuff = await nextFreebuff(fresh, now);
  if (freebuff === fresh.freebuff)
    return { ...previous, freebuff, freebuffText: fresh.freebuffText };
  if (await saveFreebuff(freebuff, fresh))
    return { ...previous, freebuff, freebuffText: JSON.stringify(freebuff) };
  return { ...previous, freebuff: fresh.freebuff, freebuffText: fresh.freebuffText };
}

async function saveOrAdoptFreebuff(
  freebuff: FreebuffLedger,
  previous: StoredUsage,
  now: number,
): Promise<StoredUsage> {
  if (freebuff === (previous.freebuff ?? null)) return previous;
  if (!(await saveFreebuff(freebuff, previous))) return adoptDiskFreebuff(previous, now);
  return { ...previous, freebuff, freebuffText: JSON.stringify(freebuff) };
}

export async function importFreebuffUsage(
  previous: StoredUsage,
  now = Date.now(),
): Promise<StoredUsage> {
  const freebuff = await nextFreebuff(previous, now);
  return saveOrAdoptFreebuff(freebuff, previous, now);
}

export async function importFreebuffText(
  previous: StoredUsage,
  text: string,
  importedAt = Date.now(),
): Promise<StoredUsage> {
  const previousInbox = await readTextFile(USAGE_STATS_FREEBUFF_IMPORT_PATH).catch(() => null);
  try {
    await writeTextFile(USAGE_STATS_FREEBUFF_IMPORT_PATH, text, previousInbox);
  } catch {
    const current = await readTextFile(USAGE_STATS_FREEBUFF_IMPORT_PATH).catch(() => null);
    if (current !== previousInbox) return previous;
    await writeTextFile(USAGE_STATS_FREEBUFF_IMPORT_PATH, text, current);
  }
  const sig = `${text.length}:${importedAt}`;
  const freebuff = mergeFreebuffImport(
    previous.freebuff ?? parseFreebuffLedger(previous.freebuffText),
    {
      incomingText: text,
      importSig: sig,
      now: importedAt,
      retentionDays: USAGE_STATS__RETENTION_DAYS,
    },
  );
  return saveOrAdoptFreebuff(freebuff, previous, importedAt);
}

async function run(script: string, args: string[], timeout: number): Promise<string | null> {
  const result = await exec(SHELL, ["-c", script, SCRIPT_NAME, ...args], { timeout }).catch(
    () => null,
  );
  return result && result.code === 0 ? result.stdout : null;
}

type ParseOptions = {
  keys: string;
  resetFirstBatch: boolean;
  forceFull: boolean;
  cacheFiles: UsageCache["files"];
  now: number;
  onBatch?: (rows: Map<string, ParsedUsageFile>, files: readonly ListedFile[]) => Promise<boolean>;
};

function sigSize(sig: string): number {
  const size = Number(sig.split(":")[0]);
  return Number.isFinite(size) && size > 0 ? size : 0;
}

function listedSize(file: ListedFile): number {
  return sigSize(file.sig);
}

function fileStart(
  file: ListedFile,
  cacheFiles: UsageCache["files"],
  forceFull: boolean,
): { path: string; offset: number; incremental: boolean; cursor?: UsageFileCursor } {
  const cached = cacheFiles[file.path]?.cursor;
  const size = listedSize(file);
  if (forceFull || !cached || cached.offset <= 0 || (size > 0 && size < cached.offset))
    return { path: file.path, offset: 0, incremental: false, cursor: cached };
  return { path: file.path, offset: cached.offset, incremental: true, cursor: cached };
}

async function parseBatch(
  agent: string,
  entries: readonly ReturnType<typeof fileStart>[],
  since: number,
  resetKeys: boolean,
  keys: string,
): Promise<Map<string, ParsedUsageFile> | null> {
  const initial = new Map<string, UsageFileCursor>(
    entries.flatMap((entry) => (entry.cursor ? [[entry.path, entry.cursor] as const] : [])),
  );
  const stdout = await run(
    PARSE_SCRIPT,
    [
      agent,
      keys,
      new Date(since).toISOString(),
      resetKeys ? "1" : "0",
      ...entries.flatMap((entry) => [entry.path, String(entry.offset)]),
    ],
    USAGE_STATS__PARSE_TIMEOUT_MS,
  );
  if (stdout === null) return null;
  const detailed = parseExtractDetailed(stdout, Math.floor(since / HOUR_MS), initial);
  for (const entry of entries) {
    const parsed = detailed.get(entry.path);
    if (parsed) parsed.incremental = entry.incremental;
  }
  return detailed;
}

async function parseOpencodeAgent(
  files: readonly ListedFile[],
  since: number,
  options: ParseOptions,
): Promise<Map<string, ParsedUsageFile>> {
  const parsed = new Map<string, ParsedUsageFile>();
  for (const file of files) {
    const cached = options.cacheFiles[file.path]?.cursor;
    const cursorMs = cached && cached.offset > since ? cached.offset : since;
    const stdout = await run(
      OPENCODE_SCRIPT,
      [file.path, String(cursorMs)],
      USAGE_STATS__PARSE_TIMEOUT_MS,
    );
    if (stdout !== null) {
      const rows =
        parseOpencode(file.path, stdout, Math.floor(since / HOUR_MS)).get(file.path) ?? [];
      parsed.set(file.path, {
        rows,
        cursor: { offset: options.now, total: -1, model: "" },
        incremental: cursorMs > since,
      });
    }
  }
  return parsed;
}

async function parseAgent(
  agent: string,
  files: readonly ListedFile[],
  since: number,
  options: ParseOptions,
): Promise<Map<string, ParsedUsageFile> | null> {
  if (agent === "opencode") return parseOpencodeAgent(files, since, options);
  const parsed = new Map<string, ParsedUsageFile>();

  for (let i = 0; i < files.length; i += USAGE_STATS__PARSE_BATCH_FILES) {
    const batchFiles = files.slice(i, i + USAGE_STATS__PARSE_BATCH_FILES);
    const entries = batchFiles.map((file) =>
      fileStart(file, options.cacheFiles, options.forceFull),
    );
    const rows = await parseBatch(
      agent,
      entries,
      since,
      options.resetFirstBatch && i === 0,
      options.keys,
    );
    if (!rows) {
      if (agent === "claude") return null;
      continue;
    }
    for (const entry of rows) parsed.set(...entry);
    if (options.onBatch && !(await options.onBatch(rows, batchFiles))) return null;
  }
  return parsed;
}

type ClaudeCheckpointFile = { sig: string; rows: UsageRow[]; cursor?: UsageFileCursor };
type ClaudeCheckpoint = { version: 1; files: Record<string, ClaudeCheckpointFile> };
type ClaudeParse = {
  files: Map<string, ParsedUsageFile>;
  stage: boolean;
  sigOverrides: Map<string, string>;
};

function validCheckpointCursor(cursor: UsageFileCursor | undefined): boolean {
  if (cursor === undefined) return true;
  if (!cursor || typeof cursor !== "object") return false;
  return typeof cursor.offset === "number" && typeof cursor.total === "number";
}

function validCheckpointFile(entry: ClaudeCheckpointFile | undefined): boolean {
  if (!entry || typeof entry.sig !== "string" || !Array.isArray(entry.rows)) return false;
  return validCheckpointCursor(entry.cursor);
}

function parseClaudeCheckpoint(text: string | null): ClaudeCheckpoint | null {
  if (!text) return null;
  let value: Partial<ClaudeCheckpoint> | null;
  try {
    value = JSON.parse(text) as Partial<ClaudeCheckpoint>;
  } catch {
    return null;
  }
  if (value?.version !== 1 || !value.files || typeof value.files !== "object") return null;
  for (const entry of Object.values(value.files)) if (!validCheckpointFile(entry)) return null;
  return value as ClaudeCheckpoint;
}

function resumableClaudeFiles(
  checkpoint: ClaudeCheckpoint,
  files: readonly ListedFile[],
): Map<string, ClaudeCheckpointFile> | null {
  const current = new Map(files.map((file) => [file.path, file]));
  const done = new Map<string, ClaudeCheckpointFile>();
  for (const [path, entry] of Object.entries(checkpoint.files)) {
    const listed = current.get(path);
    if (!listed || sigSize(listed.sig) < sigSize(entry.sig)) return null;
    done.set(path, entry);
  }
  return done.size > 0 ? done : null;
}

type ClaudeResume = {
  done: Map<string, ClaudeCheckpointFile>;
  checkpointText: string | null;
  resume: boolean;
};

async function claudeResumeState(
  files: readonly ListedFile[],
  rebuildIndex: boolean,
): Promise<ClaudeResume | null> {
  if (rebuildIndex) {
    const savedText = await readTextFile(CLAUDE_CHECKPOINT_PATH).catch(() => null);
    const stageExists =
      (
        await run(
          '[ -s "$1" ] && printf ok; exit 0',
          [CLAUDE_STAGE_PATH],
          USAGE_STATS__PARSE_TIMEOUT_MS,
        )
      )?.trim() === "ok";
    const checkpoint = parseClaudeCheckpoint(savedText);
    const valid = checkpoint && stageExists ? resumableClaudeFiles(checkpoint, files) : null;
    if (valid) return { done: valid, checkpointText: savedText, resume: true };
  }
  await run('rm -f "$1"', [CLAUDE_STAGE_PATH], USAGE_STATS__PARSE_TIMEOUT_MS);
  await run('rm -f "$1"', [CLAUDE_CHECKPOINT_PATH], USAGE_STATS__PARSE_TIMEOUT_MS);
  const staged = await run(
    STAGE_CLAUDE_INDEX_SCRIPT,
    [CLAUDE_KEYS_PATH, CLAUDE_STAGE_PATH],
    USAGE_STATS__PARSE_TIMEOUT_MS,
  );
  if (staged === null) return null;
  return { done: new Map(), checkpointText: null, resume: false };
}

function claudeCheckpointBatch(
  checkpointFiles: Record<string, ClaudeCheckpointFile>,
  initialText: string | null,
): NonNullable<ParseOptions["onBatch"]> {
  let lastText = initialText;
  return async (batchRows, batchFiles) => {
    for (const file of batchFiles) {
      const parsed = batchRows.get(file.path);
      if (parsed)
        checkpointFiles[file.path] = {
          sig: file.sig,
          rows: parsed.rows,
          ...(parsed.cursor ? { cursor: parsed.cursor } : {}),
        };
    }
    const text = JSON.stringify({ version: 1, files: checkpointFiles });
    try {
      await writeTextFile(CLAUDE_CHECKPOINT_PATH, text, lastText);
      lastText = text;
      return true;
    } catch {
      return false;
    }
  };
}

function mergeResumedClaudeFiles(
  rows: Map<string, ParsedUsageFile>,
  done: ReadonlyMap<string, ClaudeCheckpointFile>,
  files: readonly ListedFile[],
): Map<string, string> {
  const listedByPath = new Map(files.map((file) => [file.path, file]));
  const sigOverrides = new Map<string, string>();
  for (const [path, entry] of done) {
    rows.set(path, {
      rows: entry.rows,
      incremental: false,
      ...(entry.cursor ? { cursor: entry.cursor } : {}),
    });
    const listed = listedByPath.get(path);
    if (listed && listed.sig !== entry.sig) sigOverrides.set(path, entry.sig);
  }
  return sigOverrides;
}

async function parseClaude(
  files: readonly ListedFile[],
  since: number,
  rebuildIndex: boolean,
  cacheFiles: UsageCache["files"],
  now: number,
): Promise<ClaudeParse | null> {
  if (files.length === 0) return { files: new Map(), stage: false, sigOverrides: new Map() };
  await run(CLEANUP_CLAUDE_TEMPS_SCRIPT, [CLAUDE_KEYS_PATH], USAGE_STATS__PARSE_TIMEOUT_MS);
  const resumeState = await claudeResumeState(files, rebuildIndex);
  if (!resumeState) return null;
  const { done, checkpointText, resume } = resumeState;
  const checkpointFiles: Record<string, ClaudeCheckpointFile> = {};
  for (const [path, entry] of done) checkpointFiles[path] = entry;
  const remaining = resume ? files.filter((file) => !done.has(file.path)) : files;
  const rows = await parseAgent("claude", remaining, since, {
    keys: CLAUDE_STAGE_PATH,
    resetFirstBatch: rebuildIndex && !resume,
    forceFull: rebuildIndex,
    cacheFiles,
    now,
    onBatch: rebuildIndex ? claudeCheckpointBatch(checkpointFiles, checkpointText) : undefined,
  });
  if (!rows) return null;
  const sigOverrides = mergeResumedClaudeFiles(rows, done, files);
  return { files: rows, stage: true, sigOverrides };
}

type ClaudeIndexRepairMode = "current" | "repair" | "rebuild";

const WRITE_PATH_LIST_SCRIPT = `
dest=$1
shift
printf '%s\\n' "$@" > "$dest"`;

const CLAUDE_INDEX_MODE_SCRIPT = `
awk -F'\\t' -v since="$4" '
  FNR == 1 { pass++ }
  pass == 1 { current[$0] = 1; next }
  pass == 2 { changed[$0] = 1; next }
  $0 == "" { next }
  $1 == "key" { next }
  $1 == "${CLAUDE_REBUILD_PENDING}" { stale = 1; next }
  $1 == "F" { if ($2 == "") stale = 1; else indexed[$2] = 1; next }
  $2 == "" { stale = 1; next }
  !($2 in current) && $3 >= since { stale = 1 }
  END {
    if (stale) { print "rebuild"; exit }
    for (path in current)
      if (!(path in changed) && !(path in indexed)) { print "repair"; exit }
    print "current"
  }' "$2" "$3" "$1"`;

const CLAUDE_CURRENT_PATHS_PATH = `${CLAUDE_KEYS_PATH}.current`;
const CLAUDE_CHANGED_PATHS_PATH = `${CLAUDE_KEYS_PATH}.changed`;

async function claudeIndexRepairMode(
  files: readonly ListedFile[],
  changedPaths: ReadonlySet<string>,
  cachedPaths: ReadonlySet<string>,
  since: string,
): Promise<ClaudeIndexRepairMode> {
  const currentPaths = new Set(files.map((file) => file.path));
  const exists =
    (
      await run(
        '[ -f "$1" ] && printf ok; exit 0',
        [CLAUDE_KEYS_PATH],
        USAGE_STATS__PARSE_TIMEOUT_MS,
      )
    )?.trim() === "ok";
  if (!exists)
    return [...cachedPaths].some((path) => !currentPaths.has(path)) ? "rebuild" : "repair";
  await run(
    WRITE_PATH_LIST_SCRIPT,
    [CLAUDE_CURRENT_PATHS_PATH, ...currentPaths],
    USAGE_STATS__PARSE_TIMEOUT_MS,
  );
  await run(
    WRITE_PATH_LIST_SCRIPT,
    [CLAUDE_CHANGED_PATHS_PATH, ...changedPaths],
    USAGE_STATS__PARSE_TIMEOUT_MS,
  );
  const mode = (
    await run(
      CLAUDE_INDEX_MODE_SCRIPT,
      [CLAUDE_KEYS_PATH, CLAUDE_CURRENT_PATHS_PATH, CLAUDE_CHANGED_PATHS_PATH, since],
      USAGE_STATS__PARSE_TIMEOUT_MS,
    )
  )?.trim();
  await run('rm -f "$1"', [CLAUDE_CURRENT_PATHS_PATH], USAGE_STATS__PARSE_TIMEOUT_MS);
  await run('rm -f "$1"', [CLAUDE_CHANGED_PATHS_PATH], USAGE_STATS__PARSE_TIMEOUT_MS);
  return mode === "rebuild" || mode === "repair" || mode === "current" ? mode : "repair";
}

function claudeCachePaths(cache: UsageCache): Set<string> {
  return new Set(
    Object.entries(cache.files)
      .filter(([, file]) => file.agent === "claude")
      .map(([path]) => path),
  );
}

function filesToParse(
  agent: string,
  changed: readonly ListedFile[],
  claudeFiles: readonly ListedFile[],
  changedClaudePaths: ReadonlySet<string>,
  indexRepairMode: ClaudeIndexRepairMode,
): ListedFile[] {
  if (agent !== "claude" || indexRepairMode === "current")
    return changed.filter((file) => file.agent === agent);
  return [...claudeFiles].sort((a, b) => {
    const changedOrder =
      indexRepairMode === "repair"
        ? Number(changedClaudePaths.has(a.path)) - Number(changedClaudePaths.has(b.path))
        : 0;
    return changedOrder || a.mtime - b.mtime || a.path.localeCompare(b.path);
  });
}

async function saveUsageCache(text: string, previous: string | null): Promise<boolean> {
  try {
    await writeTextFile(USAGE_STATS_PATH, text, previous);
    return true;
  } catch {
    const current = await readUsageCache();
    if (previous === null || current.text !== previous) return false;
    try {
      await writeTextFile(USAGE_STATS_PATH, text, current.text);
      return true;
    } catch {
      return false;
    }
  }
}

async function promoteClaudeStage(
  mode: ClaudeIndexRepairMode,
  claudeFiles: readonly { path: string }[],
): Promise<boolean> {
  const keep = mode === "rebuild" ? claudeFiles.map((file) => file.path) : [];
  if (
    (await run(
      FINALIZE_CLAUDE_INDEX_SCRIPT,
      [CLAUDE_STAGE_PATH, ...keep],
      USAGE_STATS__PARSE_TIMEOUT_MS,
    )) === null
  )
    return false;
  if (
    (await run(
      'mv "$1" "$2"',
      [CLAUDE_STAGE_PATH, CLAUDE_KEYS_PATH],
      USAGE_STATS__PARSE_TIMEOUT_MS,
    )) === null
  )
    return false;
  await run('rm -f "$1"', [CLAUDE_CHECKPOINT_PATH], USAGE_STATS__PARSE_TIMEOUT_MS);
  return true;
}

const MARK_REBUILD_PENDING_SCRIPT = `
if [ -s "$1" ] && grep -q -F "$2" "$1"; then exit 0; fi
[ ! -s "$1" ] && printf 'key\\tfile\\ttime\\n' > "$1"
[ -n "$(tail -c 1 "$1")" ] && printf '\\n' >> "$1"
printf '%s\\t%s\\t%s\\n' "$2" "$2" "$3" >> "$1"`;

async function keepClaudeRebuildPending(since: number): Promise<void> {
  await run(
    MARK_REBUILD_PENDING_SCRIPT,
    [CLAUDE_KEYS_PATH, CLAUDE_REBUILD_PENDING, new Date(since).toISOString()],
    USAGE_STATS__PARSE_TIMEOUT_MS,
  );
}

export async function scanUsage(
  agents: readonly string[],
  previous: StoredUsage,
  now = Date.now(),
): Promise<StoredUsage> {
  const since = now - USAGE_STATS__RETENTION_DAYS * DAY_MS;
  const listing = await run(
    LIST_SCRIPT,
    [String(USAGE_STATS__RETENTION_DAYS + 1), ...agents],
    USAGE_STATS__LIST_TIMEOUT_MS,
  );
  if (listing === null) {
    if (agents.includes("claude")) await keepClaudeRebuildPending(since);
    return previous;
  }
  const listed = parseListing(listing);
  const changed = changedFiles(previous.cache, listed);
  const claudeFiles = listed.filter((file) => file.agent === "claude");
  const changedClaudePaths = claudePathsOf(changed);
  const indexRepairMode = await scanIndexRepairMode({
    agents,
    claudeFiles,
    changedClaudePaths,
    cache: previous.cache,
    since,
  });
  const parseResult = await parseScanAgents({
    agents,
    changed,
    claudeFiles,
    changedClaudePaths,
    indexRepairMode,
    since,
    now,
    cacheFiles: previous.cache.files,
  });
  if (!parseResult) {
    if (agents.includes("claude")) await keepClaudeRebuildPending(since);
    return previous;
  }
  const { parsed, claudeStage, sigOverrides } = parseResult;
  dropUnchangedRepairedClaude(parsed, indexRepairMode, claudeFiles, changedClaudePaths);
  const next = mergeUsage(
    previous.cache,
    withSigOverrides(listed, sigOverrides),
    parsed,
    new Set(agents),
    Math.floor(since / HOUR_MS),
  );
  return persistScan({
    next,
    previous,
    now,
    indexRepairMode,
    claudeFiles,
    since,
    promoteStage: claudeStage,
  });
}

async function scanIndexRepairMode(input: {
  agents: readonly string[];
  claudeFiles: readonly ListedFile[];
  changedClaudePaths: ReadonlySet<string>;
  cache: UsageCache;
  since: number;
}): Promise<ClaudeIndexRepairMode> {
  if (!input.agents.includes("claude") || input.claudeFiles.length === 0) return "current";
  return claudeIndexRepairMode(
    input.claudeFiles,
    input.changedClaudePaths,
    claudeCachePaths(input.cache),
    new Date(input.since).toISOString(),
  );
}

function claudePathsOf(files: readonly ListedFile[]): Set<string> {
  return new Set(files.filter((file) => file.agent === "claude").map((file) => file.path));
}

function dropUnchangedRepairedClaude(
  parsed: Map<string, ParsedUsageFile>,
  mode: ClaudeIndexRepairMode,
  claudeFiles: readonly ListedFile[],
  changedClaudePaths: ReadonlySet<string>,
): void {
  if (mode !== "repair") return;
  for (const file of claudeFiles) if (!changedClaudePaths.has(file.path)) parsed.delete(file.path);
}

type ScanAgentsInput = {
  agents: readonly string[];
  changed: readonly ListedFile[];
  claudeFiles: readonly ListedFile[];
  changedClaudePaths: ReadonlySet<string>;
  indexRepairMode: ClaudeIndexRepairMode;
  since: number;
  now: number;
  cacheFiles: UsageCache["files"];
};

type ScanAgentsResult = {
  parsed: Map<string, ParsedUsageFile>;
  claudeStage: boolean;
  sigOverrides: Map<string, string>;
};

async function parseScanAgents(input: ScanAgentsInput): Promise<ScanAgentsResult | null> {
  const { agents, changed, claudeFiles, changedClaudePaths, indexRepairMode, since, now } = input;
  const [claudeParsed, otherResults] = await Promise.all([
    agents.includes("claude")
      ? parseClaude(
          filesToParse("claude", changed, claudeFiles, changedClaudePaths, indexRepairMode),
          since,
          indexRepairMode !== "current",
          input.cacheFiles,
          now,
        )
      : Promise.resolve(undefined),
    Promise.all(
      agents
        .filter((agent) => agent !== "claude")
        .map((agent) =>
          parseAgent(
            agent,
            filesToParse(agent, changed, claudeFiles, changedClaudePaths, indexRepairMode),
            since,
            {
              keys: CLAUDE_KEYS_PATH,
              resetFirstBatch: false,
              forceFull: false,
              cacheFiles: input.cacheFiles,
              now,
            },
          ),
        ),
    ),
  ]);
  if (claudeParsed === null || otherResults.some((result) => result === null)) return null;
  return {
    parsed: new Map<string, ParsedUsageFile>([
      ...(claudeParsed?.files ?? []),
      ...otherResults.flatMap((result) => (result === null ? [] : [...result])),
    ]),
    claudeStage: claudeParsed?.stage ?? false,
    sigOverrides: claudeParsed?.sigOverrides ?? new Map<string, string>(),
  };
}

function withSigOverrides(
  listed: readonly ListedFile[],
  sigOverrides: ReadonlyMap<string, string>,
): ListedFile[] {
  if (!sigOverrides.size) return [...listed];
  return listed.map((file) =>
    sigOverrides.has(file.path) ? { ...file, sig: sigOverrides.get(file.path) ?? file.sig } : file,
  );
}

type PersistScanInput = {
  next: UsageCache;
  previous: StoredUsage;
  now: number;
  indexRepairMode: ClaudeIndexRepairMode;
  claudeFiles: readonly ListedFile[];
  since: number;
  promoteStage: boolean;
};

async function persistScan(input: PersistScanInput): Promise<StoredUsage> {
  const { next, previous, now, indexRepairMode, claudeFiles, since, promoteStage } = input;
  const text = JSON.stringify(next);
  let freebuff = await nextFreebuff(previous, now);
  let freebuffText = JSON.stringify(freebuff);
  if (freebuff !== (previous.freebuff ?? null)) {
    const adopted = await saveOrAdoptFreebuff(freebuff, previous, now);
    freebuff = adopted.freebuff;
    freebuffText = adopted.freebuffText ?? freebuffText;
  }
  if (text !== previous.text && !(await saveUsageCache(text, previous.text))) {
    if (promoteStage && indexRepairMode !== "current") await keepClaudeRebuildPending(since);
    return { ...previous, freebuff, freebuffText };
  }
  if (promoteStage) await promoteClaudeStage(indexRepairMode, claudeFiles);
  return { cache: next, text, freebuff, freebuffText };
}
