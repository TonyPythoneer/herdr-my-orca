import { exec, window } from "herdr";
import {
  FILES__DIRECTORY_BATCH_ARGUMENT_MAX_CHARACTERS,
  FILES__DIRECTORY_BATCH_RESPONSE_TARGET_BYTES,
  FILES__LIST_ENTRIES_PER_FOLDER_COUNT,
} from "../../../config/system-settings/files-policy.js";

export type FileEntry = { name: string; dir: boolean; link?: boolean };
export type DirectoryListingError = Error & { code?: "ENOENT" };

const FOLDER_ERROR = "Cannot list this folder";
const ENTRY_LIMIT = FILES__LIST_ENTRIES_PER_FOLDER_COUNT + 1;
const LISTING_MARKERS = new Set(["end", "error", "missing"]);

function folderError(missing = false): DirectoryListingError {
  const error = new Error(FOLDER_ERROR) as DirectoryListingError;
  if (missing) error.code = "ENOENT";
  return error;
}

const SHELL_LIST = `
size=0
for folder do
  if [ ! -e "$folder" ]; then
    parent=\${folder%/*}
    [ "$parent" = "$folder" ] && parent=.
    [ -n "$parent" ] || parent=/
    if [ -r "$parent" ] && [ -x "$parent" ]; then printf 'missing\\0'; else printf 'error\\0'; fi
    continue
  fi
  if [ ! -d "$folder" ] || [ ! -r "$folder" ] || [ ! -x "$folder" ]; then
    printf 'error\\0'
    continue
  fi
  n=0
  for p in "$folder"/* "$folder"/.[!.]* "$folder"/..?*; do
    [ -e "$p" ] || [ -L "$p" ] || continue
    name=\${p##*/}
    [ "$name" = .git ] && continue
    if [ -L "$p" ]; then if [ -d "$p" ]; then kind=L; else kind=l; fi; elif [ -d "$p" ]; then kind=d; else kind=f; fi
    printf '%s\\0%s\\0' "$kind" "$name"
    size=$((size + 4 * \${#name} + 3))
    n=$((n + 1))
    [ "$n" -lt ${ENTRY_LIMIT} ] || break
  done
  printf 'end\\0'
  [ "$size" -lt ${FILES__DIRECTORY_BATCH_RESPONSE_TARGET_BYTES} ] || break
done
`;

const POWERSHELL_LIST = `
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
& {
  $results = [Collections.Generic.List[object]]::new()
  $size = 0
  foreach ($folder in $args) {
    try {
      $entries = @(Get-ChildItem -LiteralPath $folder -Force -ErrorAction Stop |
        Where-Object Name -ne '.git' | Select-Object -First ${ENTRY_LIMIT} | ForEach-Object {
          @{ name=$_.Name; dir=($_.PSIsContainer -and (-not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -or -not $_.LinkType -or ($_.Target -and [IO.Directory]::Exists(([IO.Path]::Combine([IO.Path]::GetDirectoryName($_.FullName), $_.Target[0])))))); link=($_.LinkType -ne $null) }
        })
      $results.Add($entries)
      foreach ($entry in $entries) { $size += 6 * $entry.name.Length + 50 }
    } catch {
      if ($_.CategoryInfo.Category -eq 'ObjectNotFound') { $results.Add(@{ missing=$true }) } else { $results.Add($_.Exception.Message) }
      $size += 6 * $_.Exception.Message.Length
    }
    if ($size -ge ${FILES__DIRECTORY_BATCH_RESPONSE_TARGET_BYTES}) { break }
  }
  ConvertTo-Json -InputObject $results.ToArray() -Depth 4 -Compress
}`;

function parseShellListings(stdout: string): (FileEntry[] | DirectoryListingError)[] {
  const results: (FileEntry[] | DirectoryListingError)[] = [];
  let entries: FileEntry[] = [];
  const fields = stdout.split("\0");
  for (let i = 0; i < fields.length - 1; i++) {
    const kind = fields[i];
    if (LISTING_MARKERS.has(kind)) {
      results.push(kind === "end" ? entries : folderError(kind === "missing"));
      entries = [];
    } else if (
      (kind === "d" || kind === "L" || kind === "l" || kind === "f") &&
      i + 1 < fields.length - 1
    ) {
      entries.push({
        name: fields[++i],
        dir: kind === "d" || kind === "L",
        link: kind === "L" || kind === "l",
      });
    } else {
      throw new Error(FOLDER_ERROR);
    }
  }
  return results;
}

async function windowsListings(
  paths: string[],
  on: string | null,
  timeout?: number,
): Promise<(FileEntry[] | DirectoryListingError)[]> {
  const folders = paths.map((path) => `'${path.replace(/['‘’‚‛]/g, "$&$&")}'`).join(" ");
  const result = await exec(
    "powershell",
    ["-NoProfile", "-Command", `${POWERSHELL_LIST} ${folders}`],
    listingExecOptions(on, timeout),
  );
  if (result.code !== 0) throw new Error(result.stderr || FOLDER_ERROR);
  const listings: unknown = JSON.parse(result.stdout);
  if (!Array.isArray(listings)) throw new Error(FOLDER_ERROR);
  return listings.map((listing: unknown) => {
    if (typeof listing === "string") return new Error(listing);
    if (
      typeof listing === "object" &&
      listing !== null &&
      "missing" in listing &&
      listing.missing === true
    )
      return folderError(true);
    if (!Array.isArray(listing) || !listing.every(isWindowsFileEntry))
      throw new Error(FOLDER_ERROR);
    return listing;
  });
}

function isWindowsFileEntry(entry: unknown): entry is FileEntry {
  return (
    typeof entry === "object" &&
    entry !== null &&
    "name" in entry &&
    typeof entry.name === "string" &&
    "dir" in entry &&
    typeof entry.dir === "boolean" &&
    "link" in entry &&
    typeof entry.link === "boolean"
  );
}

function directoryBatch(paths: readonly string[], offset: number): string[] {
  let length = 0;
  let end = offset;
  for (; end < paths.length; end++) {
    length += paths[end].length + 3;
    if (end > offset && length > FILES__DIRECTORY_BATCH_ARGUMENT_MAX_CHARACTERS) break;
  }
  return paths.slice(offset, end);
}

function listingExecOptions(on: string | null, timeout?: number) {
  return timeout === undefined ? { on } : { on, timeout };
}

export async function* listDirectories(
  paths: readonly string[],
  on: string | null,
  timeout?: number,
): AsyncGenerator<FileEntry[] | DirectoryListingError> {
  let windows = !on && window()?.platform === "windows";
  for (let offset = 0; offset < paths.length;) {
    const batch = directoryBatch(paths, offset);
    let listings: (FileEntry[] | DirectoryListingError)[];
    if (windows) {
      listings = await windowsListings(batch, on, timeout);
    } else {
      try {
        const result = await exec(
          "sh",
          ["-c", SHELL_LIST, "files", ...batch],
          listingExecOptions(on, timeout),
        );
        if (result.code !== 0) throw new Error(result.stderr || FOLDER_ERROR);
        listings = parseShellListings(result.stdout);
      } catch (error) {
        if (!on || !String(error).includes("cannot start sh: program not found")) throw error;
        windows = true;
        continue;
      }
    }
    if (!listings.length || listings.length > batch.length) throw new Error(FOLDER_ERROR);
    yield* listings;
    offset += listings.length;
  }
}
