import { appHome, closeOverlay, exec, layout, nextCommand, openOverlay, props, readTextFile, run, setShared, settings, shared, spaces, theme, watchFolder, window, writeTextFile } from "herdr";
import { View, div, svg } from "gpui-kit";
import { Editor, EditorState, Input, InputState, Scrollbar, VirtualListScrollHandle, h_flex, v_flex, v_virtual_list } from "gpui-base";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG = `mods/${APP_PREFIX}-assets/chevron-down--files.svg`;
const PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-right--agent-settings.svg`;
const PRODUCT_ASSET__CIRCLE_SLASH_SVG = `mods/${APP_PREFIX}-assets/circle-slash.svg`;
const PRODUCT_ASSET__ELLIPSIS_FILES_SVG = `mods/${APP_PREFIX}-assets/ellipsis--files.svg`;
const PRODUCT_ASSET__EYE_CHANGES_SVG = `mods/${APP_PREFIX}-assets/eye--changes.svg`;
const PRODUCT_ASSET__FILE_BRACES_SVG = `mods/${APP_PREFIX}-assets/file-braces.svg`;
const PRODUCT_ASSET__FILE_TEXT_FILES_SVG = `mods/${APP_PREFIX}-assets/file-text--files.svg`;
const PRODUCT_ASSET__FILES_FILES_SVG = `mods/${APP_PREFIX}-assets/files--files.svg`;
const PRODUCT_ASSET__FOLDER_FILES_SVG = `mods/${APP_PREFIX}-assets/folder--files.svg`;
const PRODUCT_ASSET__FOLDER_PLUS_FILES_SVG = `mods/${APP_PREFIX}-assets/folder-plus--files.svg`;
const PRODUCT_ASSET__LIST_COLLAPSE_SVG = `mods/${APP_PREFIX}-assets/list-collapse.svg`;
const PRODUCT_ASSET__LIST_FILTER_SVG = `mods/${APP_PREFIX}-assets/list-filter.svg`;
const PRODUCT_ASSET__LOADER_CIRCLE_SVG = `mods/${APP_PREFIX}-assets/loader-circle.svg`;
const PRODUCT_ASSET__PENCIL_FILES_SVG = `mods/${APP_PREFIX}-assets/pencil--files.svg`;
const PRODUCT_ASSET__PLUS_CHANGES_SVG = `mods/${APP_PREFIX}-assets/plus--changes.svg`;
const PRODUCT_ASSET__REFRESH_CW_SVG = `mods/${APP_PREFIX}-assets/refresh-cw.svg`;
const PRODUCT_ASSET__SQUARE_PEN_FILES_SVG = `mods/${APP_PREFIX}-assets/square-pen--files.svg`;
const PRODUCT_ASSET__X_FILES_SVG = `mods/${APP_PREFIX}-assets/x--files.svg`;
const PRODUCT_ASSET_SOURCE__FILES__CHEVRON_DOWN_SVG = `mods/${APP_PREFIX}-files/chevron-down.svg`;
const PRODUCT_ASSET_SOURCE__FILES__CHEVRON_RIGHT_SVG = `mods/${APP_PREFIX}-files/chevron-right.svg`;
const PRODUCT_ASSET_SOURCE__FILES__ELLIPSIS_SVG = `mods/${APP_PREFIX}-files/ellipsis.svg`;
const PRODUCT_ASSET_SOURCE__FILES__EYE_SVG = `mods/${APP_PREFIX}-files/eye.svg`;
const PRODUCT_ASSET_SOURCE__FILES__FILE_JSON_SVG = `mods/${APP_PREFIX}-files/file-json.svg`;
const PRODUCT_ASSET_SOURCE__FILES__FILE_TEXT_SVG = `mods/${APP_PREFIX}-files/file-text.svg`;
const PRODUCT_ASSET_SOURCE__FILES__FILES_SVG = `mods/${APP_PREFIX}-files/files.svg`;
const PRODUCT_ASSET_SOURCE__FILES__FOLDER_PLUS_SVG = `mods/${APP_PREFIX}-files/folder-plus.svg`;
const PRODUCT_ASSET_SOURCE__FILES__FOLDER_SVG = `mods/${APP_PREFIX}-files/folder.svg`;
const PRODUCT_ASSET_SOURCE__FILES__PENCIL_SVG = `mods/${APP_PREFIX}-files/pencil.svg`;
const PRODUCT_ASSET_SOURCE__FILES__PLUS_SVG = `mods/${APP_PREFIX}-files/plus.svg`;
const PRODUCT_ASSET_SOURCE__FILES__SQUARE_PEN_SVG = `mods/${APP_PREFIX}-files/square-pen.svg`;
const PRODUCT_ASSET_SOURCE__FILES__X_SVG = `mods/${APP_PREFIX}-files/x.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__FILES = `mods/${APP_PREFIX}-files/`;

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

// src/config/system-settings/files-policy.ts
const FILES__LIST_ENTRIES_TOTAL_COUNT = 5e3;
const FILES__DIRECTORY_BATCH_ARGUMENT_MAX_CHARACTERS = 12e3;
const FILES__DIRECTORY_BATCH_RESPONSE_TARGET_BYTES = 512e3;
const FILES__REFRESH_INTERVAL_MS = 1e4;
const FILES__MAX_LISTED_PATH_COUNT = 20001;
const FILES__MAX_NAME_QUERY_CHARACTER_COUNT = 2048;
const FILES__MAX_PREVIEW_CHARACTER_COUNT = 4e5;

// src/services/files/directory-listing.ts
const FOLDER_ERROR = "Cannot list this folder";
const ENTRY_LIMIT = 500 + 1;
const SHELL_LIST = `
size=0
for folder do
  if [ ! -d "$folder" ]; then
    printf 'error\\0'
    continue
  fi
  n=0
  for p in "$folder"/* "$folder"/.[!.]* "$folder"/..?*; do
    [ -e "$p" ] || [ -L "$p" ] || continue
    name=\${p##*/}
    [ "$name" = .git ] && continue
    if [ -d "$p" ]; then kind=d; elif [ -L "$p" ]; then kind=l; else kind=f; fi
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
      $results.Add($_.Exception.Message)
      $size += 6 * $_.Exception.Message.Length
    }
    if ($size -ge ${FILES__DIRECTORY_BATCH_RESPONSE_TARGET_BYTES}) { break }
  }
  ConvertTo-Json -InputObject $results.ToArray() -Depth 4 -Compress
}`;
function parseShellListings(stdout) {
	const results = [];
	let entries = [];
	const fields = stdout.split("\0");
	for (let i = 0; i < fields.length - 1; i++) {
		const kind = fields[i];
		if (kind === "end" || kind === "error") {
			results.push(kind === "end" ? entries : /* @__PURE__ */ new Error(FOLDER_ERROR));
			entries = [];
		} else if ((kind === "d" || kind === "l" || kind === "f") && i + 1 < fields.length - 1) entries.push({
			name: fields[++i],
			dir: kind === "d",
			link: kind === "l"
		});
		else throw new Error(FOLDER_ERROR);
	}
	return results;
}
async function windowsListings(paths, on) {
	const folders = paths.map((path) => `'${path.replace(/['‘’‚‛]/g, "$&$&")}'`).join(" ");
	const result = await exec("powershell", [
		"-NoProfile",
		"-Command",
		`${POWERSHELL_LIST} ${folders}`
	], { on });
	if (result.code !== 0) throw new Error(result.stderr || FOLDER_ERROR);
	const listings = JSON.parse(result.stdout);
	if (!Array.isArray(listings)) throw new Error(FOLDER_ERROR);
	return listings.map((listing) => {
		if (typeof listing === "string") return new Error(listing);
		if (!Array.isArray(listing) || !listing.every(isWindowsFileEntry)) throw new Error(FOLDER_ERROR);
		return listing;
	});
}
function isWindowsFileEntry(entry) {
	return typeof entry === "object" && entry !== null && "name" in entry && typeof entry.name === "string" && "dir" in entry && typeof entry.dir === "boolean" && "link" in entry && typeof entry.link === "boolean";
}
function directoryBatch(paths, offset) {
	let length = 0;
	let end = offset;
	for (; end < paths.length; end++) {
		length += paths[end].length + 3;
		if (end > offset && length > 12e3) break;
	}
	return paths.slice(offset, end);
}
async function* listDirectories(paths, on) {
	let windows = !on && window()?.platform === "windows";
	for (let offset = 0; offset < paths.length;) {
		const batch = directoryBatch(paths, offset);
		let listings;
		if (windows) listings = await windowsListings(batch, on);
		else try {
			const result = await exec("sh", [
				"-c",
				SHELL_LIST,
				"files",
				...batch
			], { on });
			if (result.code !== 0) throw new Error(result.stderr || FOLDER_ERROR);
			listings = parseShellListings(result.stdout);
		} catch (error) {
			if (!on || !String(error).includes("cannot start sh: program not found")) throw error;
			windows = true;
			continue;
		}
		if (!listings.length || listings.length > batch.length) throw new Error(FOLDER_ERROR);
		yield* listings;
		offset += listings.length;
	}
}

// src/services/files/open-in-apps.ts
function isOpenApp(value) {
	if (!value || typeof value !== "object") return false;
	return "label" in value && typeof value.label === "string" && "app" in value && typeof value.app === "string";
}
const platform = () => typeof window === "function" ? window()?.platform ?? null : null;
const openInFile = () => `${appHome()}/open-in-apps.json`;
const OPEN_WITH = "ObjC.import(\"AppKit\"); function run(argv) { const a = $.NSWorkspace.sharedWorkspace.URLsForApplicationsToOpenURL($.NSURL.fileURLWithPath(argv[0])), out = []; for (let i = 0; i < a.count; i++) out.push(ObjC.unwrap(a.objectAtIndex(i).path)); return out.join(\"\n\"); }";
async function systemApps(full) {
	if (platform() !== "macos") return [];
	return ((await exec("osascript", [
		"-l",
		"JavaScript",
		"-e",
		OPEN_WITH,
		full
	]).catch(() => null))?.stdout ?? "").split("\n").filter(Boolean).map((app) => ({
		label: app.replace(/^.*\//, "").replace(/\.app$/, ""),
		app
	}));
}
async function openInApps(full) {
	try {
		const list = JSON.parse(await readTextFile(openInFile()) ?? "");
		if (Array.isArray(list) && list.length) return list.filter(isOpenApp);
	} catch {}
	return systemApps(full);
}
async function customizeApps(apps) {
	if (apps.length && await readTextFile(openInFile()).then(() => false, () => true)) await writeTextFile(openInFile(), JSON.stringify(apps.map(({ label, app }) => ({
		label,
		app
	})), null, 2) + "\n", null);
	exec("open", ["-t", openInFile()]).catch(() => {});
}
const openWithApp = (app, path) => exec("open", [
	"-a",
	app,
	path
]).catch(() => {});

// src/config/definitions/herdr-commands.ts
const HERDR__COMMAND_ID = {
	layoutSelect: "layout.select",
	layoutShow: "layout.show",
	layoutHide: "layout.hide",
	layoutResize: "layout.resize",
	tabNew: "tab.new",
	tabRename: "tab.rename",
	spaceNew: "space.new",
	spaceSelect: "space.select",
	terminalPark: "terminal.park",
	terminalOpen: "terminal.open",
	terminalKeep: "terminal.keep",
	windowMinimize: "window.minimize",
	windowMaximize: "window.maximize",
	windowClose: "window.close",
	agentFocus: "agent.focus"
};

// src/config/definitions/mod-ids.ts
const MOD__CONFIRM_ID = `${APP_PREFIX}-confirm`;
const MOD__FILES_ID = `${APP_PREFIX}-files`;

// src/services/desktop/clip.ts
const SHELL = "sh";
const SHELL_SCRIPT_FLAG = "-c";
const COPY_LABEL = "copy";
const REVEAL_LABEL = "reveal";
const REVEAL_DIRECTORY_FLAG = "1";
const REVEAL_FILE_FLAG = "0";
const PARENT_DIRECTORY = /\/[^/]*$/;
const COPY_SCRIPT = "if command -v wl-copy >/dev/null 2>&1; then printf %s \"$1\" | wl-copy -n >/dev/null 2>&1; elif command -v xclip >/dev/null 2>&1; then printf %s \"$1\" | xclip -selection clipboard >/dev/null 2>&1; elif command -v pbcopy >/dev/null 2>&1; then printf %s \"$1\" | pbcopy >/dev/null 2>&1; elif command -v powershell.exe >/dev/null 2>&1; then printf %s \"$1\" | powershell.exe -NoProfile -Command \"$input | Set-Clipboard\" >/dev/null 2>&1; fi";
const REVEAL_SCRIPT = "if [ \"$(uname)\" = Darwin ]; then if [ \"$2\" = 1 ]; then open \"$1\"; else open -R \"$1\"; fi; elif command -v xdg-open >/dev/null 2>&1; then xdg-open \"$3\"; elif command -v explorer.exe >/dev/null 2>&1; then explorer.exe \"$3\"; fi >/dev/null 2>&1 &";
function copyText(value, cx) {
	const text = typeof value === "string" ? value : String(value ?? "");
	if (!text) return;
	try {
		if (typeof cx?.write_to_clipboard === "function") {
			cx.write_to_clipboard(text);
			return;
		}
	} catch {}
	try {
		const writer = Reflect.get(globalThis, "__clipboard_write_text");
		if (typeof writer === "function") {
			writer.call(globalThis, text);
			return;
		}
	} catch {}
	exec(SHELL, [
		SHELL_SCRIPT_FLAG,
		COPY_SCRIPT,
		COPY_LABEL,
		text
	]).catch(() => {});
}
function reveal(path, isDir = false) {
	const dir = isDir ? path : path.replace(PARENT_DIRECTORY, "") || path;
	exec(SHELL, [
		SHELL_SCRIPT_FLAG,
		REVEAL_SCRIPT,
		REVEAL_LABEL,
		path,
		isDir ? REVEAL_DIRECTORY_FLAG : REVEAL_FILE_FLAG,
		dir
	]).catch(() => {});
}

// src/services/files/workspace-path.ts
const sameWorkspace = (target, current) => JSON.stringify({
	cwd: target.cwd,
	on: target.on,
	space: target.space
}) === JSON.stringify(current);
const hasUnsafePart = (relative) => relative.split("/").some((part) => !part || part === "." || part === "..");

// src/services/files/delete-target.ts
function relativeTarget(target, current) {
	if (!target?.cwd || !target.space || !target.path || !sameWorkspace(target, current)) throw new Error("Workspace or host changed; deletion was cancelled.");
	const root = target.cwd.replace(/\/+$/, ""), prefix = root ? `${root}/` : "/";
	const relative = target.path.startsWith(prefix) ? target.path.slice(prefix.length) : "";
	if (!relative || hasUnsafePart(relative)) throw new Error("Invalid deletion target.");
	return {
		root,
		relative
	};
}
async function deleteTarget(target, current, exec) {
	const { root, relative } = relativeTarget(target, current);
	const result = await exec("sh", [
		"-c",
		`
dir=$1; rest=$2
if [ -L "$dir" ] || [ ! -d "$dir" ]; then echo 'Unsafe or missing workspace root' >&2; exit 1; fi
while case "$rest" in */*) true;; *) false;; esac; do
  part=\${rest%%/*}; rest=\${rest#*/}; dir="$dir/$part"
  if [ -L "$dir" ] || [ ! -d "$dir" ]; then echo 'Unsafe or missing parent directory' >&2; exit 1; fi
done
if [ ! -e "$dir/$rest" ] && [ ! -L "$dir/$rest" ]; then echo 'Target no longer exists' >&2; exit 1; fi
rm -r -- "$dir/$rest"
`,
		"delete",
		root || "/",
		relative
	], { on: target?.on });
	if (result.code !== 0) throw new Error((result.stderr || result.stdout || "Delete failed").trim());
}

// src/services/files/file-mutation.ts
const MODES = [
	"touch",
	"mkdir",
	"mv",
	"duplicate"
];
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
const isSingleName = (name) => Boolean(name) && Boolean(name.trim()) && name !== "." && name !== ".." && !/[/\\\0]/.test(name);
function validateRequest(target, current, name) {
	if (!target?.cwd || !target.space || !sameWorkspace(target, current)) throw new Error("Workspace or host changed; action was cancelled.");
	if (!isSingleName(name)) throw new Error("Enter a single valid file name.");
	if (!MODES.includes(target.mode)) throw new Error("Invalid action.");
}
function relativeFolder(parent, root, prefix, cwd) {
	if (parent === root || cwd === "/" && parent === "/") return "";
	return parent.startsWith(prefix) ? parent.slice(prefix.length) : null;
}
function assertSource(target, prefix, name) {
	const { full } = target;
	if (!full.startsWith(prefix) || !full.slice(prefix.length) || full.endsWith("/")) throw new Error("Invalid source.");
	if (target.mode === "duplicate" && full.slice(full.lastIndexOf("/") + 1) !== name) throw new Error("Invalid source name.");
}
function resolvePaths(target, name) {
	const root = target.cwd.replace(/\/+$/, ""), prefix = root ? `${root}/` : "/";
	const hasSource = target.mode === "mv" || target.mode === "duplicate";
	const relative = relativeFolder(hasSource ? target.full.replace(/\/[^/]*$/, "") : target.full, root, prefix, target.cwd);
	if (relative === null || relative && hasUnsafePart(relative)) throw new Error("Invalid target folder.");
	if (hasSource) assertSource(target, prefix, name);
	return {
		root,
		relative
	};
}
async function mutateFile(target, current, name, exec) {
	validateRequest(target, current, name);
	const { root, relative } = resolvePaths(target, name);
	const dot = name.lastIndexOf("."), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : "";
	const result = await exec("sh", [
		"-c",
		FILE_ACTION_SCRIPT,
		"file-action",
		root || "/",
		relative,
		target.mode,
		name,
		target.full,
		stem,
		ext
	], { on: target.on });
	if (result.code !== 0) throw new Error((result.stderr || result.stdout || "File operation failed").trim());
}

// src/services/files/save-queue.ts
function queueSave(doc, text, write) {
	const task = (doc.queue ?? Promise.resolve()).then(async () => {
		if (doc.failure) throw doc.failure;
		if (text === doc.disk) return;
		try {
			await write(doc.full, text, doc.disk);
			doc.disk = text;
		} catch (e) {
			doc.failure = e;
			throw e;
		}
	});
	doc.queue = task.catch(() => void 0);
	return task;
}

// src/services/files/editor-path.ts
async function canEditPath(root, full, exec) {
	if (typeof root !== "string" || typeof full !== "string" || !root.startsWith("/") || !full.startsWith("/")) return false;
	const base = root.replace(/\/+$/, "") || "/", prefix = base === "/" ? "/" : `${base}/`;
	if (!full.startsWith(prefix)) return false;
	const relative = full.slice(prefix.length);
	if (!relative || relative.split("/").some((part) => !part || part === "." || part === "..")) return false;
	const script = `
dir=$1; rest=$2
if [ -L "$dir" ] || [ ! -d "$dir" ]; then exit 1; fi
while case "$rest" in */*) true;; *) false;; esac; do
  part=\${rest%%/*}; rest=\${rest#*/}; dir="$dir/$part"
  if [ -L "$dir" ] || [ ! -d "$dir" ]; then exit 1; fi
done
file="$dir/$rest"
[ ! -L "$file" ] && [ -f "$file" ]
`;
	try {
		return (await exec("sh", [
			"-c",
			script,
			"editor-path",
			base,
			relative
		])).code === 0;
	} catch {
		return false;
	}
}
async function writeEditorFile(doc, text, expected, exec, write) {
	if (!await canEditPath(doc.root, doc.full, exec)) throw new Error("File path is outside the workspace, changed, or contains a symbolic link.");
	return write(doc.full, text, expected);
}

// src/composables/file-explorer/tree-nav.ts
const PAGE_DIVISOR = 10;
const move = (index) => ({
	type: "move",
	index
});
const MOVES = {
	arrowdown: (current, total) => Math.min(total - 1, current + 1),
	arrowup: (current) => Math.max(0, current - 1),
	home: () => 0,
	end: (_current, total) => total - 1,
	pagedown: (current, total, page) => Math.min(total - 1, current + page),
	pageup: (current, _total, page) => Math.max(0, current - page)
};
const FIRST_ROW_KEYS = [
	"arrowdown",
	"end",
	"pagedown"
];
const LAST_ROW_KEYS = [
	"arrowup",
	"home",
	"pageup"
];
function fromNoSelection(key, total) {
	if (FIRST_ROW_KEYS.includes(key)) return move(0);
	if (LAST_ROW_KEYS.includes(key)) return move(total - 1);
	return { type: "unhandled" };
}
function arrowRight(rows, current, row) {
	if (!row.dir) return move(current);
	if (!row.open) return {
		type: "expand",
		index: current,
		path: row.path
	};
	const child = rows[current + 1];
	const deeper = child !== void 0 && child.depth !== void 0 && row.depth !== void 0 && child.depth > row.depth;
	return move(deeper ? current + 1 : current);
}
function arrowLeft(rows, current, row) {
	if (row.dir && row.open) return {
		type: "collapse",
		index: current,
		path: row.path
	};
	return move(parentIndex(rows, current) ?? current);
}
function resolveTreeKey(key, current, rows) {
	const total = rows.length;
	if (!total) return { type: "none" };
	if (current === null || current === void 0) return fromNoSelection(key, total);
	const row = rows[current];
	if (!row) return { type: "none" };
	if (Object.hasOwn(MOVES, key)) return move(MOVES[key](current, total, Math.max(1, Math.floor(total / PAGE_DIVISOR))));
	if (key === "arrowright") return arrowRight(rows, current, row);
	if (key === "arrowleft") return arrowLeft(rows, current, row);
	return { type: "unhandled" };
}
function parentIndex(rows, index) {
	const row = rows[index];
	if (!row) return null;
	const depth = row.depth;
	for (let i = index - 1; i >= 0; i--) {
		const candidate = rows[i].depth;
		if (candidate !== void 0 && depth !== void 0 && candidate < depth) return i;
	}
	return null;
}

// src/services/files/text-search.ts
function splitGlobs(text) {
	const globs = [];
	let pattern = "", braces = 0;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (ch === "\\") {
			pattern += text.slice(i, i + 2);
			i++;
		} else if (ch === "[") {
			const start = i;
			const first = i + ("!^".includes(text[i + 1]) ? 2 : 1);
			const end = text.indexOf("]", first + 1);
			i = end < 0 ? text.length - 1 : end;
			pattern += text.slice(start, i + 1);
		} else if (ch === "," && !braces) {
			if (pattern.trim()) globs.push(pattern.trim());
			pattern = "";
		} else {
			if (ch === "{") braces++;
			if (ch === "}") braces = Math.max(0, braces - 1);
			pattern += ch;
		}
	}
	if (pattern.trim()) globs.push(pattern.trim());
	return globs;
}
function searchResults(stdout) {
	const groups = /* @__PURE__ */ new Map();
	let totalMatches = 0;
	for (let start = 0; start < stdout.length;) {
		const separator = stdout.indexOf("\0", start);
		if (separator < 0) break;
		const file = stdout.slice(start, separator).replace(/^\.[\\/]/, "");
		const newline = stdout.indexOf("\n", separator + 1);
		const end = newline < 0 ? stdout.length : newline;
		const match = /^(\d+):(\d+):(.*)$/s.exec(stdout.slice(separator + 1, end));
		start = end + 1;
		if (!file || !match) continue;
		totalMatches += 1;
		if (totalMatches > 200) continue;
		let group = groups.get(file);
		if (!group) {
			group = {
				path: file,
				matches: []
			};
			groups.set(file, group);
		}
		group.matches.push({
			line: Number(match[1]),
			column: Number(match[2]),
			text: match[3].trim()
		});
	}
	const files = [...groups.values()];
	return {
		totalMatches,
		fileCount: files.length,
		files,
		truncated: totalMatches > 200
	};
}

// src/services/source-control/git-options.ts
const NO_OPTIONAL_LOCKS = "--no-optional-locks";
const GIT_READ_CONFIG = [
	"-c",
	"core.fsmonitor=false",
	"-c",
	"diff.autoRefreshIndex=false"
];
const GIT_READ_OPTIONS = [NO_OPTIONAL_LOCKS, ...GIT_READ_CONFIG];
const GIT_OPTIONS = [
	NO_OPTIONAL_LOCKS,
	"--literal-pathspecs",
	...GIT_READ_CONFIG
];

// src/services/source-control/git-status.ts
const RANK = {
	D: 5,
	M: 4,
	A: 3,
	U: 3,
	R: 2,
	C: 1
};
function trackedStatusCode(xy) {
	let best = "M", rank = 0;
	for (const char of xy) {
		if (char === " " || char === ".") continue;
		const letter = "DMARC".includes(char) ? char : "M";
		if (RANK[letter] > rank) {
			best = letter;
			rank = RANK[letter];
		}
	}
	return best;
}
function folderStatuses(statusCodes) {
	const folders = {};
	for (const [path, letter] of Object.entries(statusCodes)) {
		if (letter === "!" || letter === "D") continue;
		let folder = "";
		for (const name of path.split("/").slice(0, -1)) {
			folder = folder ? `${folder}/${name}` : name;
			const current = folders[folder];
			if (!current || RANK[letter] > (RANK[current] ?? 1)) folders[folder] = letter;
		}
	}
	return folders;
}
function parseStatus(stdout, base, root, limit) {
	const statusCodes = {}, ignored = /* @__PURE__ */ new Set();
	const fields = stdout.split("\0").filter(Boolean);
	for (let i = 0; i < fields.length && i < limit; i++) {
		const entry = fields[i], xy = entry.slice(0, 2);
		const absolute = `${base}/${entry.slice(3).replace(/\/$/, "")}`;
		if (!absolute.startsWith(root + "/")) continue;
		const path = absolute.slice(root.length + 1);
		if (xy === "!!") {
			statusCodes[path] = "!";
			ignored.add(path);
			continue;
		}
		if (xy === "??") {
			statusCodes[path] = "U";
			continue;
		}
		statusCodes[path] = trackedStatusCode(xy);
		if (xy[0] === "R" || xy[0] === "C") i++;
	}
	return {
		statusCodes,
		folderStatusCodes: folderStatuses(statusCodes),
		ignored
	};
}

// src/services/files/workspace-files.ts
const normalizeSlashes = (path) => path.replace(/\\/g, "/").replace(/\/+$/, "");
async function readGitDecorations(cwd, on, root, limit) {
	const top = await exec("git", [
		...GIT_READ_OPTIONS,
		"rev-parse",
		"--show-toplevel"
	], {
		cwd,
		on
	}).catch(() => null);
	const base = top?.stdout.trim() ? normalizeSlashes(top.stdout.trim()) : "";
	let stdout = "";
	if (top?.code === 0) {
		const status = await exec("git", [
			...GIT_READ_OPTIONS,
			"status",
			"--porcelain=v1",
			"-z",
			"--untracked-files=all",
			"--ignored=matching"
		], {
			cwd,
			on
		}).catch(() => null);
		if (status?.code === 0) stdout = status.stdout;
	}
	return {
		decorations: parseStatus(stdout, base, normalizeSlashes(root), limit),
		git: top?.code === 0
	};
}
async function listWorkspacePaths(root, on, git) {
	let paths = [];
	if (git) {
		const tracked = await exec("git", [
			...GIT_READ_OPTIONS,
			"ls-files",
			"-z",
			"-c",
			"-o"
		], {
			cwd: root,
			on
		}).catch(() => null);
		if (tracked?.code === 0) paths = tracked.stdout.split("\0");
	}
	if (!paths.length) {
		const listed = await exec("rg", [
			"--files",
			"--hidden",
			"--no-ignore",
			"--null"
		], {
			cwd: root,
			on
		}).catch(() => null);
		if (listed?.stdout) paths = listed.stdout.split("\0").map((p) => p.replace(/^\.\//, ""));
	}
	return paths;
}
async function searchWorkspaceText(args, cwd, on) {
	const result = await exec("rg", [
		"--vimgrep",
		"--null",
		...args
	], {
		cwd,
		on
	});
	if (result.code === 1) return "";
	if (result.code !== 0) throw new Error(result.stderr.trim() || "Could not search the workspace.");
	return result.stdout || "";
}
const copyFileToClipboard = (path) => exec("osascript", [
	"-e",
	"on run argv\nset the clipboard to (POSIX file (item 1 of argv))\nend run",
	path
]).catch(() => {});

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/config/definitions/layout-ids.ts
const LAYOUT__RIGHT_SIDEBAR_ID = "right-sidebar";

// src/declarative-ui/definitions/right-sidebar/right-sidebar-motion.ts
const RIGHT_SIDEBAR_OPEN_KEY = "right-sidebar.openPx";
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const CONTENT_OVERLAY_FADE_START = .15;
const CONTENT_OVERLAY_FADE_SPAN = .85;
const STABILIZED_TOLERANCE_PX = .5;
const MAX_ALPHA = 255;
const ALPHA_HEX_DIGITS = 2;
function find(node, id) {
	if (node?.id === id) return node;
	for (const child of node?.children ?? []) {
		const result = find(child, id);
		if (result) return result;
	}
	return null;
}
function contentOverlayAlpha(k) {
	const cover = Math.max(0, Math.min(1, 1 - (k - CONTENT_OVERLAY_FADE_START) / CONTENT_OVERLAY_FADE_SPAN));
	return Math.round(cover * MAX_ALPHA).toString(16).padStart(ALPHA_HEX_DIGITS, "0");
}
function contentOverlayColor(surface, alpha) {
	return HEX_COLOR.test(surface) ? `${surface}${alpha}` : surface;
}
function rightSidebarFrame(inner) {
	if (props()?.overlay) return inner;
	const open = shared(RIGHT_SIDEBAR_OPEN_KEY);
	const px = find(layout(), LAYOUT__RIGHT_SIDEBAR_ID)?.size?.px;
	if (!(open > 0) || !(px > 0) || px >= open - STABILIZED_TOLERANCE_PX) return inner;
	const k = px / open;
	return div().size_full().overflow_hidden().relative().child(div().w(open).h_full().relative().left(px - open + (1 - k) * 28).child(inner)).child(div().absolute().top(0).left(0).right(0).bottom(0).bg(contentOverlayColor(themeColor(theme().surface), contentOverlayAlpha(k))));
}

// src/config/ui-settings/file-explorer-layout.ts
const FILE_EXPLORER__MENU_TEXT_SIZE_PX = 12.8;
const FILE_EXPLORER__PROMPT_TEXT_SIZE_PX = 12.8;
const FILE_EXPLORER__PROMPT_INPUT_TEXT_SIZE_PX = 12.8;
const FILE_EXPLORER__PROMPT_BUTTON_HOVER_OPACITY = .88;

// src/config/ui-settings/primitives/ui-settings.ts
const SPINNER__PERIOD_MS = 1e3;

// src/config/definitions/ui-ids/files-ids.ts
const FILES__TREE_ROW_ID_PREFIX = "files--tree-row-";
const FILES__CONTEXT_MENU_ITEM_ID_PREFIX = "files--context-menu-item-";
const FILES__OPEN_IN_APP_ITEM_ID_PREFIX = "files--open-in-app-item-";
const FILES__MORE_FILTER_TOGGLE_ID_PREFIX = "files--more-filter-toggle-";
const FILES__MORE_ACTION_ID_PREFIX = "files--more-action-";
const FILES__SEARCH_CLEAR_BUTTON_ID_PREFIX = "files--search-clear-button-";
const FILES__SEARCH_FILE_RESULT_ID_PREFIX = "files--search-file-result-";
const FILES__SEARCH_MATCH_RESULT_ID_PREFIX = "files--search-match-result-";
const FILES__EXPLORER_ID = "files--explorer";
const FILES__PROMPT_ID = "files--name-prompt";
const FILES__PROMPT_CANCEL_BUTTON_ID = "files--prompt-cancel-button";
const FILES__PROMPT_SAVE_BUTTON_ID = "files--prompt-save-button";
const FILES__MENU_ID = "files--context-menu";
const FILES__OPEN_IN_MENU_ID = "files--open-in-menu";
const FILES__TOOLBAR_ID = "files--toolbar";
const FILES__COLLAPSE_ALL_BUTTON_ID = "files--collapse-all-button";
const FILES__REFRESH_BUTTON_ID = "files--refresh-button";
const FILES__MORE_BUTTON_ID = "files--more-button";
const FILES__MORE_MENU_ID = "files--more-menu";
const FILES__QUERY_PANEL_ID = "files--query-panel";
const FILES__NAME_SEARCH_BUTTON_ID = "files--name-search-button";
const FILES__CONTENT_SEARCH_BUTTON_ID = "files--content-search-button";
const FILES__SEARCH_INCLUDE_FIELD_ID = "files--search-include-field";
const FILES__SEARCH_EXCLUDE_FIELD_ID = "files--search-exclude-field";
const FILES__FILTERS_PANEL_ID = "files--filters-panel";
const FILES__FILTERS_TOGGLE_BUTTON_ID = "files--filters-toggle-button";
const FILES__SEARCH_SUMMARY_ID = "files--search-summary";
const FILES__BACK_BUTTON_ID = "files--back-button";
const FILES__TREE_PANEL_ID = "files--tree-panel";
const FILES__TREE_LIST_ID = "files--tree-list";

// src/declarative-ui/definitions/file-explorer/native-file-explorer.ts
function fileTheme() {
	return Object.fromEntries(Object.entries(theme()).map(([name, token]) => [name, themeColor(token)]));
}
function isFileRequestTarget(value) {
	if (!isRecord(value) || !isRecord(value.location)) return false;
	const targetLocation = value.location;
	return typeof targetLocation.cwd === "string" && typeof targetLocation.space === "string" && (targetLocation.on === void 0 || targetLocation.on === null || typeof targetLocation.on === "string") && typeof value.path === "string" && typeof value.dir === "boolean";
}
function isDeleteTarget(value) {
	return isRecord(value) && typeof value.cwd === "string" && "space" in value && typeof value.path === "string" && (value.on === void 0 || value.on === null || typeof value.on === "string");
}
function filePopupProps(value) {
	if (!isRecord(value)) return {};
	return {
		target: isFileRequestTarget(value.target) ? value.target : void 0,
		menu: typeof value.menu === "string" ? value.menu : void 0,
		root: typeof value.root === "string" ? value.root : void 0
	};
}
function isFileFilterMap(value) {
	return isRecord(value) && Object.values(value).every((filter) => isRecord(filter) && (filter.dotfiles === void 0 || typeof filter.dotfiles === "boolean") && (filter.ignored === void 0 || typeof filter.ignored === "boolean"));
}
const plat = () => typeof window === "function" ? window()?.platform ?? null : null;
const byPlatform = (table, defaultValue) => {
	const platform = String(plat());
	return Object.hasOwn(table, platform) ? table[platform] : defaultValue;
};
const fileShellExec = (command, args, options) => {
	const on = options?.on;
	return exec(command, [...args], { on: typeof on === "string" || on === null ? on : void 0 });
};
const isRecord = (value) => Boolean(value) && typeof value === "object";
function globalViewport() {
	const host = globalThis.window;
	if (!isRecord(host) || typeof host.viewport_size !== "function") return null;
	const size = host.viewport_size.call(host);
	return isRecord(size) && typeof size.width === "number" && typeof size.height === "number" ? {
		width: size.width,
		height: size.height
	} : null;
}
function closeOpenInPopup(menu) {
	const overlay = props()?.overlay;
	if (typeof overlay === "string") closeOverlay(overlay);
	if (menu) closeOverlay(menu);
	setShared(`${MOD__FILES_ID}.openIn`, null);
}
function compareNames(a, b) {
	if (a < b) return -1;
	return a > b ? 1 : 0;
}
function compareEntries(a, b) {
	return Number(b.dir) - Number(a.dir) || compareNames(a.name.toLowerCase(), b.name.toLowerCase()) || compareNames(a.name, b.name);
}
function location() {
	const space = (spaces() ?? []).find((s) => s.active);
	return {
		cwd: space?.folder ?? null,
		on: space?.machine ?? null,
		space: space?.id
	};
}
let mainFilesView = null;
const workspaceKey = () => JSON.stringify(location());
const sameFileLocation = (target) => JSON.stringify(target) === workspaceKey();
const LANG = {
	ts: "js",
	tsx: "js",
	mts: "js",
	cts: "js",
	jsx: "js",
	mjs: "js",
	toml: "yaml",
	jsonc: "json",
	svelte: "html",
	vue: "html"
};
function fade(color, factor) {
	const alpha = color.length === 9 ? parseInt(color.slice(7), 16) : 255;
	return themeColor(color.slice(0, 7) + Math.round(alpha * factor).toString(16).padStart(2, "0"));
}
const FILE_ICONS = Object.assign(Object.create(null), {
	"file-code": "astro c cc clj cjs cpp cs cts cxx dart erl ex exs fs fsx go h hpp hrl hs htm html java js jsx kt kts lua mjs mts nim php pl pm py r rb rs scala sol svelte swift ts tsx vb vue xhtml xml zig",
	"file-archive": "7z br bz2 dmg gz iso rar tar tbz2 tgz txz xz zip",
	"file-image": "ai avif bmp eps gif heic ico jpeg jpg png psd svg tif tiff webp",
	"file-text": "adoc doc docx log md mdx pdf qmd rmarkdown rmd rst rtf tex txt",
	"file-sliders": "cfg conf hcl ini properties tf tfvars toml yaml yml",
	"file-type": "css eot less otf sass scss ttf woff woff2",
	"file-video": "avi m4v mkv mov mp4 mpeg mpg webm",
	"file-music": "aac flac m4a mp3 ogg opus wav",
	"file-key": "asc cer crt gpg key pem pub",
	database: "db duckdb prisma sql sqlite sqlite3",
	"file-spreadsheet": "csv ods tsv xls xlsx",
	"file-chart-column": "ipynb mmd ppt pptx",
	"file-json": "json json5 jsonc",
	"file-braces": "gql graphql proto",
	"file-diff": "diff patch",
	"file-terminal": "bash bat cmd fish nu ps1 sh zsh",
	"file-cog": "gradle",
	"file-axis-3d": "blend fbx glb gltf obj stl",
	"file-lock": "lock p12 pfx"
});
const FILE_ICON_EXT = Object.create(null);
const FILE_ICON_NAME = Object.create(null);
for (const [icon, list] of Object.entries(FILE_ICONS)) for (const ext of list.split(" ")) FILE_ICON_EXT[ext] = icon;
for (const [icon, list] of Object.entries({
	"file-sliders": ".babelrc .dockerignore .editorconfig .eslintrc .eslintrc.cjs .eslintrc.js .eslintrc.yaml .eslintrc.yml .gitattributes .gitignore .npmrc .prettierrc .prettierrc.yaml .prettierrc.yml components.json postcss.config.cjs postcss.config.js postcss.config.mjs postcss.config.ts tailwind.config.cjs tailwind.config.js tailwind.config.mjs tailwind.config.ts tsconfig.json vite.config.js vite.config.mjs vite.config.ts vitest.config.js vitest.config.mjs vitest.config.ts",
	"file-json": ".eslintrc.json .prettierrc.json",
	"file-text": "agents.md authors changelog changelog.md contributing contributing.md readme readme.md todo",
	"file-box": "bun.lock bun.lockb cargo.lock cargo.toml composer.json composer.lock gemfile go.mod go.sum package-lock.json package.json pipfile pnpm-lock.yaml pnpm-workspace.yaml poetry.lock pom.xml pyproject.toml requirements-dev.txt requirements.txt yarn.lock",
	"file-key": "codeowners copying license notice",
	"file-lock": "security security.md",
	"file-cog": "cmakelists.txt dockerfile meson.build settings.gradle settings.gradle.kts",
	"file-terminal": "makefile"
})) for (const name of list.split(" ")) if (name) FILE_ICON_NAME[name] = icon;
function fileIcon(name) {
	const lower = name.toLowerCase(), dot = lower.lastIndexOf(".");
	if (FILE_ICON_NAME[lower]) return FILE_ICON_NAME[lower];
	if (lower === ".env" || lower.startsWith(".env.")) return "file-lock";
	if (lower === "dockerfile" || lower.startsWith("dockerfile.")) return "file-cog";
	if (lower === "makefile" || lower.startsWith("makefile.")) return "file-terminal";
	for (const compound of [
		"tar.bz2",
		"tar.gz",
		"tar.xz"
	]) if (lower.endsWith(`.${compound}`)) return "file-archive";
	return (dot > 0 ? FILE_ICON_EXT[lower.slice(dot + 1)] : void 0) ?? "file";
}
function gitStatusColor(statusCode, t) {
	switch (statusCode) {
		case "A": return themeColor("#81b88b");
		case "D": return themeColor("#c74e39");
		case "M": return themeColor("#e2c08d");
		case "R":
		case "U":
		case "C": return themeColor("#73c991");
		case "!": return themeColor("#808080");
		default: return t.dim;
	}
}
function filters(root) {
	const all = shared(`${MOD__FILES_ID}.filters`);
	const filter = isFileFilterMap(all) ? all[String(root)] : void 0;
	return {
		dotfiles: filter?.dotfiles ?? true,
		ignored: filter?.ignored ?? true
	};
}
function setFilter(root, name, value) {
	const valueFromHost = shared(`${MOD__FILES_ID}.filters`);
	const all = isFileFilterMap(valueFromHost) ? valueFromHost : {};
	const key = String(root);
	setShared(`${MOD__FILES_ID}.filters`, {
		...all,
		[key]: {
			...all[key] ?? {},
			[name]: value
		}
	});
}
const NEW_ITEM = {
	"new-file": ["touch", "New File"],
	"new-folder": ["mkdir", "New Folder"]
};
function confirmDelete(loc, full) {
	const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
	return openOverlay({
		mod: MOD__CONFIRM_ID,
		kind: "dialog",
		width: 420,
		height: 180,
		props: {
			title: "Delete?",
			detail: `${full}\nHost: ${loc.on ?? "local"}`,
			confirmShared: {
				key: `${MOD__FILES_ID}.target.${token}`,
				value: {
					...loc,
					path: full
				}
			},
			command: { name: `${MOD__FILES_ID}.remove-${token}` }
		}
	});
}
const isCopyPathKey = (e, mods) => mods.platform && mods.alt && e.key === "c";
const isDeleteKey = (e, mods) => mods.platform && e.key === "backspace" && !mods.control && !mods.alt && !mods.shift;
const centeredBox = () => div().flex_1().flex().items_center().justify_center();
const statusMessage = (t, text) => centeredBox().px(16).text_center().text_size(11).text_color(t.muted).child(text);
const spinner = (t) => svg(PRODUCT_ASSET__LOADER_CIRCLE_SVG).size(16).flex_none().text_color(t.muted).spin(SPINNER__PERIOD_MS);
function fileActionRow(t, { id, label, icon, height, onActivate }) {
	return h_flex().id(id).h(height).flex_none().px(8).gap(8).items_center().rounded(6).cursor_pointer().hover((s) => s.bg(t.hover)).on_click(onActivate).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${icon}.svg`)).size(14).flex_none().text_color(t.muted)).child(div().flex_1().text_color(t.foreground).child(label));
}
const searchResultMatchCount = (count, t) => div().flex_none().text_size(10).text_color(t.muted).rounded(999).px(6).bg(fade(t.raised, .8)).child(String(count));
function previewPath(path, root) {
	if (path.startsWith("/")) return path;
	return root ? `${root.replace(/\/+$/, "")}/${path}` : null;
}
var Files = class extends View {
	saved;
	drafts;
	doc;
	entries;
	entryCount = 0;
	folders;
	pending;
	statusCodes;
	folderStatusCodes;
	folderErrors;
	ignored;
	git;
	inputHandle;
	treeFocus;
	treeScroll;
	selected;
	visible;
	hits;
	searchError;
	searching;
	qFocused;
	view;
	propFile;
	collapsedSearch;
	names;
	nfMap;
	nfCollapsed;
	nfLoading;
	name;
	q;
	include;
	exclude;
	input;
	caseSensitive;
	wholeWord;
	useRegex;
	filtersOpen;
	searchTimer;
	searchGeneration;
	nfTimer;
	refreshTimer;
	context;
	root;
	on;
	error;
	limited;
	loading;
	watched;
	closed;
	folderWatch;
	watchGeneration;
	file;
	fileError;
	code;
	openApps;
	operationError;
	prompt;
	rowEdge;
	viewDraft;
	reloadDraft;
	init(_props, cx) {
		if (!props()?.tab) mainFilesView = this;
		this.saved = /* @__PURE__ */ new Map();
		this.drafts = /* @__PURE__ */ new Map();
		this.doc = null;
		this.entries = /* @__PURE__ */ new Map();
		this.entryCount = 0;
		this.folders = /* @__PURE__ */ new Set();
		this.pending = /* @__PURE__ */ new Set();
		this.statusCodes = {};
		this.ignored = /* @__PURE__ */ new Set();
		this.git = false;
		this.folderStatusCodes = {};
		this.folderErrors = {};
		this.inputHandle = cx.focus_handle();
		this.treeFocus = cx.focus_handle();
		this.treeScroll = VirtualListScrollHandle.new();
		this.selected = null;
		this.visible = [];
		this.hits = null;
		this.searchError = null;
		this.searching = false;
		this.qFocused = false;
		this.view = "files";
		this.propFile = props()?.file ?? null;
		this.collapsedSearch = /* @__PURE__ */ new Set();
		this.names = null;
		this.nfMap = null;
		this.nfCollapsed = /* @__PURE__ */ new Set();
		this.nfLoading = false;
		this.closed = false;
		this.folderWatch = null;
		this.watchGeneration = 0;
		this.refreshTimer = null;
		this.initSearchInputs();
		this.initPromptInput();
		this.refresh(cx);
		this.refreshTimer = cx.timer.every(FILES__REFRESH_INTERVAL_MS, (timerCx) => this.refresh(timerCx));
		this.listenForCommands(cx);
	}
	initSearchInputs() {
		this.name = InputState.new({ placeholder: "Find files" });
		this.name.on("change", (_e, eventCx) => {
			if (this.name.value().trim()) {
				this.nfMap = null;
				this.nfLoading = true;
			}
			eventCx.notify();
			this.scheduleName(eventCx);
		});
		this.q = InputState.new({ placeholder: "Search" });
		this.caseSensitive = false;
		this.wholeWord = false;
		this.useRegex = false;
		this.include = InputState.new({ placeholder: "e.g. *.ts, src/**" });
		this.exclude = InputState.new({ placeholder: "e.g. *.min.js, dist/**" });
		this.filtersOpen = false;
		for (const state of [this.include, this.exclude]) state.on("change", (_e, eventCx) => this.rerun(eventCx));
		this.searchTimer = null;
		this.searchGeneration = 0;
		this.q.on("change", (_e, eventCx) => this.rerun(eventCx));
		this.q.on("focus", (_e, eventCx) => {
			this.qFocused = true;
			eventCx.notify();
		});
		this.q.on("blur", (_e, eventCx) => {
			this.qFocused = false;
			eventCx.notify();
		});
	}
	initPromptInput() {
		this.input = InputState.new({ placeholder: "Name" });
		this.input.on("change", (_e, eventCx) => eventCx.notify());
		this.input.on("submit", (_e, eventCx) => {
			this.apply(this.input.value(), eventCx);
			eventCx.notify();
		});
	}
	listenForCommands(cx) {
		cx.spawn(async (taskCx) => {
			while (!this.closed) {
				const c = await nextCommand();
				if (this.closed) return;
				if (c) try {
					await this.command(c, taskCx);
				} catch {}
				taskCx.notify();
			}
		});
	}
	watch(root, cx) {
		if (this.on || this.watched === root) return;
		this.stopWatching();
		this.watched = root;
		const generation = ++this.watchGeneration;
		const context = this.context;
		cx.spawn(async (taskCx) => {
			try {
				while (this.watchGeneration === generation && this.context === context) {
					const watch = watchFolder(root);
					this.folderWatch = watch;
					await watch;
					if (this.watchGeneration === generation && this.current(context)) this.refresh(taskCx);
				}
			} catch {
				if (this.watchGeneration === generation) this.watched = null;
			} finally {
				if (this.watchGeneration === generation) this.folderWatch = null;
			}
		});
	}
	stopWatching() {
		this.watchGeneration++;
		this.watched = null;
		this.folderWatch?.cancel();
		this.folderWatch = null;
	}
	current(context) {
		return !this.closed && context !== null && this.context === context && workspaceKey() === context.key;
	}
	async loadFolders(paths, context) {
		const { on, cwd: root } = context;
		if (!root) return;
		const fullPaths = paths.map((path) => path ? `${root}/${path}` : root);
		let index = 0;
		for await (const entries of listDirectories(fullPaths, on)) {
			const path = paths[index++];
			if (!this.current(context)) return;
			if (path && !this.folders.has(path)) continue;
			if (entries instanceof Error) throw entries;
			this.updateFolderEntries(path, entries);
		}
	}
	updateFolderEntries(path, entries) {
		const used = this.entryCount - (this.entries.get(path)?.length ?? 0);
		const capacity = Math.min(500, FILES__LIST_ENTRIES_TOTAL_COUNT - used);
		const visible = entries.slice(0, Math.max(0, capacity)).sort(compareEntries);
		this.entries.set(path, visible);
		this.entryCount = used + visible.length;
		if (visible.length < entries.length) this.limited = true;
	}
	removeFolderEntries(path) {
		this.entryCount -= this.entries.get(path)?.length ?? 0;
		this.entries.delete(path);
	}
	switchWorkspace({ cwd, on, key: next }, cx) {
		this.searchGeneration++;
		this.searchTimer?.cancel();
		this.searchTimer = null;
		if (this.context) this.saved.set(this.context.key, {
			folders: this.folders,
			file: this.file
		});
		const saved = this.saved.get(next);
		this.context = {
			key: next,
			cwd,
			on
		};
		this.root = cwd;
		this.on = on;
		this.entries = /* @__PURE__ */ new Map();
		this.entryCount = 0;
		this.folders = new Set(saved?.folders);
		this.pending = /* @__PURE__ */ new Set();
		this.statusCodes = {};
		this.folderStatusCodes = {};
		this.folderErrors = {};
		this.ignored = /* @__PURE__ */ new Set();
		this.git = false;
		this.names = null;
		this.nfMap = null;
		this.nfCollapsed = /* @__PURE__ */ new Set();
		this.nfLoading = false;
		this.caseSensitive = false;
		this.wholeWord = false;
		this.useRegex = false;
		this.include.set_value("");
		this.exclude.set_value("");
		this.filtersOpen = false;
		this.hits = null;
		this.searchError = null;
		this.searching = false;
		this.collapsedSearch = /* @__PURE__ */ new Set();
		this.selected = null;
		this.visible = [];
		this.show(null);
		this.stopWatching();
		this.error = null;
		this.limited = false;
		this.loading = false;
		if (saved?.file) this.show(saved.file, cx);
		if (this.propFile) {
			this.show(this.propFile, cx);
			this.propFile = null;
		}
	}
	refresh(cx) {
		if (this.closed) return;
		const { cwd, on } = location(), next = workspaceKey();
		if (next !== this.context?.key) this.switchWorkspace({
			cwd,
			on,
			key: next
		}, cx);
		if (!cwd || this.loading) return;
		const context = this.context;
		if (!context) return;
		this.loading = true;
		this.limited = false;
		this.names = null;
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				await this.loadFolders(["", ...this.folders], context);
				if (!this.current(context)) return;
				const { decorations, git } = await readGitDecorations(cwd, on, this.root ?? "", FILES__LIST_ENTRIES_TOTAL_COUNT);
				if (!this.current(context)) return;
				Object.assign(this, decorations);
				this.git = git;
				this.error = null;
				this.watch(cwd, taskCx);
			} catch (e) {
				if (this.current(context)) this.error = String(e);
			} finally {
				if (this.context === context) this.loading = false;
				if (this.view === "files" && this.name.value().trim()) this.scheduleName(taskCx);
				taskCx.notify();
			}
		});
	}
	toggle(path, cx) {
		if (this.folders.has(path)) {
			for (const folder of [...this.folders]) if (folder === path || folder.startsWith(path + "/")) {
				this.folders.delete(folder);
				this.removeFolderEntries(folder);
				delete this.folderErrors[folder];
			}
		} else {
			this.folders.add(path);
			if (!this.entries.has(path) && !this.pending.has(path)) {
				const context = this.context;
				if (!context) return;
				this.pending.add(path);
				cx.spawn(async (taskCx) => {
					try {
						await this.loadFolders([path], context);
						delete this.folderErrors[path];
					} catch (e) {
						if (this.current(context)) this.folderErrors[path] = String(e);
					} finally {
						if (this.context === context) this.pending.delete(path);
						taskCx.notify();
					}
				});
			}
		}
		cx.notify();
	}
	collapseAll(cx) {
		if (this.view !== "files" || this.name.value().trim() || !this.folders.size) return;
		for (const folder of this.folders) this.removeFolderEntries(folder);
		this.folders.clear();
		cx.notify();
	}
	isGitIgnored(path) {
		if (!this.git || !this.ignored.size) return false;
		for (let p = path;;) {
			if (this.ignored.has(p)) return true;
			const i = p.lastIndexOf("/");
			if (i < 0) return false;
			p = p.slice(0, i);
		}
	}
	scheduleName(cx) {
		this.nfTimer?.cancel();
		if (!this.name.value().trim()) {
			this.nfMap = null;
			this.nfCollapsed = /* @__PURE__ */ new Set();
			this.nfLoading = false;
			cx.notify();
			return;
		}
		this.nfTimer = cx.timer.after(200, (timerCx) => {
			timerCx.spawn((taskCx) => this.nameMatches(taskCx));
		});
	}
	async fileList() {
		const key = `${this.root ?? ""}\n${this.git}`;
		if (this.names?.key === key) return this.names.paths;
		const root = this.root;
		if (!root) return [];
		let paths = await listWorkspacePaths(root, this.on, this.git);
		paths = paths.filter((p) => p && p !== "." && p !== ".git" && !p.startsWith(".git/")).slice(0, FILES__MAX_LISTED_PATH_COUNT);
		this.names = {
			key,
			paths
		};
		return paths;
	}
	async nameMatches(cx) {
		const query = this.name.value().trim(), context = this.context;
		if (!query) {
			this.nfMap = null;
			this.nfCollapsed = /* @__PURE__ */ new Set();
			this.nfLoading = false;
			cx.notify();
			return;
		}
		const f = filters(this.root);
		this.nfLoading = true;
		cx.notify();
		if (query.length > 2048) {
			this.nfMap = /* @__PURE__ */ new Map();
			this.nfLoading = false;
			cx.notify();
			return;
		}
		const tokens = query.toLowerCase().split(/\s+/).filter(Boolean), paths = await this.fileList();
		if (!this.current(context) || this.name.value().trim() !== query) return;
		this.nfMap = this.nameProjection(paths, f, tokens);
		this.nfLoading = false;
		cx.notify();
	}
	matchesName(rel, f, tokens) {
		if (!f.dotfiles && rel.split("/").some((s) => s.length > 1 && s.startsWith("."))) return false;
		if (!f.ignored && this.isGitIgnored(rel)) return false;
		if (this.statusCodes[rel] === "D") return false;
		const hay = rel.toLowerCase();
		return tokens.every((token) => hay.includes(token));
	}
	nameProjection(paths, f, tokens) {
		const map = /* @__PURE__ */ new Map(), seen = /* @__PURE__ */ new Set(), add = (prefix, name, dir) => {
			const id = `${prefix}\0${name}`;
			if (seen.has(id)) return;
			seen.add(id);
			const list = map.get(prefix) ?? [];
			list.push({
				name,
				dir
			});
			map.set(prefix, list);
		};
		let count = 0;
		for (const rel of paths) {
			if (count >= 5e3) break;
			if (!this.matchesName(rel, f, tokens)) continue;
			count++;
			const parts = rel.split("/");
			let prefix = "";
			for (let i = 0; i < parts.length - 1; i++) {
				add(prefix, parts[i], true);
				prefix = prefix ? `${prefix}/${parts[i]}` : parts[i];
			}
			add(prefix, parts[parts.length - 1], false);
		}
		for (const list of map.values()) list.sort(compareEntries);
		return map;
	}
	nameToggle(path, cx) {
		if (this.nfCollapsed.has(path)) this.nfCollapsed.delete(path);
		else this.nfCollapsed.add(path);
		cx.notify();
	}
	repo() {
		return this.root ? this.root.replace(/[\\/]+$/, "").split(/[\\/]/).pop() ?? "" : "";
	}
	edited(doc, cx) {
		if (this.doc !== doc) return;
		doc.failure = null;
		const v = ++doc.ver;
		doc.status = "editing";
		cx.timer.after(800, (timerCx) => {
			if (this.doc === doc && doc.ver === v) this.save(doc, timerCx);
		});
		cx.notify();
	}
	save(doc, cx) {
		const code = this.code;
		if (!code) return;
		const text = code.value(), v = doc.ver;
		cx.spawn(async (taskCx) => {
			try {
				await queueSave(doc, text, (_path, nextText, expectedText) => writeEditorFile(doc, nextText, expectedText, fileShellExec, (writePath, writeValue, previous) => writeTextFile(writePath, writeValue, previous ?? null)));
				if (doc.ver === v) doc.status = "saved";
			} catch (e) {
				doc.status = "failed";
				doc.error = String(e);
			}
			taskCx.notify();
		});
	}
	flush() {
		const doc = this.doc;
		if (!doc || !this.code) return;
		const text = this.code.value();
		const draft = {
			text,
			disk: doc.disk,
			error: doc.error ?? "Save pending"
		};
		this.drafts.set(doc.full, draft);
		return queueSave(doc, text, (_path, nextText, expectedText) => writeEditorFile(doc, nextText, expectedText, fileShellExec, (writePath, writeValue, previous) => writeTextFile(writePath, writeValue, previous ?? null))).then(() => {
			if (this.drafts.get(doc.full) === draft) {
				this.drafts.delete(doc.full);
				if (this.viewDraft?.draft === draft) {
					this.reloadDraft = this.viewDraft;
					run(`${MOD__FILES_ID}.refresh`);
				}
			}
		}).catch((e) => {
			draft.error = String(e);
			this.operationError = "An unsaved draft is retained in memory. Reopen its file to copy it.";
			run(`${MOD__FILES_ID}.refresh`);
			throw e;
		});
	}
	async close() {
		this.closed = true;
		this.stopWatching();
		this.refreshTimer?.cancel();
		this.refreshTimer = null;
		this.searchTimer?.cancel();
		this.searchTimer = null;
		this.nfTimer?.cancel();
		this.nfTimer = null;
		await this.flush();
	}
	show(path, cx) {
		this.flush()?.catch(() => {});
		this.code?.release();
		this.code = null;
		this.doc = null;
		this.file = path;
		this.fileError = null;
		this.viewDraft = null;
		if (!path || !cx) return;
		const context = this.context, root = this.root, on = this.on;
		if (!context) return;
		cx.spawn(async (taskCx) => {
			try {
				await this.loadPreview(path, {
					context,
					root,
					on
				});
			} catch {
				if (this.previewCurrent(path, context)) this.fileError = "Cannot preview this file (binary, too large, or unreadable)";
			} finally {
				taskCx.notify();
			}
		});
	}
	async loadPreview(path, { context, root, on }) {
		const full = previewPath(path, root);
		if (!full) {
			this.fileError = "Select a workspace to open this file";
			return;
		}
		const read = await this.readPreview(path, full, {
			context,
			on
		});
		if (!read) return;
		const { text, draft } = read;
		if (text === null && !draft) {
			this.fileError = "This file is no longer available";
			return;
		}
		const content = draft ? draft.text : text;
		if (content === null) return;
		if (content.includes("\0")) {
			this.fileError = "Binary file · no text preview";
			return;
		}
		const make = this.previewEditor(path, content, draft);
		const pathSafe = this.canCheckPath(on, draft, content) ? await canEditPath(root, full, fileShellExec) : false;
		if (!this.previewCurrent(path, context)) return;
		this.installPreview({
			path,
			context,
			root,
			full,
			on,
			draft,
			text,
			content,
			pathSafe
		}, make);
	}
	async readPreview(path, full, { context, on }) {
		let draft = !on ? this.drafts.get(full) ?? null : null;
		let text = await readTextFile(full, { on }).catch((error) => {
			if (draft) return null;
			throw error;
		});
		if (!this.previewCurrent(path, context)) return null;
		if (draft && this.drafts.get(full) !== draft) {
			draft = this.drafts.get(full) ?? null;
			if (!draft) {
				text = await readTextFile(full, { on });
				if (!this.previewCurrent(path, context)) return null;
			}
		}
		return {
			text,
			draft
		};
	}
	previewCurrent(path, context) {
		return !this.closed && this.file === path && this.current(context);
	}
	canCheckPath(on, draft, content) {
		return !on && !draft && content.length <= 4e5;
	}
	previewEditor(path, content, draft) {
		const t = fileTheme(), ext = path.includes(".") ? path.split(".").pop() ?? "txt" : "txt";
		return (readonly) => EditorState.new({
			language: LANG[ext] ?? ext,
			readonly,
			value: !draft && content.length > 4e5 ? content.slice(0, FILES__MAX_PREVIEW_CHARACTER_COUNT) + "\n… (file truncated)" : content,
			font_family: String(settings().font_family ?? ""),
			font_size: 12,
			syntax: {
				keyword: t.ansi5,
				string: t.ansi2,
				comment: t.dim,
				function: t.ansi4,
				type: t.ansi3,
				number: t.ansi1,
				constant: t.ansi6
			}
		});
	}
	installPreview({ path, context, root, full, on, draft, text, content, pathSafe }, make) {
		let editable = pathSafe;
		this.code = make(!editable);
		if (editable && this.code.value() !== text) {
			this.code.release();
			this.code = make(true);
			editable = false;
		}
		if (draft) {
			this.viewDraft = {
				draft,
				path,
				context
			};
			this.fileError = `Unsaved draft (read-only): ${draft.error}. Copy its contents before closing.`;
		} else if (this.canCheckPath(on, draft, content) && !pathSafe) this.fileError = "Read-only: file path is outside the workspace, unsafe, or cannot be verified.";
		else if (pathSafe && !editable) this.fileError = "Read-only: this text cannot be saved without changing it.";
		if (editable && root && text !== null) {
			const doc = this.doc = {
				full,
				root,
				disk: text,
				status: "",
				ver: 0
			};
			this.code.on("change", (_e, eventCx) => this.edited(doc, eventCx));
		}
	}
	menu(path, entry) {
		if (!this.context || !this.current(this.context)) return;
		openOverlay({
			mod: MOD__FILES_ID,
			kind: "popup",
			width: 256,
			props: {
				tab: "file",
				target: {
					path,
					dir: entry.dir,
					location: location()
				}
			}
		});
	}
	act(name, cx) {
		const value = props()?.target;
		if (!isFileRequestTarget(value)) return;
		const target = value;
		const { path, dir } = target;
		const overlay = props()?.overlay;
		const close = () => {
			if (typeof overlay === "string") return closeOverlay(overlay);
			return null;
		};
		if (!sameFileLocation(target.location)) {
			if (mainFilesView) {
				mainFilesView.operationError = "Workspace or host changed; action was cancelled.";
				cx.notify();
			}
			return close();
		}
		const full = `${target.location.cwd.replace(/\/+$/, "")}/${path}`;
		if ((name === "new-file" || name === "new-folder") && Object.hasOwn(NEW_ITEM, name)) {
			const [mode, title] = NEW_ITEM[name], parent = dir ? full : full.replace(/\/[^/]*$/, "") || "/";
			return this.askName(mode, title, parent, {
				overlay,
				location: target.location
			}, cx);
		}
		if (name === "rename") return this.askName("mv", "Rename", full, {
			overlay,
			location: target.location,
			value: path.replace(/^.*\//, "")
		}, cx);
		return this.fileAction(name, {
			target,
			full,
			close
		}, cx);
	}
	askName(mode, title, full, { overlay, location: where, value }, cx) {
		this.prompt = {
			mode,
			title,
			full,
			overlay,
			value: value ?? "",
			...where
		};
		this.input.set_value(value || "");
		if (value) this.input.set_selected_range({
			start: 0,
			end: value.length
		});
		this.input.focus();
		cx.notify();
	}
	fileAction(name, { target, full, close }, cx) {
		const { path, dir } = target;
		switch (name) {
			case "copy-file":
				if (plat() === "macos") copyFileToClipboard(full);
				else copyText(full, cx);
				return close();
			case "copy-path":
				copyText(full, cx);
				return close();
			case "copy-rel":
				copyText(path, cx);
				return close();
			case "duplicate":
				close();
				return this.duplicateFile(target, full, cx);
			case "terminal":
				run(HERDR__COMMAND_ID.terminalOpen, { folder: dir ? full : this.root });
				return close();
			case "view-file":
				setShared(`${MOD__FILES_ID}.viewFile`, path);
				run(`${MOD__FILES_ID}.view`);
				if (mainFilesView) mainFilesView.show(path, cx);
				return close();
			case "reveal":
				reveal(full, Boolean(dir));
				return close();
			case "delete":
				close();
				return confirmDelete(target.location, full);
		}
	}
	duplicateFile(target, full, cx) {
		const { path } = target;
		const source = {
			...target.location,
			full,
			mode: "duplicate"
		};
		cx.spawn(async (taskCx) => {
			try {
				await mutateFile(source, location(), path.slice(path.lastIndexOf("/") + 1), fileShellExec);
				if (mainFilesView && workspaceKey() === JSON.stringify(target.location)) {
					mainFilesView.operationError = null;
					mainFilesView.refresh(taskCx);
				}
				run(`${MOD__FILES_ID}.refresh`);
			} catch (e) {
				if (mainFilesView && workspaceKey() === JSON.stringify(target.location)) mainFilesView.operationError = `Duplicate failed: ${e instanceof Error ? e.message : String(e)}`;
				run(`${MOD__FILES_ID}.refresh`);
				taskCx.notify();
			}
		});
	}
	apply(name, cx) {
		const p = this.prompt;
		if (!p || p.busy) return;
		p.busy = true;
		p.error = void 0;
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				await mutateFile(p, location(), name, fileShellExec);
				if (this.prompt === p) {
					this.prompt = null;
					if (p.overlay) closeOverlay(p.overlay);
				}
				if (mainFilesView) mainFilesView.refresh(taskCx);
				run(`${MOD__FILES_ID}.refresh`);
			} catch (e) {
				if (this.prompt === p) p.error = e instanceof Error ? e.message : String(e);
			} finally {
				p.busy = false;
				taskCx.notify();
			}
		});
	}
	async remove(token, cx) {
		const targetKey = `${MOD__FILES_ID}.target.${token}`;
		const value = shared(targetKey);
		const target = isDeleteTarget(value) ? value : void 0;
		if (!target) return;
		setShared(targetKey, null);
		try {
			await deleteTarget(target, location(), fileShellExec);
			this.operationError = null;
		} catch (e) {
			this.operationError = `Delete failed: ${e instanceof Error ? e.message : String(e)}`;
		}
		this.refresh(cx);
		cx.notify();
	}
	command(c, cx) {
		if (c.startsWith("remove-")) return this.remove(c.slice(7), cx);
		if (c === "search") {
			this.view = "search";
			this.q.focus();
			if (this.q.value().trim()) this.rerun(cx);
			cx.notify();
			return;
		}
		if (c === "refresh") {
			if (this.reloadDraft && this.reloadDraft === this.viewDraft && this.current(this.reloadDraft.context)) {
				const path = this.reloadDraft.path;
				this.reloadDraft = null;
				this.show(path, cx);
			}
			return this.refresh(cx);
		}
		if (c === "filters") return this.scheduleName(cx);
		if (c === "view") {
			const file = shared(`${MOD__FILES_ID}.viewFile`);
			setShared(`${MOD__FILES_ID}.viewFile`, null);
			if (typeof file === "string") this.show(file, cx);
		}
	}
	rerun(cx) {
		const v = this.q.value().trim();
		const generation = ++this.searchGeneration, context = this.context;
		this.searchTimer?.cancel();
		this.searchError = null;
		if (!v) {
			this.searchTimer = null;
			this.hits = null;
			this.searching = false;
			this.collapsedSearch = /* @__PURE__ */ new Set();
			cx.notify();
			return;
		}
		this.searching = true;
		cx.notify();
		this.searchTimer = cx.timer.after(200, (timerCx) => {
			this.searchTimer = null;
			timerCx.spawn(async (taskCx) => {
				const result = await this.search(v).then((hits) => ({
					hits,
					error: null
				}), (error) => ({
					hits: null,
					error: error instanceof Error ? error.message : String(error)
				}));
				if (generation !== this.searchGeneration || !this.current(context)) return;
				this.hits = result.hits;
				this.searchError = result.error;
				this.searching = false;
				taskCx.notify();
			});
		});
	}
	async search(query) {
		if (!query) return searchResults("");
		if (!this.root) throw new Error("Select a workspace to search its files.");
		const args = [];
		if (!this.caseSensitive) args.push("--ignore-case");
		if (this.wholeWord) args.push("--word-regexp");
		if (!this.useRegex) args.push("--fixed-strings");
		for (const pat of splitGlobs(this.include.value())) args.push("--glob", pat);
		for (const pat of splitGlobs(this.exclude.value())) args.push("--glob", `!${pat}`);
		args.push("--", query, ".");
		return searchResults(await searchWorkspaceText(args, this.root, this.on));
	}
	flat(prefix, depth, out, source) {
		if (out.length >= 5e3 || depth > 40) return out;
		const named = source === "name", f = filters(this.root);
		for (const entry of this.listed(prefix, named)) {
			if (out.length >= 5e3) break;
			const path = prefix ? `${prefix}/${entry.name}` : entry.name;
			if (!named && this.hiddenByFilter(entry, path, f)) continue;
			const open = named ? !this.nfCollapsed.has(path) : this.folders.has(path);
			out.push({
				path,
				name: entry.name,
				entry,
				dir: entry.dir,
				link: entry.link,
				depth,
				open
			});
			if (entry.dir && open) this.flat(path, depth + 1, out, source);
		}
		return out;
	}
	listed(prefix, named) {
		return (named ? this.nfMap?.get(prefix) : this.entries.get(prefix)) ?? [];
	}
	hiddenByFilter(entry, path, f) {
		if (!f.dotfiles && entry.name.length > 1 && entry.name !== ".." && entry.name.startsWith(".")) return true;
		return !f.ignored && this.isGitIgnored(path);
	}
	treeKey(e, cx) {
		if (!this.treeOwnsKeyboard()) return;
		const mods = e.modifiers ?? {};
		const index = this.visible.findIndex((r) => r.path === this.selected);
		const row = index === -1 ? null : this.visible[index];
		if (mods.platform || mods.control || mods.alt) return this.treeShortcut(e, mods, row, cx);
		const resolved = resolveTreeKey(e.key, index === -1 ? null : index, this.visible);
		if (this.navigateTree(resolved, row, cx)) return;
		if (row) this.rowKey(e.key, row, cx);
	}
	treeOwnsKeyboard() {
		return this.view === "files" && !this.file && !this.prompt && this.treeFocus.is_focused();
	}
	rowKey(key, row, cx) {
		if (key === "space") {
			if (row.dir) this.toggleFolder(row.path, cx);
			else this.show(row.path, cx);
			cx.stop_propagation();
			cx.notify();
			return;
		}
		if (key === "enter") {
			this.startRename(row, cx);
			cx.stop_propagation();
			return;
		}
		if (key === "delete") {
			this.requestDelete(row.path, row.dir, cx);
			cx.stop_propagation();
		}
	}
	toggleFolder(path, cx) {
		if (this.name.value().trim()) this.nameToggle(path, cx);
		else this.toggle(path, cx);
	}
	treeShortcut(e, mods, row, cx) {
		if (isCopyPathKey(e, mods)) {
			if (row) copyText(mods.shift ? row.path : `${(this.root ?? "").replace(/\/+$/, "")}/${row.path}`, cx);
			cx.stop_propagation();
			return;
		}
		if (isDeleteKey(e, mods)) {
			if (row) this.requestDelete(row.path, row.dir, cx);
			cx.stop_propagation();
			return;
		}
	}
	navigateTree(resolved, row, cx) {
		if (resolved.type === "move") {
			this.selected = this.visible[resolved.index]?.path ?? null;
			this.treeScroll.scroll_to_item(resolved.index);
			cx.stop_propagation();
			cx.notify();
			return true;
		}
		if ((resolved.type === "expand" || resolved.type === "collapse") && row) {
			if (resolved.type === "expand" ? !row.open : row.open) this.toggleFolder(resolved.path, cx);
			cx.stop_propagation();
			cx.notify();
			return true;
		}
		return false;
	}
	startRename(row, cx) {
		const loc = location();
		if (!this.root || !loc.cwd || !loc.space || JSON.stringify(loc) !== this.context?.key) {
			this.operationError = "Workspace or host changed; action was cancelled.";
			cx.notify();
			return;
		}
		const full = `${loc.cwd.replace(/\/+$/, "")}/${row.path}`;
		this.prompt = {
			mode: "mv",
			title: "Rename",
			full,
			value: row.name,
			cwd: loc.cwd,
			on: loc.on,
			space: loc.space
		};
		this.input.set_value(row.name);
		this.input.set_selected_range({
			start: 0,
			end: row.name.length
		});
		this.input.focus();
		cx.notify();
	}
	requestDelete(path, dir, cx) {
		const loc = location();
		if (!this.root || !loc.cwd || !loc.space || JSON.stringify(loc) !== this.context?.key) {
			this.operationError = "Workspace or host changed; action was cancelled.";
			cx.notify();
			return;
		}
		const full = `${loc.cwd.replace(/\/+$/, "")}/${path}`;
		confirmDelete({
			cwd: loc.cwd,
			on: loc.on,
			space: loc.space
		}, full);
	}
	treeList(t) {
		const list = this.flat("", 0, [], this.name.value().trim() ? "name" : void 0);
		const named = Boolean(this.name.value().trim());
		const find = (key) => list.find((r) => r.path === key);
		this.visible = list;
		return div().size_full().track_focus(this.treeFocus).tab_index(0).role("tree").on_key_down((e, cx) => this.treeKey(e, cx)).child(v_virtual_list(FILES__TREE_LIST_ID, list.length, 24, (i) => list[i]?.path ?? String(i), (range) => list.slice(range.start, range.end).map((r) => this.row(r, t))).track_scroll(this.treeScroll).on_item_click((key, cx) => {
			const r = find(key);
			if (!r) return;
			this.selected = r.path;
			this.treeFocus.focus();
			if (r.dir) named ? this.nameToggle(r.path, cx) : this.toggle(r.path, cx);
			else this.show(r.path, cx);
			cx.notify();
		}).on_item_secondary_click((key, _event, cx) => {
			const r = find(key);
			if (!r) return;
			cx.stop_propagation();
			this.menu(r.path, r.entry);
		}).size_full());
	}
	rowIcon({ path, name, dir, link, open }, failed, t) {
		const treeIcon = (file) => svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${file}.svg`)).size(12).flex_none();
		if (!dir) return (link ? treeIcon("link") : treeIcon(fileIcon(name))).text_color(t.muted);
		if (this.pending.has(path)) return treeIcon("loader-circle").text_color(t.muted).spin(SPINNER__PERIOD_MS);
		if (failed) return treeIcon("circle-alert").text_color(t.blocked);
		return treeIcon(open ? "folder-open" : "folder").text_color(t.muted);
	}
	row(r, t) {
		const { path, name, dir, depth, open } = r;
		const statusCode = this.statusCodes[path] ?? (dir ? this.folderStatusCodes[path] : void 0);
		const failed = dir ? this.folderErrors[path] : null;
		const icon = this.rowIcon(r, failed, t);
		return h_flex().id(`${FILES__TREE_ROW_ID_PREFIX}${path}`).w_full().h(24).flex_none().pl(8 + depth * 16).pr(8).gap(4).items_center().rounded(2).text_size(12).cursor_pointer().role("button").accessibility_label(name).when(this.file === path, (el) => el.bg(fade(t.accent, .7)).border_1().border_color(t.border).text_color(t.accent_foreground).hover((s) => s.bg(fade(t.accent, .8)))).when(this.file !== path, (el) => el.hover((s) => s.bg(t.accent))).when(this.selected === path && this.file !== path, (el) => el.bg(fade(t.accent, .55))).child(dir ? svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}chevron-${open ? "down" : "right"}.svg`)).size(12).flex_none().text_color(t.dim) : div().w(12).flex_none()).child(icon).child(div().flex_1().min_w(0).truncate().when(Boolean(statusCode), (el) => el.text_color(gitStatusColor(statusCode, t))).child(name)).children(this.rowStatusIndicators(statusCode, failed, t));
	}
	rowStatusIndicators(statusCode, failed, t) {
		const indicators = [];
		if (failed) indicators.push(div().w(0).flex_1().truncate().text_color(t.blocked).tooltip(failed).child(failed));
		if (statusCode === "!") indicators.push(div().mr(8).flex_none().child(svg(PRODUCT_ASSET__CIRCLE_SLASH_SVG).size(12).flex_none().text_color(gitStatusColor(statusCode, t))));
		if (statusCode && statusCode !== "!") indicators.push(div().mr(8).flex_none().text_size(10).font_semibold().text_color(gitStatusColor(statusCode, t)).child(statusCode));
		return indicators;
	}
	promptView(t) {
		const prompt = this.prompt;
		if (!prompt) return centeredBox();
		const close = (cx) => {
			if (!prompt.busy) {
				this.prompt = null;
				cx.notify();
			}
		};
		return v_flex().id(FILES__PROMPT_ID).w_full().min_h(0).p(14).gap(10).bg(t.popover).text_size(FILE_EXPLORER__PROMPT_TEXT_SIZE_PX).text_color(t.foreground).child(h_flex().items_center().child(div().flex_1().text_size(14).font_semibold().child(prompt.title)).child(div().text_size(11).text_color(t.dim).child("Esc")).on_key_down((e, cx) => {
			if (e.key === "escape") {
				close(cx);
				cx.stop_propagation();
			}
		}).track_focus(this.inputHandle)).child(div().text_size(11).text_color(t.dim).child(prompt.full)).when(Boolean(prompt.error), (el) => el.child(div().text_size(11).text_color(t.ansi1).child(prompt.error ?? ""))).child(this.promptInput(t)).child(this.promptActions(prompt, close, t));
	}
	promptInput(t) {
		return Input.new(this.input).h(34).px(10).rounded(8).border_1().border_color(t.input).bg(t.surface).text_size(FILE_EXPLORER__PROMPT_INPUT_TEXT_SIZE_PX).text_color(t.foreground).on_key_down((e, cx) => {
			if (e.key === "enter") {
				this.apply(this.input.value(), cx);
				cx.stop_propagation();
			}
		});
	}
	promptActions(prompt, close, t) {
		return h_flex().gap(8).justify_end().child(h_flex().id(FILES__PROMPT_CANCEL_BUTTON_ID).h(30).px(12).items_center().rounded(7).border_1().border_color(t.input).text_size(12).cursor_pointer().hover((s) => s.opacity(FILE_EXPLORER__PROMPT_BUTTON_HOVER_OPACITY)).on_click((_e, cx) => close(cx)).child("Cancel")).child(h_flex().id(FILES__PROMPT_SAVE_BUTTON_ID).h(30).px(12).items_center().rounded(7).bg(t.solid).text_color(t.solid_foreground).text_size(12).font_medium().cursor_pointer().hover((s) => s.opacity(FILE_EXPLORER__PROMPT_BUTTON_HOVER_OPACITY)).on_click((_e, cx) => {
			this.apply(this.input.value(), cx);
			cx.notify();
		}).child(prompt.busy ? "Saving…" : "Save"));
	}
	menuItem(t, item) {
		const { identity, label, icon, name, shortcut, destructive = false, chevron = false, onActivate, track } = item;
		return h_flex().id(`${FILES__CONTEXT_MENU_ITEM_ID_PREFIX}${identity}`).h(26).flex_none().px(8).gap(8).items_center().rounded(6).cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => onActivate ? onActivate() : this.act(name, cx)).on_mouse_move((e) => {
			if (track) {
				track(e);
				if (!shared(`${MOD__FILES_ID}.openIn`)) this.openIn();
			} else this.closeOpenIn();
		}).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${icon}.svg`)).size(14).flex_none().text_color(destructive ? "#ff6568" : t.muted)).child(div().flex_1().text_color(destructive ? "#ff6568" : t.foreground).child(label)).when(Boolean(shortcut), (el) => el.child(div().flex_none().text_size(12).text_color(t.muted).child(shortcut ?? ""))).when(chevron, (el) => el.child(svg(PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG).size(14).flex_none().text_color(t.muted)));
	}
	menuView(t) {
		const value = props()?.target;
		const dir = isRecord(value) && value.dir === true;
		const revealLabel = byPlatform({
			macos: "Reveal in Finder",
			windows: "Reveal in File Explorer"
		}, "Open Containing Folder");
		const item = (identity, label, icon, name, options) => this.menuItem(t, {
			identity,
			label,
			icon,
			name,
			...options
		});
		const sep = () => div().h(1).my(3).mx(4).bg(t.border);
		return v_flex().id(FILES__MENU_ID).w_full().min_h(0).p(4).bg(t.popover).text_size(FILE_EXPLORER__MENU_TEXT_SIZE_PX).text_color(t.foreground).child(item("new-file", "New File", "file-plus", "new-file")).child(item("new-folder", "New Folder", "folder-plus", "new-folder")).child(sep()).child(item("copy-file", "Copy", "copy", "copy-file")).child(item("copy-path", "Copy Path", "copy", "copy-path")).child(item("copy-relative-path", "Copy Relative Path", "copy", "copy-rel")).when(!dir, (el) => el.child(item("duplicate-file", "Duplicate", "files", "duplicate"))).when(Boolean(dir), (el) => el.child(item("open-in-terminal", "Open in Terminal", "terminal", "terminal"))).when(!dir, (el) => el.child(item("view-file", "View File", "file", "view-file"))).child(item("open-in", "Open in", "folder-open", "open-in", {
			chevron: true,
			track: (e) => {
				if (e.local_position && e.bounds) {
					const left = e.position.x - e.local_position.x;
					this.rowEdge = {
						left,
						right: left + e.bounds.width,
						y: e.position.y - e.local_position.y
					};
				}
			},
			onActivate: () => {
				if (!shared(`${MOD__FILES_ID}.openIn`)) this.openIn();
			}
		})).child(item("reveal", revealLabel, "external-link", "reveal")).child(sep()).child(item("rename", "Rename", "pencil", "rename")).child(item("delete", "Delete", "trash", "delete", { destructive: true }));
	}
	openIn() {
		const { target, overlay } = props() ?? {};
		this.closeOpenIn();
		const r = this.rowEdge, vp = globalViewport();
		const width = 200, gap = 6, margin = 8;
		let at = "pointer";
		if (r) {
			const left = r.left - 4 - gap - width, right = r.right + gap;
			at = {
				x: left >= margin ? left : right,
				y: r.y
			};
			if (vp && at.x + width > vp.width - margin) at.x = Math.max(margin, vp.width - width - margin);
		}
		setShared(`${MOD__FILES_ID}.openIn`, openOverlay({
			mod: MOD__FILES_ID,
			kind: "popup",
			width,
			at,
			props: {
				tab: "open-in",
				target,
				root: this.root,
				menu: overlay
			}
		}));
	}
	closeOpenIn() {
		const open = shared(`${MOD__FILES_ID}.openIn`);
		if (typeof open !== "string") return;
		closeOverlay(open);
		setShared(`${MOD__FILES_ID}.openIn`, null);
	}
	openInView(t, cx) {
		const { target, menu, root: propRoot } = filePopupProps(props());
		const root = propRoot ?? this.root;
		const full = root ? `${root}/${target?.path ?? ""}` : target?.path ?? "";
		if (!this.openApps) {
			this.openApps = [];
			cx.spawn(async (taskCx) => {
				this.openApps = await openInApps(full);
				taskCx.notify();
			});
		}
		const close = () => closeOpenInPopup(menu);
		return v_flex().id(FILES__OPEN_IN_MENU_ID).w_full().min_h(0).p(4).bg(t.popover).text_size(FILE_EXPLORER__MENU_TEXT_SIZE_PX).text_color(t.foreground).children(this.openApps.map((a) => fileActionRow(t, {
			id: `${FILES__OPEN_IN_APP_ITEM_ID_PREFIX}${a.app}`,
			label: a.label,
			icon: "folder-open",
			height: 26,
			onActivate: () => {
				openWithApp(a.app, full);
				close();
			}
		}))).child(div().h(1).my(3).mx(4).bg(t.border)).child(fileActionRow(t, {
			id: `${FILES__OPEN_IN_APP_ITEM_ID_PREFIX}customize`,
			label: "Customize apps…",
			icon: "square-pen",
			height: 26,
			onActivate: () => {
				customizeApps(this.openApps ?? []).then(close);
			}
		}));
	}
	toolbarButton({ id, label, icon, action, enabled, theme: t }) {
		return div().id(id).size(24).flex_none().flex().items_center().justify_center().rounded(6).text_color(t.muted).tooltip(label).disabled(!enabled).when(enabled, (s) => s.cursor_pointer().hover((x) => x.bg(t.hover).text_color(t.foreground))).when(!enabled, (s) => s.opacity(.5)).role("button").accessibility_label(label).when(enabled, (s) => s.on_click(action)).child(icon);
	}
	toolbarActions(t, files, collapse) {
		const button = (id, label, icon, action, enabled) => this.toolbarButton({
			id,
			label,
			icon,
			action,
			enabled,
			theme: t
		});
		return [
			button(FILES__COLLAPSE_ALL_BUTTON_ID, "Collapse All", svg(PRODUCT_ASSET__LIST_COLLAPSE_SVG).size(12).flex_none(), (_e, cx) => this.collapseAll(cx), collapse),
			button(FILES__REFRESH_BUTTON_ID, "Refresh Explorer", this.loading ? svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(12).flex_none().spin(SPINNER__PERIOD_MS) : svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(12).flex_none(), (_e, cx) => this.refresh(cx), files && !this.loading),
			button(FILES__MORE_BUTTON_ID, "More Explorer Actions", svg(PRODUCT_ASSET__ELLIPSIS_FILES_SVG).size(12).flex_none(), () => openOverlay({
				mod: MOD__FILES_ID,
				kind: "popup",
				width: 192,
				height: this.git ? 140 : 112,
				props: {
					tab: "more",
					root: this.root,
					git: this.git
				}
			}), true)
		];
	}
	toolbar(t) {
		const name = this.repo(), files = this.view === "files";
		const collapse = files && !this.name.value().trim() && this.folders.size > 0;
		return h_flex().id(FILES__TOOLBAR_ID).h(32).flex_none().px(8).gap(8).items_center().border_b(1).border_color(t.border).child(div().flex_1().min_w(0).truncate().text_size(12).font_medium().text_color(t.foreground).when(Boolean(name), (s) => s.tooltip(name)).child(name)).children(this.toolbarActions(t, files, collapse));
	}
	moreFilterToggle(identity, label, on, action, t) {
		return h_flex().id(`${FILES__MORE_FILTER_TOGGLE_ID_PREFIX}${identity}`).h(28).flex_none().px(8).gap(8).items_center().rounded(6).cursor_pointer().hover((s) => s.bg(t.hover)).on_click(action).child(div().w(14).flex_none().text_size(12).child(on ? "✓" : "")).child(div().child(label));
	}
	moreActions({ root, git, currentFilters, fileManager, close, theme: t }) {
		return [
			this.moreFilterToggle("show-dotfiles", "Show Dotfiles", currentFilters.dotfiles, () => {
				setFilter(root, "dotfiles", !currentFilters.dotfiles);
				run(`${MOD__FILES_ID}.filters`);
			}, t),
			...git ? [this.moreFilterToggle("show-git-ignored", "Show Git Ignored Files", currentFilters.ignored, () => {
				setFilter(root, "ignored", !currentFilters.ignored);
				run(`${MOD__FILES_ID}.filters`);
			}, t)] : [],
			div().h(1).mt(4).mb(4).bg(t.border),
			fileActionRow(t, {
				id: `${FILES__MORE_ACTION_ID_PREFIX}open-in-terminal`,
				label: "Open in Terminal",
				icon: "terminal",
				height: 30,
				onActivate: () => {
					if (root) run(HERDR__COMMAND_ID.terminalOpen, { folder: root });
					close();
				}
			}),
			fileActionRow(t, {
				id: `${FILES__MORE_ACTION_ID_PREFIX}reveal-root`,
				label: `Open in ${fileManager}`,
				icon: "folder-open",
				height: 30,
				onActivate: () => {
					if (root) reveal(root);
					close();
				}
			})
		];
	}
	moreView(t) {
		const data = props() ?? {};
		const root = isRecord(data) && typeof data.root === "string" ? data.root : null;
		const git = isRecord(data) && data.git === true;
		const currentFilters = filters(root);
		const close = () => {
			const overlay = props()?.overlay;
			if (typeof overlay === "string") closeOverlay(overlay);
		};
		const fm = byPlatform({
			windows: "File Explorer",
			macos: "Finder"
		}, "File Manager");
		return v_flex().id(FILES__MORE_MENU_ID).w_full().min_h(0).p(5).bg(t.popover).text_size(FILE_EXPLORER__MENU_TEXT_SIZE_PX).text_color(t.foreground).children(this.moreActions({
			root,
			git,
			currentFilters,
			fileManager: fm,
			close,
			theme: t
		}));
	}
	queryInputRow(t) {
		const search = this.view === "search";
		return v_flex().id(FILES__QUERY_PANEL_ID).flex_none().p(8).gap(8).border_b(1).border_color(t.border).child(h_flex().w_full().h(28).p(2).gap(4).rounded(6).bg(t.raised).child(this.queryModeButton(FILES__NAME_SEARCH_BUTTON_ID, "Names", "files", t)).child(this.queryModeButton(FILES__CONTENT_SEARCH_BUTTON_ID, "Contents", "search", t))).child(this.queryRow({
			state: this.name,
			id: "names",
			active: !search,
			busy: !search && this.nfLoading
		}, t)).child(this.queryRow({
			state: this.q,
			id: "contents",
			active: search,
			busy: search && this.searching,
			controls: this.searchToggles(t)
		}, t)).child(this.filtersRow(t));
	}
	queryModeButton(id, label, view, t) {
		return div().id(id).flex_1().h(24).flex().items_center().justify_center().rounded(6).text_size(12).cursor_pointer().role("button").accessibility_label(label).tooltip(label).when(this.view === view, (s) => s.bg(t.hover).text_color(t.foreground)).when(this.view !== view, (s) => s.text_color(t.muted).hover((x) => x.text_color(t.foreground))).on_click((_e, cx) => {
			this.view = view;
			cx.notify();
		}).child(label);
	}
	queryRow({ state, id, active, busy, controls }, t) {
		return h_flex().w_full().h(32).min_h(0).px(8).gap(4).items_center().rounded(8).overflow_hidden().border_1().border_color(this.qFocused ? t.ring : t.border).bg(fade(t.input, .5)).when(!active, (el) => el.hidden()).child(svg(PRODUCT_ASSET__LIST_FILTER_SVG).size(14).flex_none().text_color(t.muted)).child(Input.new(state).flex_1().min_w(0).text_size(12).text_color(t.foreground).bg(themeColor("#00000000"))).when(busy, (el) => el.child(svg(PRODUCT_ASSET__LOADER_CIRCLE_SVG).size(12).flex_none().text_color(t.muted).spin(SPINNER__PERIOD_MS))).when(Boolean(state.value().trim()), (el) => el.child(this.searchClearButton(id, state, t))).children(controls ?? []);
	}
	searchClearButton(id, state, t) {
		return div().id(`${FILES__SEARCH_CLEAR_BUTTON_ID_PREFIX}${id}`).p(2).flex_none().rounded(6).cursor_pointer().text_color(t.muted).hover((s) => s.text_color(t.foreground)).on_click((_e, cx) => {
			state.set_value("");
			if (state === this.q) this.rerun(cx);
			else {
				this.nfMap = null;
				this.nfCollapsed = /* @__PURE__ */ new Set();
				this.nfLoading = false;
			}
			cx.notify();
		}).child(svg(PRODUCT_ASSET__X_FILES_SVG).size(12));
	}
	searchToggles(t) {
		const toggle = (id, active, flip, label, icon) => div().id(id).flex_none().p(2).rounded(4).cursor_pointer().role("button").accessibility_label(label).tooltip(label).when(active, (s) => s.bg(t.accent).text_color(t.accent_foreground)).when(!active, (s) => s.text_color(t.muted).hover((h) => h.bg(t.hover).text_color(t.foreground))).on_click((_e, cx) => {
			flip();
			this.rerun(cx);
		}).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${icon}.svg`)).size(14).flex_none());
		return [
			toggle("files-case", this.caseSensitive, () => {
				this.caseSensitive = !this.caseSensitive;
			}, "Match Case", "case-sensitive"),
			toggle("files-word", this.wholeWord, () => {
				this.wholeWord = !this.wholeWord;
			}, "Match Whole Word", "whole-word"),
			toggle("files-regex", this.useRegex, () => {
				this.useRegex = !this.useRegex;
			}, "Use Regular Expression", "regex")
		];
	}
	filtersRow(t) {
		const include = this.include.value(), exclude = this.exclude.value();
		const activeCount = Number(Boolean(include.trim())) + Number(Boolean(exclude.trim()));
		return v_flex().id(FILES__FILTERS_PANEL_ID).w_full().gap(4).when(this.view !== "search", (el) => el.hidden()).child(this.filterToggleRow(activeCount, t)).when(this.filtersOpen, (el) => el.child(this.filterFields(t)));
	}
	filterToggleRow(activeCount, t) {
		return h_flex().w_full().h(24).items_center().justify_end().gap(6).when(activeCount > 0, (el) => el.child(div().text_size(10).text_color(t.muted).child(`${activeCount} active`))).child(div().id(FILES__FILTERS_TOGGLE_BUTTON_ID).p(2).flex_none().flex().items_center().justify_center().rounded(4).cursor_pointer().role("button").accessibility_label("Toggle search details").tooltip("Toggle search details").text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click((_e, cx) => {
			this.filtersOpen = !this.filtersOpen;
			cx.notify();
		}).child(svg(PRODUCT_ASSET__ELLIPSIS_FILES_SVG).size(14)));
	}
	filterField(id, label, state, t) {
		return v_flex().id(id).gap(2).accessibility_label(label).tooltip(label).child(div().text_size(10).text_color(t.muted).child(label)).child(Input.new(state).h(26).px(6).rounded(6).border_1().border_color(t.input).bg(t.surface).text_size(12).text_color(t.foreground));
	}
	filterFields(t) {
		return v_flex().gap(6).pb(2).child(this.filterField(FILES__SEARCH_INCLUDE_FIELD_ID, "files to include", this.include, t)).child(this.filterField(FILES__SEARCH_EXCLUDE_FIELD_ID, "files to exclude", this.exclude, t));
	}
	searchSummary(t) {
		const hits = this.hits;
		if (!hits) return centeredBox();
		const results = `${hits.totalMatches} ${hits.totalMatches === 1 ? "result" : "results"}`;
		const files = `${hits.fileCount} ${hits.fileCount === 1 ? "file" : "files"}`;
		return h_flex().id(FILES__SEARCH_SUMMARY_ID).flex_none().px(8).py(4).border_b(1).border_color(t.border).text_size(11).text_color(t.muted).child(`${results} in ${files}${hits.truncated ? " (results truncated)" : ""}`);
	}
	searchResults(t) {
		const hits = this.hits;
		if (!hits || !hits.files.length) return [];
		return hits.files.flatMap((file) => this.searchGroup(file, t));
	}
	searchGroup(file, t) {
		const collapsed = this.collapsedSearch.has(file.path);
		const slash = file.path.lastIndexOf("/");
		const name = slash === -1 ? file.path : file.path.slice(slash + 1);
		const dir = slash === -1 ? "" : file.path.slice(0, slash);
		const row = this.searchResultRow(file, collapsed, name, dir, t);
		return collapsed ? [row] : [row, ...file.matches.map((match) => this.searchMatch(file.path, match, t))];
	}
	searchResultRow(file, collapsed, name, dir, t) {
		return h_flex().id(`${FILES__SEARCH_FILE_RESULT_ID_PREFIX}${file.path}`).w_full().h(28).flex_none().pt(6).pr(8).pl(8).gap(4).items_center().rounded(2).cursor_pointer().hover((s) => s.bg(t.hover)).tooltip(file.path).on_click((_e, cx) => {
			if (collapsed) this.collapsedSearch.delete(file.path);
			else this.collapsedSearch.add(file.path);
			cx.notify();
		}).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}chevron-${collapsed ? "right" : "down"}.svg`)).size(12).flex_none().text_color(t.muted)).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${fileIcon(name)}.svg`)).size(14).flex_none().text_color(t.muted)).child(h_flex().flex_1().min_w(0).items_center().gap(6).child(div().min_w(0).truncate().text_size(12).text_color(t.foreground).child(name)).when(Boolean(dir), (el) => el.child(div().min_w(0).truncate().text_size(11).text_color(t.muted).child(dir)))).child(searchResultMatchCount(file.matches.length, t));
	}
	searchMatch(path, match, t) {
		return h_flex().id(`${FILES__SEARCH_MATCH_RESULT_ID_PREFIX}${path}-${match.line}-${match.column}`).w_full().h(20).flex_none().pl(28).pr(8).gap(4).items_center().cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.show(path, cx)).child(div().flex_none().text_size(10).text_color(t.muted).child(String(match.line))).child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(match.text));
	}
	render(cx) {
		return rightSidebarFrame(this.renderBody(cx));
	}
	renderBody(cx) {
		if (workspaceKey() !== this.context?.key) cx.timer.after(0, (timerCx) => this.refresh(timerCx));
		const t = fileTheme();
		const popup = this.popupView(t, cx);
		if (popup) return popup;
		return v_flex().id(FILES__EXPLORER_ID).size_full().min_h(0).overflow_hidden().text_color(t.foreground).text_size(13).when(Boolean(this.operationError), (el) => el.child(div().px(12).py(6).text_size(11).text_color(t.ansi1).child(this.operationError ?? ""))).when(Boolean(this.file), (el) => el.child(this.fileHeader(t))).when(!this.file, (el) => el.child(this.toolbar(t))).when(!this.file, (el) => el.child(this.queryInputRow(t))).when(!this.file && this.view === "search" && this.hits && (this.hits.files.length > 0 || this.hits.truncated), (el) => el.child(this.searchSummary(t))).when(!this.file, (el) => el.child(this.treePane(t))).when(Boolean(this.file), (el) => el.child(this.fileBody(t)));
	}
	popupView(t, cx) {
		if (this.prompt) return this.promptView(t);
		const tab = props()?.tab;
		if (tab === "file") return this.menuView(t);
		if (tab === "open-in") return this.openInView(t, cx);
		if (tab === "more") return this.moreView(t);
		return null;
	}
	fileHeader(t) {
		return h_flex().h(30).flex_none().px(10).gap(6).items_center().border_b(1).border_color(t.border).child(div().id(FILES__BACK_BUTTON_ID).w(20).cursor_pointer().text_color(t.muted).on_click((_e, clickCx) => {
			this.show(null, clickCx);
			clickCx.notify();
		}).child("←")).child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(this.file ?? "")).when(Boolean(this.code), (el) => el.child(div().flex_none().text_size(10).text_color(this.doc?.status === "failed" ? t.ansi1 : t.muted).child(this.saveStatusText())));
	}
	saveStatusText() {
		if (!this.doc) return this.fileError || "Read-only";
		if (this.doc.status === "failed") return `Not saved: ${(this.doc.error ?? "").slice(0, 60)}`;
		return {
			editing: "Editing…",
			saved: "Saved"
		}[this.doc.status] ?? "";
	}
	fileBody(t) {
		if (this.code) return div().flex_1().min_h(0).overflow_y_scrollbar().mode("always").child(Editor.new(this.code));
		return div().p(12).text_color(t.dim).child(this.fileError || "Loading file…");
	}
	treePane(t) {
		const search = this.view === "search";
		const status = this.treeStatus(t);
		return v_flex().id(FILES__TREE_PANEL_ID).flex_1().min_h(0).relative().pt(8).pb(4).when(search, (pane) => pane.overflow_y_scrollbar().mode("always")).when(search, (pane) => pane.children(this.searchResults(t))).when(!search, (pane) => pane.child(this.treeList(t))).when(!search, (pane) => pane.child(Scrollbar.vertical("files-rows").viewport_from_layout().absolute().inset_0())).when(Boolean(status), (pane) => status ? pane.child(status) : pane).when(this.limited, (pane) => pane.child(div().p(8).text_size(11).text_color(t.dim).child("File list limited to 500 entries per folder and 5,000 total")));
	}
	treeStatus(t) {
		if (this.view === "search") return this.searchStatus(t);
		if (this.view !== "files") return null;
		return this.name.value().trim() ? this.filterStatus(t) : this.folderStatus(t);
	}
	searchStatus(t) {
		if (this.searchError) return statusMessage(t, this.searchError);
		if (this.hits && this.hits.totalMatches === 0 && !this.searching) return statusMessage(t, "No results. Try another search or adjust your filters.");
		return null;
	}
	filterStatus(t) {
		if (!this.nfMap && this.nfLoading) return centeredBox().child(spinner(t));
		if (this.nfMap?.size === 0) return statusMessage(t, "No files match this filter");
		return null;
	}
	folderStatus(t) {
		if (!this.error && this.entries.get("")?.length) return null;
		return this.emptyTreeState(t);
	}
	emptyTreeState(t) {
		if (this.error) return statusMessage(t, `Could not load files for this workspace: ${this.error}`);
		if (this.loading) return centeredBox().child(spinner(t));
		return statusMessage(t, this.root ? "No files in this workspace" : "Select a workspace to browse files");
	}
};
const SHARED_ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__FILES__CHEVRON_DOWN_SVG]: PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__CHEVRON_RIGHT_SVG]: PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__ELLIPSIS_SVG]: PRODUCT_ASSET__ELLIPSIS_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__EYE_SVG]: PRODUCT_ASSET__EYE_CHANGES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__FILE_JSON_SVG]: PRODUCT_ASSET__FILE_BRACES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__FILE_TEXT_SVG]: PRODUCT_ASSET__FILE_TEXT_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__FILES_SVG]: PRODUCT_ASSET__FILES_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__FOLDER_PLUS_SVG]: PRODUCT_ASSET__FOLDER_PLUS_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__FOLDER_SVG]: PRODUCT_ASSET__FOLDER_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__PENCIL_SVG]: PRODUCT_ASSET__PENCIL_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__PLUS_SVG]: PRODUCT_ASSET__PLUS_CHANGES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__SQUARE_PEN_SVG]: PRODUCT_ASSET__SQUARE_PEN_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__FILES__X_SVG]: PRODUCT_ASSET__X_FILES_SVG
});
function sharedAsset(path) {
	return SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { Files as default };