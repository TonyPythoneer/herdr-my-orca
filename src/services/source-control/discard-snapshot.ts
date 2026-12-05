import { exec as herdrExec, type ExecResult } from "herdr";
import { chunkPaths, GIT_OPTIONS } from "../../apis/system/git/options.js";
import { SOURCE_CONTROL__DISCARD_MAX_GIT_OUTPUT_CHARS_COUNT } from "../../config/system-settings/source-control.js";

export type SnapshotTarget = { root?: string | null; on?: string | null };
export type SnapshotExec = (
  command: string,
  args: string[],
  options: { cwd?: string; on?: string | null },
) => Promise<ExecResult>;

const isUnsafeDiscardPath = (path: string): boolean =>
  !path || path.startsWith("/") || path.split("/").some((s) => !s || s === "." || s === "..");

function assertValidDiscardRequest(
  target: SnapshotTarget | null | undefined,
  paths: string[],
): asserts target is SnapshotTarget & { root: string } {
  if (!target?.root || !paths.length || paths.some(isUnsafeDiscardPath))
    throw new Error("Invalid discard target.");
}

export async function discardSnapshot(
  target: SnapshotTarget | null | undefined,
  paths: string[],
  exec: SnapshotExec = herdrExec,
): Promise<string> {
  assertValidDiscardRequest(target, paths);
  const result: string[] = [];
  for (const part of chunkPaths(paths)) {
    const opts = { cwd: target.root, on: target.on };
    for (const args of [
      ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--", ...part],
      ["ls-files", "--stage", "-z", "--", ...part],
    ]) {
      const r = await exec("git", [...GIT_OPTIONS, ...args], opts);
      if (r.code !== 0 || r.stdout.length > SOURCE_CONTROL__DISCARD_MAX_GIT_OUTPUT_CHARS_COUNT)
        throw new Error("Cannot verify Git state before discard.");
      result.push(r.stdout);
    }
    const script = `
root=$1; shift
if [ -L "$root" ] || [ ! -d "$root" ]; then echo 'Unsafe or missing repository root' >&2; exit 1; fi
for path do
  rest=$path; dir=.
  while case "$rest" in */*) true;; *) false;; esac; do
    part=\${rest%%/*}; rest=\${rest#*/}; dir="$dir/$part"
    if [ -L "$dir" ]; then echo 'Unsafe parent directory' >&2; exit 1; fi
    if [ ! -d "$dir" ]; then printf 'missing\\n'; continue 2; fi
  done
  file="$dir/$rest"
  if [ -L "$file" ]; then echo 'Symbolic link cannot be safely discarded' >&2; exit 1; fi
  if [ ! -e "$file" ]; then printf 'missing\\n'; continue; fi
  if [ ! -f "$file" ]; then echo 'Not a regular file' >&2; exit 1; fi
  permissions=$(stat -f '%Lp' "$file" 2>/dev/null) || permissions=$(stat -c '%a' "$file") || exit 1
  hash=$(git hash-object --no-filters -- "$file") || exit 1
  printf '%s %s\\n' "$permissions" "$hash"
done
`;
    const r = await exec(
      "sh",
      ["-c", script, "discard-snapshot", target.root.replace(/\/+$/, "") || "/", ...part],
      opts,
    );
    if (r.code !== 0) throw new Error((r.stderr || "Cannot verify files before discard.").trim());
    result.push(r.stdout);
  }
  return JSON.stringify(result);
}

export async function assertDiscardUnchanged(
  target: SnapshotTarget | null | undefined,
  paths: string[],
  snapshot: string,
  exec: SnapshotExec = herdrExec,
): Promise<void> {
  if ((await discardSnapshot(target, paths, exec)) !== snapshot)
    throw new Error("Files or index changed. Refresh and confirm again.");
}
