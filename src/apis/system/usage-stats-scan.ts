import { appHome, exec, readTextFile, writeTextFile } from "herdr";
import { USAGE_STATS__CACHE_FILE } from "../../config/definitions/usage-stats-storage.js";
import {
  USAGE_STATS__LIST_TIMEOUT_MS,
  USAGE_STATS__PARSE_BATCH_FILES,
  USAGE_STATS__PARSE_TIMEOUT_MS,
  USAGE_STATS__RETENTION_DAYS,
} from "../../config/system-settings/usage-stats-policy.js";
import {
  changedFiles,
  mergeUsage,
  parseExtract,
  parseListing,
  parseOpencode,
  parseUsageCache,
  type ListedFile,
  type UsageCache,
  type UsageRow,
} from "../../models/usage-stats.js";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const SHELL = "sh";
const SCRIPT_NAME = "usage-stats";
const CLAUDE_REBUILD_PENDING = "__REBUILD_PENDING__";
export const USAGE_STATS_PATH = `${appHome()}/${USAGE_STATS__CACHE_FILE}`;

const CLAUDE_KEYS_PATH = `${appHome()}/usage-stats-claude-keys.tsv`;

const LIST_SCRIPT = `
if stat -f %z / >/dev/null 2>&1; then fmt=-f; spec='%z	%m	%N'; else fmt=-c; spec='%s	%Y	%n'; fi
roots() { case "$1" in
  claude) printf '%s\\n' "\${CLAUDE_CONFIG_DIR:-$HOME/.claude}/projects" ;;
  codex) printf '%s\\n' "\${CODEX_HOME:-$HOME/.codex}/sessions" "\${CODEX_HOME:-$HOME/.codex}/archived_sessions" ;;
  pi) printf '%s\\n' "\${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}/sessions" ;;
  omp) printf '%s\\n' "\${OMP_CODING_AGENT_DIR:-$HOME/.omp/agent}/sessions" ;;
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
    [ -d "$dir" ] && find "$dir" -type f -name '*.jsonl' -mtime -"$days" -exec stat $fmt "$agent	$spec" {} + 2>/dev/null
  done
done
exit 0`;

const PARSE_SCRIPT = `
agent=$1; keys=$2; since=$3; reset_keys=$4; shift 4
extract() {
  for f; do
    printf '\\036%s\\n' "$f"
    case "$agent" in
      claude) LC_ALL=C grep -F '"output_tokens"' "$f" ;;
      codex) LC_ALL=C grep -F -e '"turn_context"' -e '"token_count"' "$f" ;;
      *) LC_ALL=C grep -F '"usage"' "$f" ;;
    esac
  done | jq -rR --arg agent "$agent" '
    if startswith("\\u001e") then "F\\t" + .[1:]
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
  pass == 1 { if ($1 == "F") mine[$2] = 1; next }
  pass == 2 {
    if ($1 == "F") { if (!($2 in mine)) print > out; next }
    if (!($2 in mine) && $3 >= since) { owner[$1] = $2; print > out }
    next
  }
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
next=$(mktemp "$keys.next.XXXXXX") || exit 1
trap 'rm -f "$next"' EXIT HUP INT TERM
awk -F'\\t' '$1 != "${CLAUDE_REBUILD_PENDING}" { print }' "$keys" > "$next" || exit 1
mv "$next" "$keys"`;

const OPENCODE_SCRIPT = `sqlite3 -readonly -separator '	' "$1" "select time_created / 3600000,
  coalesce(json_extract(data, '$.model.id'), ''), session_id,
  sum(coalesce(json_extract(data, '$.tokens.input'), 0)),
  sum(coalesce(json_extract(data, '$.tokens.cache.read'), 0)),
  sum(coalesce(json_extract(data, '$.tokens.cache.write'), 0)),
  sum(coalesce(json_extract(data, '$.tokens.output'), 0) + coalesce(json_extract(data, '$.tokens.reasoning'), 0))
from session_message where type in ('assistant', 'compaction') and time_created >= $2 group by 1, 2, 3"`;

export type StoredUsage = { cache: UsageCache; text: string | null };

export async function readUsageCache(): Promise<StoredUsage> {
  const text = await readTextFile(USAGE_STATS_PATH).catch(() => null);
  return { cache: parseUsageCache(text), text };
}

async function run(script: string, args: string[], timeout: number): Promise<string | null> {
  const result = await exec(SHELL, ["-c", script, SCRIPT_NAME, ...args], { timeout }).catch(
    () => null,
  );
  return result && result.code === 0 ? result.stdout : null;
}

async function parseBatch(
  agent: string,
  batch: readonly string[],
  since: number,
  resetKeys: boolean,
): Promise<Map<string, UsageRow[]> | null> {
  const stdout = await run(
    PARSE_SCRIPT,
    [agent, CLAUDE_KEYS_PATH, new Date(since).toISOString(), resetKeys ? "1" : "0", ...batch],
    USAGE_STATS__PARSE_TIMEOUT_MS,
  );
  return stdout === null ? null : parseExtract(stdout, Math.floor(since / HOUR_MS));
}

async function parseAgent(
  agent: string,
  files: readonly ListedFile[],
  since: number,
  rebuildClaudeIndex = false,
): Promise<Map<string, UsageRow[]> | null> {
  const parsed = new Map<string, UsageRow[]>();
  if (agent === "opencode") {
    for (const file of files) {
      const stdout = await run(
        OPENCODE_SCRIPT,
        [file.path, String(since)],
        USAGE_STATS__PARSE_TIMEOUT_MS,
      );
      if (stdout !== null)
        for (const entry of parseOpencode(file.path, stdout, Math.floor(since / HOUR_MS)))
          parsed.set(...entry);
    }
    return parsed;
  }

  for (let i = 0; i < files.length; i += USAGE_STATS__PARSE_BATCH_FILES) {
    const batch = files.slice(i, i + USAGE_STATS__PARSE_BATCH_FILES).map((file) => file.path);
    const rows = await parseBatch(agent, batch, since, rebuildClaudeIndex && i === 0);
    if (!rows) {
      if (rebuildClaudeIndex) return null;
      continue;
    }
    for (const entry of rows) parsed.set(...entry);
  }
  return parsed;
}

type ClaudeIndexRepairMode = "current" | "repair" | "rebuild";

function indexedClaudePaths(
  index: string,
  currentPaths: ReadonlySet<string>,
): {
  paths: Set<string>;
  hasStaleOwner: boolean;
} {
  const paths = new Set<string>();
  let hasStaleOwner = false;
  for (const line of index.split("\n")) {
    if (!line) continue;
    const [key, owner] = line.split("\t");
    if (key === "key") continue;
    if (key === "F" && owner) paths.add(owner);
    if (key === CLAUDE_REBUILD_PENDING || !owner || !currentPaths.has(owner)) hasStaleOwner = true;
  }
  return { paths, hasStaleOwner };
}

async function claudeIndexRepairMode(
  files: readonly ListedFile[],
  changedPaths: ReadonlySet<string>,
  cachedPaths: ReadonlySet<string>,
): Promise<ClaudeIndexRepairMode> {
  const currentPaths = new Set(files.map((file) => file.path));
  const index = await readTextFile(CLAUDE_KEYS_PATH).catch(() => null);
  if (index === null)
    return [...cachedPaths].some((path) => !currentPaths.has(path)) ? "rebuild" : "repair";
  const { paths: indexedPaths, hasStaleOwner } = indexedClaudePaths(index, currentPaths);
  if (hasStaleOwner) return "rebuild";
  return files.some((file) => !changedPaths.has(file.path) && !indexedPaths.has(file.path))
    ? "repair"
    : "current";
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
  if (listing === null) return previous;
  const listed = parseListing(listing);
  const changed = changedFiles(previous.cache, listed);
  const claudeFiles = listed.filter((file) => file.agent === "claude");
  const changedClaudePaths = new Set(
    changed.filter((file) => file.agent === "claude").map((file) => file.path),
  );
  const cachedClaudePaths = claudeCachePaths(previous.cache);
  const indexRepairMode =
    agents.includes("claude") && claudeFiles.length > 0
      ? await claudeIndexRepairMode(claudeFiles, changedClaudePaths, cachedClaudePaths)
      : "current";
  const results = await Promise.all(
    agents.map((agent) =>
      parseAgent(
        agent,
        filesToParse(agent, changed, claudeFiles, changedClaudePaths, indexRepairMode),
        since,
        agent === "claude" && indexRepairMode !== "current",
      ),
    ),
  );
  if (results.some((result) => result === null)) return previous;
  const parsed = new Map(results.flatMap((result) => (result === null ? [] : [...result])));
  if (indexRepairMode === "repair")
    for (const file of claudeFiles)
      if (!changedClaudePaths.has(file.path)) parsed.delete(file.path);
  const next = mergeUsage(
    previous.cache,
    listed,
    parsed,
    new Set(agents),
    Math.floor(since / HOUR_MS),
  );
  const text = JSON.stringify(next);
  if (text !== previous.text && !(await saveUsageCache(text, previous.text))) return previous;
  if (indexRepairMode !== "current")
    await run(FINALIZE_CLAUDE_INDEX_SCRIPT, [CLAUDE_KEYS_PATH], USAGE_STATS__PARSE_TIMEOUT_MS);
  return { cache: next, text };
}
