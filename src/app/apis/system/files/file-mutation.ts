import {
  hasUnsafePart,
  sameWorkspace,
  type ShellExec,
  type WorkspaceTarget,
} from "@/app/apis/system/files/workspace-path";

const MODES = ["touch", "mkdir", "mv", "duplicate"];

export type FileMutationTarget = WorkspaceTarget & { mode: string; full: string };

const FILE_ACTION_SCRIPT = `
dir=$1; rest=$2; mode=$3; name=$4; source=$5; stem=$6; ext=$7
if [ -L "$dir" ] || [ ! -d "$dir" ]; then echo 'Unsafe or missing workspace root' >&2; exit 1; fi
while [ -n "$rest" ]; do
  case "$rest" in */*) part=\${rest%%/*}; rest=\${rest#*/};; *) part=$rest; rest=;; esac
  dir="$dir/$part"
  if [ -L "$dir" ] || [ ! -d "$dir" ]; then echo 'Unsafe or missing parent directory' >&2; exit 1; fi
done
if [ "$mode" = duplicate ]; then
  if [ -L "$source" ] || [ ! -f "$source" ]; then echo 'Source is missing or is not a regular file' >&2; exit 1; fi
  dest="$dir/$stem copy$ext"; n=2
  while [ -e "$dest" ] || [ -L "$dest" ]; do dest="$dir/$stem copy $n$ext"; n=$((n + 1)); done
  (
    umask 077; set -C; set -e
    exec 3> "$dest"
    cat "$source" >&3
    permissions=$(stat -f '%Lp' "$source" 2>/dev/null) || permissions=$(stat -c '%a' "$source")
    case "$permissions" in ''|*[!0-7]*) echo 'Cannot read source permissions' >&2; exit 1;; esac
    while [ \${#permissions} -gt 3 ]; do permissions=\${permissions#?}; done
    chmod "$permissions" /dev/fd/3
  ) || { echo "Copy failed; an incomplete file may remain at $dest" >&2; exit 1; }
  exit 0
fi
dest="$dir/$name"
if [ -e "$dest" ] || [ -L "$dest" ]; then echo 'Destination already exists' >&2; exit 1; fi
case "$mode" in
  touch) (set -C; : > "$dest") ;;
  mkdir) mkdir -- "$dest" ;;
  mv)
    if [ -L "$source" ] || [ ! -e "$source" ]; then echo 'Source is missing or is a symbolic link' >&2; exit 1; fi
    mv -n -- "$source" "$dest" || exit 1
    if [ -e "$source" ] || [ -L "$source" ]; then echo 'Destination already exists or rename failed' >&2; exit 1; fi ;;
esac
`;

const isSingleName = (name: string): boolean =>
  Boolean(name) && Boolean(name.trim()) && name !== "." && name !== ".." && !/[/\\\0]/.test(name);

function validateRequest(
  target: FileMutationTarget | undefined,
  current: unknown,
  name: string,
): asserts target is FileMutationTarget {
  if (!target?.cwd || !target.space || !sameWorkspace(target, current)) {
    throw new Error("Workspace or host changed; action was cancelled.");
  }
  if (!isSingleName(name)) throw new Error("Enter a single valid file name.");
  if (!MODES.includes(target.mode)) throw new Error("Invalid action.");
}

function relativeFolder(parent: string, root: string, prefix: string, cwd: string): string | null {
  if (parent === root || (cwd === "/" && parent === "/")) return "";
  return parent.startsWith(prefix) ? parent.slice(prefix.length) : null;
}

function assertSource(target: FileMutationTarget, prefix: string, name: string): void {
  const { full } = target;
  if (!full.startsWith(prefix) || !full.slice(prefix.length) || full.endsWith("/"))
    throw new Error("Invalid source.");
  if (target.mode === "duplicate" && full.slice(full.lastIndexOf("/") + 1) !== name) {
    throw new Error("Invalid source name.");
  }
}

function resolvePaths(
  target: FileMutationTarget,
  name: string,
): { root: string; relative: string } {
  const root = target.cwd.replace(/\/+$/, ""),
    prefix = root ? `${root}/` : "/";
  const hasSource = target.mode === "mv" || target.mode === "duplicate";
  const parent = hasSource ? target.full.replace(/\/[^/]*$/, "") : target.full;
  const relative = relativeFolder(parent, root, prefix, target.cwd);
  if (relative === null || (relative && hasUnsafePart(relative)))
    throw new Error("Invalid target folder.");
  if (hasSource) assertSource(target, prefix, name);
  return { root, relative };
}

export async function mutateFile(
  target: FileMutationTarget | undefined,
  current: unknown,
  name: string,
  exec: ShellExec,
): Promise<void> {
  validateRequest(target, current, name);
  const { root, relative } = resolvePaths(target, name);
  const dot = name.lastIndexOf("."),
    stem = dot > 0 ? name.slice(0, dot) : name,
    ext = dot > 0 ? name.slice(dot) : "";
  const result = await exec(
    "sh",
    [
      "-c",
      FILE_ACTION_SCRIPT,
      "file-action",
      root || "/",
      relative,
      target.mode,
      name,
      target.full,
      stem,
      ext,
    ],
    { on: target.on },
  );
  if (result.code !== 0)
    throw new Error((result.stderr || result.stdout || "File operation failed").trim());
}
