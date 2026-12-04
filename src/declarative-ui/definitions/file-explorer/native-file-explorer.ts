import { coreModRef } from "../../../config/definitions/core-mod-roles.js";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__FILES,
  PRODUCT_ASSET_SOURCE__FILES__CHEVRON_DOWN_SVG,
  PRODUCT_ASSET_SOURCE__FILES__CHEVRON_RIGHT_SVG,
  PRODUCT_ASSET_SOURCE__FILES__ELLIPSIS_SVG,
  PRODUCT_ASSET_SOURCE__FILES__EYE_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FILES_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FILE_JSON_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FILE_TEXT_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FOLDER_PLUS_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FOLDER_SVG,
  PRODUCT_ASSET_SOURCE__FILES__PENCIL_SVG,
  PRODUCT_ASSET_SOURCE__FILES__PLUS_SVG,
  PRODUCT_ASSET_SOURCE__FILES__SQUARE_PEN_SVG,
  PRODUCT_ASSET_SOURCE__FILES__X_SVG,
  PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
  PRODUCT_ASSET__CIRCLE_SLASH_SVG,
  PRODUCT_ASSET__ELLIPSIS_FILES_SVG,
  PRODUCT_ASSET__EYE_CHANGES_SVG,
  PRODUCT_ASSET__FILES_FILES_SVG,
  PRODUCT_ASSET__FILE_BRACES_SVG,
  PRODUCT_ASSET__FILE_TEXT_FILES_SVG,
  PRODUCT_ASSET__FOLDER_FILES_SVG,
  PRODUCT_ASSET__FOLDER_PLUS_FILES_SVG,
  PRODUCT_ASSET__LIST_COLLAPSE_SVG,
  PRODUCT_ASSET__LIST_FILTER_SVG,
  PRODUCT_ASSET__LOADER_CIRCLE_SVG,
  PRODUCT_ASSET__PENCIL_FILES_SVG,
  PRODUCT_ASSET__PLUS_CHANGES_SVG,
  PRODUCT_ASSET__REFRESH_CW_SVG,
  PRODUCT_ASSET__SQUARE_PEN_FILES_SVG,
  PRODUCT_ASSET__X_FILES_SVG,
} from "../../../config/definitions/product-assets.js";
// Derived from Herdr App's defaults/mods/files/main.js (Apache-2.0, Copyright Herdr App authors).
// Modified for herdr-orca; see LICENSE and NOTICE.

import {
  KEYBOARD__ENTER_KEY,
  KEYBOARD__ESCAPE_KEY,
} from "../../../config/system-settings/keyboard.js";
import { listDirectories, type FileEntry } from "../../../services/files/directory-listing.js";
import {
  customizeApps,
  openInApps,
  openWithApp,
  type FileOpenApp,
} from "../../../services/files/open-in-apps.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { MOD__CONFIRM_ID, MOD__FILES_ID } from "../../../config/definitions/mod-ids.js";
import {
  FILES__SEARCH_DEBOUNCE_MS,
  FILES__AUTOSAVE_DELAY_MS,
  FILES__LIST_ENTRIES_PER_FOLDER_COUNT,
  FILES__LIST_ENTRIES_TOTAL_COUNT,
  FILES__MAX_LISTED_PATH_COUNT,
  FILES__MAX_NAME_QUERY_CHARACTER_COUNT,
  FILES__MAX_PREVIEW_CHARACTER_COUNT,
  FILES__MAX_TREE_DEPTH_COUNT,
  FILES__REFRESH_INTERVAL_MS,
} from "../../../config/system-settings/files-policy.js";
import {
  div,
  svg,
  type AsyncContext,
  type Context as UiContext,
  type FocusHandle,
  type KeyEvent,
  type MouseMoveEvent,
  type NativeElement,
  type Task,
  type Color,
} from "gpui-kit";
import {
  v_flex,
  h_flex,
  v_virtual_list,
  Scrollbar,
  VirtualListScrollHandle,
  Input,
  InputState,
  Editor,
  EditorState,
} from "gpui-base";
import {
  spaces,
  exec,
  readTextFile,
  writeTextFile,
  watchFolder,
  theme,
  settings,
  window,
  props,
  closeOverlay,
  shared,
  setShared,
} from "herdr";
import { run, openOverlay, nextCommand } from "../../../services/host-roles/core-routing.js";
import { copyText, reveal } from "../../../services/desktop/clip.js";
import { deleteTarget, type DeleteTarget } from "../../../services/files/delete-target.js";
import { mutateFile } from "../../../services/files/file-mutation.js";
import { queueSave } from "../../../services/files/save-queue.js";
import { canEditPath, writeEditorFile } from "../../../services/files/editor-path.js";
import type { ShellExec, WorkspaceTarget } from "../../../services/files/workspace-path.js";
import { resolveTreeKey } from "../../../composables/file-explorer/tree-nav.js";
import { fade } from "./file-explorer-theme.js";
import { fileIcon } from "./file-icons.js";
import {
  copyFileToClipboard,
  listWorkspacePaths,
  readGitDecorations,
} from "../../../services/files/workspace-files.js";
import { ContentSearch } from "../../../features/file-explorer/search/search.js";
import {
  contentSearchFiltersRow,
  contentSearchInputRow,
  contentSearchStatus,
} from "../../../features/file-explorer/search/search-view.js";
import {
  contentSearchResultRows,
  contentSearchSummary,
} from "../../../features/file-explorer/search/search-results.js";
import { rightSidebarFrame } from "../right-sidebar/right-sidebar-motion.js";
import {
  FILE_EXPLORER__CONFIRM_DELETE_DIALOG_HEIGHT_PX,
  FILE_EXPLORER__CONFIRM_DELETE_DIALOG_WIDTH_PX,
  FILE_EXPLORER__ENTRY_MENU_POPUP_WIDTH_PX,
  FILE_EXPLORER__MENU_TEXT_SIZE_PX,
  FILE_EXPLORER__MORE_POPUP_HEIGHT_WITHOUT_GIT_PX,
  FILE_EXPLORER__MORE_POPUP_HEIGHT_WITH_GIT_PX,
  FILE_EXPLORER__MORE_POPUP_WIDTH_PX,
  FILE_EXPLORER__OPEN_IN_POPUP_GAP_PX,
  FILE_EXPLORER__OPEN_IN_POPUP_VIEWPORT_MARGIN_PX,
  FILE_EXPLORER__OPEN_IN_POPUP_WIDTH_PX,
  FILE_EXPLORER__PREVIEW_FONT_SIZE_PX,
  FILE_EXPLORER__PROMPT_ACTIONS_GAP_PX,
  FILE_EXPLORER__PROMPT_BUTTON_HEIGHT_PX,
  FILE_EXPLORER__PROMPT_BUTTON_HOVER_OPACITY,
  FILE_EXPLORER__PROMPT_BUTTON_PADDING_X_PX,
  FILE_EXPLORER__PROMPT_BUTTON_RADIUS_PX,
  FILE_EXPLORER__PROMPT_BUTTON_TEXT_SIZE_PX,
  FILE_EXPLORER__PROMPT_DETAIL_TEXT_SIZE_PX,
  FILE_EXPLORER__PROMPT_ERROR_TEXT_SIZE_PX,
  FILE_EXPLORER__PROMPT_GAP_PX,
  FILE_EXPLORER__PROMPT_HINT_TEXT_SIZE_PX,
  FILE_EXPLORER__PROMPT_INPUT_HEIGHT_PX,
  FILE_EXPLORER__PROMPT_INPUT_PADDING_X_PX,
  FILE_EXPLORER__PROMPT_INPUT_RADIUS_PX,
  FILE_EXPLORER__PROMPT_INPUT_TEXT_SIZE_PX,
  FILE_EXPLORER__PROMPT_PADDING_PX,
  FILE_EXPLORER__PROMPT_TEXT_SIZE_PX,
  FILE_EXPLORER__PROMPT_TITLE_TEXT_SIZE_PX,
} from "../../../config/ui-settings/file-explorer-layout.js";
import { SPINNER__PERIOD_MS } from "../../../config/ui-settings/primitives/ui-settings.js";
import {
  FILES__BACK_BUTTON_ID,
  FILES__COLLAPSE_ALL_BUTTON_ID,
  FILES__CONTENT_SEARCH_BUTTON_ID,
  FILES__CONTEXT_MENU_ITEM_ID_PREFIX,
  FILES__EDITOR_VIEWPORT_ID,
  FILES__EXPLORER_ID,
  FILES__MENU_ID,
  FILES__MORE_ACTION_ID_PREFIX,
  FILES__MORE_BUTTON_ID,
  FILES__MORE_FILTER_TOGGLE_ID_PREFIX,
  FILES__MORE_MENU_ID,
  FILES__NAME_SEARCH_BUTTON_ID,
  FILES__OPEN_IN_APP_ITEM_ID_PREFIX,
  FILES__OPEN_IN_MENU_ID,
  FILES__PROMPT_CANCEL_BUTTON_ID,
  FILES__PROMPT_ID,
  FILES__PROMPT_SAVE_BUTTON_ID,
  FILES__QUERY_PANEL_ID,
  FILES__REFRESH_BUTTON_ID,
  FILES__SEARCH_CLEAR_BUTTON_ID_PREFIX,
  FILES__TOOLBAR_ID,
  FILES__TREE_LIST_ID,
  FILES__TREE_PANEL_ID,
  FILES__TREE_ROW_ID_PREFIX,
} from "../../../config/definitions/ui-ids/files-ids.js";
import { themeColor } from "../../extensions/theme-color.js";

type FileLocation = { cwd: string | null; on: string | null; space: string | undefined };
type FileContext = { cwd: string | null; on: string | null; key: string };
type FileRow = FileEntry & { path: string; entry: FileEntry; depth: number; open: boolean };
type FileDraft = { text: string; disk: string | undefined; error: string };
type FileDocument = {
  full: string;
  root: string;
  disk: string | undefined;
  status: string;
  ver: number;
  error?: string;
  failure?: unknown;
};
type FilePrompt = Omit<FileLocation, "cwd" | "space"> & {
  cwd: string;
  space: string;
  mode: string;
  title: string;
  full: string;
  overlay?: string;
  value: string;
  busy?: boolean;
  error?: string;
};
type FileFilter = { dotfiles: boolean; ignored: boolean };
type FileFilterMap = Record<string, Partial<FileFilter>>;
type FileNameCache = { key: string; paths: string[] };
type FileTheme = Record<string, Color>;

function fileTheme(): FileTheme {
  return Object.fromEntries(
    Object.entries(theme()).map(([name, token]) => [name, themeColor(token)]),
  );
}
type FileView = "files" | "search";
type FilePreviewRequest = {
  path: string;
  context: FileContext;
  root: string | null;
  full: string;
  on: string | null;
  draft: FileDraft | null;
  text: string | null;
  content: string;
  pathSafe: boolean;
};
type FilePreviewResult = { text: string | null; draft: FileDraft | null };
type FileRowEdge = { left: number; right: number; y: number };
type ViewportSize = { width: number; height: number };
type FileRequestTarget = {
  location: FileLocation & { cwd: string; space: string };
  path: string;
  dir: boolean;
};
type FileContextMenuAction = { target: FileRequestTarget; full: string; close: () => void };
type FileTreeFilterSource = "name" | undefined;
type FileContextMenuItem = {
  identity: string;
  label: string;
  icon: string;
  name: string;
  shortcut?: string;
  destructive?: boolean;
  chevron?: boolean;
  onActivate?: () => void;
  track?: (event: MouseMoveEvent) => void;
};
type FileToolbarButton = {
  id: string;
  label: string;
  icon: NativeElement;
  action: (event: import("gpui-kit").ClickEvent, cx: UiContext) => void;
  enabled: boolean;
  theme: FileTheme;
};
type FileActionRow = {
  id: string;
  label: string;
  icon: string;
  height: number;
  onActivate: () => void;
};
type MoreActions = {
  root: string | null;
  git: boolean;
  currentFilters: ReturnType<typeof filters>;
  fileManager: string;
  close: () => void;
  theme: FileTheme;
};

function isFileRequestTarget(value: unknown): value is FileRequestTarget {
  if (!isRecord(value) || !isRecord(value.location)) return false;
  const targetLocation = value.location;
  return (
    typeof targetLocation.cwd === "string" &&
    typeof targetLocation.space === "string" &&
    (targetLocation.on === undefined ||
      targetLocation.on === null ||
      typeof targetLocation.on === "string") &&
    typeof value.path === "string" &&
    typeof value.dir === "boolean"
  );
}

function isDeleteTarget(value: unknown): value is DeleteTarget {
  return (
    isRecord(value) &&
    typeof value.cwd === "string" &&
    "space" in value &&
    typeof value.path === "string" &&
    (value.on === undefined || value.on === null || typeof value.on === "string")
  );
}

type FilePopupProps = { target?: FileRequestTarget; menu?: string; root?: string };

function filePopupProps(value: unknown): FilePopupProps {
  if (!isRecord(value)) return {};
  return {
    target: isFileRequestTarget(value.target) ? value.target : undefined,
    menu: typeof value.menu === "string" ? value.menu : undefined,
    root: typeof value.root === "string" ? value.root : undefined,
  };
}

function isFileFilterMap(value: unknown): value is FileFilterMap {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (filter) =>
        isRecord(filter) &&
        (filter.dotfiles === undefined || typeof filter.dotfiles === "boolean") &&
        (filter.ignored === undefined || typeof filter.ignored === "boolean"),
    )
  );
}

const plat = (): string | null =>
  typeof window === "function" ? (window()?.platform ?? null) : null;

const byPlatform = <T>(table: Record<string, T>, defaultValue: T): T => {
  const platform = String(plat());
  return Object.hasOwn(table, platform) ? table[platform] : defaultValue;
};

const fileShellExec: ShellExec = (command, args, options) => {
  const on = options?.on;
  return exec(command, [...args], { on: typeof on === "string" || on === null ? on : undefined });
};
const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object";

function globalViewport(): ViewportSize | null {
  const host: unknown = globalThis.window;
  if (!isRecord(host) || typeof host.viewport_size !== "function") return null;
  const size: unknown = host.viewport_size.call(host);
  return isRecord(size) && typeof size.width === "number" && typeof size.height === "number"
    ? { width: size.width, height: size.height }
    : null;
}

function closeOpenInPopup(menu: string | undefined): void {
  const overlay: unknown = props()?.overlay;
  if (typeof overlay === "string") closeOverlay(overlay);
  if (menu) closeOverlay(menu);
  setShared(`${MOD__FILES_ID}.openIn`, null);
}

function compareNames(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

function compareEntries(a: FileEntry, b: FileEntry): number {
  return (
    Number(b.dir) - Number(a.dir) ||
    compareNames(a.name.toLowerCase(), b.name.toLowerCase()) ||
    compareNames(a.name, b.name)
  );
}

function location(): FileLocation {
  const space = (spaces() ?? []).find((s) => s.active);
  return { cwd: space?.folder ?? null, on: space?.machine ?? null, space: space?.id };
}
let mainFilesView: Files | null = null;
const workspaceKey = (): string => JSON.stringify(location());
const sameFileLocation = (target: FileRequestTarget["location"]): boolean =>
  JSON.stringify(target) === workspaceKey();
const LANG: Record<string, string> = {
  ts: "js",
  tsx: "js",
  mts: "js",
  cts: "js",
  jsx: "js",
  mjs: "js",
  toml: "yaml",
  jsonc: "json",
  svelte: "html",
  vue: "html",
};

function gitStatusColor(statusCode: string, t: FileTheme): Color {
  switch (statusCode) {
    case "A":
      return themeColor("#81b88b");
    case "D":
      return themeColor("#c74e39");
    case "M":
      return themeColor("#e2c08d");
    case "R":
    case "U":
    case "C":
      return themeColor("#73c991");
    case "!":
      return themeColor("#808080");
    default:
      return t.dim;
  }
}

function filters(root: string | null): FileFilter {
  const all: unknown = shared(`${MOD__FILES_ID}.filters`);
  const filter = isFileFilterMap(all) ? all[String(root)] : undefined;
  return { dotfiles: filter?.dotfiles ?? true, ignored: filter?.ignored ?? true };
}
function setFilter(root: string | null, name: keyof FileFilter, value: boolean): void {
  const valueFromHost: unknown = shared(`${MOD__FILES_ID}.filters`);
  const all = isFileFilterMap(valueFromHost) ? valueFromHost : {};
  const key = String(root);
  setShared(`${MOD__FILES_ID}.filters`, {
    ...all,
    [key]: { ...(all[key] ?? {}), [name]: value },
  });
}

const NEW_ITEM = { "new-file": ["touch", "New File"], "new-folder": ["mkdir", "New Folder"] };

function confirmDelete(loc: WorkspaceTarget, full: string): unknown {
  const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return openOverlay({
    ...coreModRef(MOD__CONFIRM_ID, {
      title: "Delete?",
      detail: `${full}\nHost: ${loc.on ?? "local"}`,
      confirmShared: {
        key: `${MOD__FILES_ID}.target.${token}`,
        value: { ...loc, path: full },
      },
      command: { name: `${MOD__FILES_ID}.remove-${token}` },
    }),
    kind: "dialog",
    width: FILE_EXPLORER__CONFIRM_DELETE_DIALOG_WIDTH_PX,
    height: FILE_EXPLORER__CONFIRM_DELETE_DIALOG_HEIGHT_PX,
  });
}

const isCopyPathKey = (e: KeyEvent, mods: KeyEvent["modifiers"]): boolean =>
  mods.platform && mods.alt && e.key === "c";
const isDeleteKey = (e: KeyEvent, mods: KeyEvent["modifiers"]): boolean =>
  mods.platform && e.key === "backspace" && !mods.control && !mods.alt && !mods.shift;

const centeredBox = (): NativeElement => div().flex_1().flex().items_center().justify_center();
const statusMessage = (t: FileTheme, text: string): NativeElement =>
  centeredBox().px(16).text_center().text_size(11).text_color(t.muted).child(text);
const spinner = (t: FileTheme): NativeElement =>
  svg(PRODUCT_ASSET__LOADER_CIRCLE_SVG)
    .size(16)
    .flex_none()
    .text_color(t.muted)
    .spin(SPINNER__PERIOD_MS);
function fileActionRow(
  t: FileTheme,
  { id, label, icon, height, onActivate }: FileActionRow,
): NativeElement {
  return h_flex()
    .id(id)
    .h(height)
    .flex_none()
    .px(8)
    .gap(8)
    .items_center()
    .rounded(6)
    .cursor_pointer()
    .hover((s) => s.bg(t.hover))
    .on_click(onActivate)
    .child(
      svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${icon}.svg`))
        .size(14)
        .flex_none()
        .text_color(t.muted),
    )
    .child(div().flex_1().text_color(t.foreground).child(label));
}
function previewPath(path: string, root: string | null): string | null {
  if (path.startsWith("/")) return path;
  return root ? `${root.replace(/\/+$/, "")}/${path}` : null;
}

export default class Files {
  saved!: Map<string, { folders: Set<string>; file: string | null }>;
  drafts!: Map<string, FileDraft>;
  doc!: FileDocument | null;
  entries!: Map<string, FileEntry[]>;
  private entryCount = 0;
  folders!: Set<string>;
  pending!: Set<string>;
  statusCodes!: Record<string, string>;
  folderStatusCodes!: Record<string, string>;
  folderErrors!: Record<string, string>;
  ignored!: Set<string>;
  git!: boolean;
  inputHandle!: FocusHandle;
  treeFocus!: FocusHandle;
  treeScroll!: VirtualListScrollHandle;
  selected!: string | null;
  visible!: FileRow[];
  contentSearch!: ContentSearch;
  view!: FileView;
  propFile!: string | null;
  names!: FileNameCache | null;
  nfMap!: Map<string, FileEntry[]> | null;
  nfCollapsed!: Set<string>;
  nfLoading!: boolean;
  name!: ReturnType<typeof InputState.new>;
  nameFocused = false;
  input!: ReturnType<typeof InputState.new>;
  nfTimer!: Task | null;
  refreshTimer!: Task | null;
  context!: FileContext | null;
  root!: string | null;
  on!: string | null;
  error!: string | null;
  limited!: boolean;
  loading!: boolean;
  watched!: string | null;
  closed!: boolean;
  folderWatch!: ReturnType<typeof watchFolder> | null;
  watchGeneration!: number;
  file!: string | null;
  fileError!: string | null;
  code!: ReturnType<typeof EditorState.new> | null;
  openApps!: FileOpenApp[];
  operationError!: string | null;
  prompt!: FilePrompt | null;
  rowEdge!: FileRowEdge | null;
  viewDraft!: { draft: FileDraft; path: string; context: FileContext } | null;
  reloadDraft!: { draft: FileDraft; path: string; context: FileContext } | null;

  init(_props: unknown, cx: AsyncContext): void {
    if (!props()?.tab) mainFilesView = this;
    this.saved = new Map();
    this.drafts = new Map();
    this.doc = null;
    this.entries = new Map();
    this.entryCount = 0;
    this.folders = new Set();
    this.pending = new Set();
    this.statusCodes = {};
    this.ignored = new Set();
    this.git = false;
    this.folderStatusCodes = {};
    this.folderErrors = {};
    this.inputHandle = cx.focus_handle();

    this.treeFocus = cx.focus_handle();
    this.treeScroll = VirtualListScrollHandle.new();
    this.selected = null;
    this.visible = [];
    this.view = "files";

    this.propFile = props()?.file ?? null;

    this.names = null;
    this.nfMap = null;
    this.nfCollapsed = new Set();
    this.nfLoading = false;
    this.closed = false;
    this.folderWatch = null;
    this.watchGeneration = 0;
    this.refreshTimer = null;
    this.initSearchInputs();
    this.initPromptInput();
    this.refresh(cx);
    this.refreshTimer = cx.timer.every(FILES__REFRESH_INTERVAL_MS, (timerCx) =>
      this.refresh(timerCx),
    );
    this.listenForCommands(cx);
  }

  initSearchInputs(): void {
    this.name = InputState.new({ placeholder: "Find files" });
    this.name.on("focus", (_event, cx) => {
      this.nameFocused = true;
      cx.notify();
    });
    this.name.on("blur", (_event, cx) => {
      this.nameFocused = false;
      cx.notify();
    });
    this.name.on("change", (_e, eventCx) => {
      if (this.name.value().trim()) {
        this.nfMap = null;
        this.nfLoading = true;
      }
      eventCx.notify();
      this.scheduleName(eventCx);
    });
    this.contentSearch = new ContentSearch();
    this.contentSearch.init((eventCx) => this.rerun(eventCx));
  }

  initPromptInput(): void {
    this.input = InputState.new({ placeholder: "Name" });
    this.input.on("change", (_e, eventCx) => eventCx.notify());
    this.input.on("submit", (_e, eventCx) => {
      void this.apply(this.input.value(), eventCx);
      eventCx.notify();
    });
  }

  listenForCommands(cx: AsyncContext): void {
    cx.spawn(async (taskCx) => {
      while (!this.closed) {
        const c = await nextCommand();
        if (this.closed) return;
        if (c) {
          try {
            await this.command(c, taskCx);
          } catch {}
        }
        taskCx.notify();
      }
    });
  }

  watch(root: string, cx: AsyncContext): void {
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

  stopWatching(): void {
    this.watchGeneration++;
    this.watched = null;
    this.folderWatch?.cancel();
    this.folderWatch = null;
  }

  current(context: FileContext | null): boolean {
    return (
      !this.closed && context !== null && this.context === context && workspaceKey() === context.key
    );
  }

  async loadFolders(paths: string[], context: FileContext): Promise<void> {
    const { on, cwd: root } = context;
    if (!root) return;
    const fullPaths = paths.map((path) => (path ? `${root}/${path}` : root));
    let index = 0;
    for await (const entries of listDirectories(fullPaths, on)) {
      const path = paths[index++];
      if (!this.current(context)) return;
      if (path && !this.folders.has(path)) continue;
      if (entries instanceof Error) throw entries;
      this.updateFolderEntries(path, entries);
    }
  }

  updateFolderEntries(path: string, entries: FileEntry[]): void {
    const used = this.entryCount - (this.entries.get(path)?.length ?? 0);
    const capacity = Math.min(
      FILES__LIST_ENTRIES_PER_FOLDER_COUNT,
      FILES__LIST_ENTRIES_TOTAL_COUNT - used,
    );
    const visible = entries.slice(0, Math.max(0, capacity)).sort(compareEntries);
    this.entries.set(path, visible);
    this.entryCount = used + visible.length;
    if (visible.length < entries.length) this.limited = true;
  }

  removeFolderEntries(path: string): void {
    this.entryCount -= this.entries.get(path)?.length ?? 0;
    this.entries.delete(path);
  }

  switchWorkspace(
    { cwd, on, key: next }: Pick<FileLocation, "cwd" | "on"> & { key: string },
    cx: UiContext,
  ): void {
    if (this.context) this.saved.set(this.context.key, { folders: this.folders, file: this.file });
    const saved = this.saved.get(next);
    this.context = { key: next, cwd, on };
    this.root = cwd;
    this.on = on;
    this.entries = new Map();
    this.entryCount = 0;
    this.folders = new Set(saved?.folders);
    this.pending = new Set();
    this.statusCodes = {};
    this.folderStatusCodes = {};
    this.folderErrors = {};
    this.ignored = new Set();
    this.git = false;
    this.names = null;
    this.nfMap = null;
    this.nfCollapsed = new Set();
    this.nfLoading = false;

    this.contentSearch?.resetForWorkspace();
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

  refresh(cx: UiContext): void {
    if (this.closed) return;
    const { cwd, on } = location(),
      next = workspaceKey();
    if (next !== this.context?.key) this.switchWorkspace({ cwd, on, key: next }, cx);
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
        const { decorations, git } = await readGitDecorations(
          cwd,
          on,
          this.root ?? "",
          FILES__LIST_ENTRIES_TOTAL_COUNT,
        );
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

  toggle(path: string, cx: UiContext): void {
    if (this.folders.has(path)) {
      for (const folder of [...this.folders])
        if (folder === path || folder.startsWith(path + "/")) {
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

  collapseAll(cx: UiContext): void {
    if (this.view !== "files" || this.name.value().trim() || !this.folders.size) return;
    for (const folder of this.folders) this.removeFolderEntries(folder);
    this.folders.clear();
    cx.notify();
  }

  isGitIgnored(path: string): boolean {
    if (!this.git || !this.ignored.size) return false;
    for (let p = path; ;) {
      if (this.ignored.has(p)) return true;
      const i = p.lastIndexOf("/");
      if (i < 0) return false;
      p = p.slice(0, i);
    }
  }

  scheduleName(cx: UiContext): void {
    this.nfTimer?.cancel();
    const query = this.name.value().trim();
    if (!query) {
      this.nfMap = null;
      this.nfCollapsed = new Set();
      this.nfLoading = false;
      cx.notify();
      return;
    }
    this.nfTimer = cx.timer.after(FILES__SEARCH_DEBOUNCE_MS, (timerCx) => {
      timerCx.spawn((taskCx) => this.nameMatches(taskCx));
    });
  }

  async fileList(): Promise<string[]> {
    const key = `${this.root ?? ""}\n${this.git}`;
    if (this.names?.key === key) return this.names.paths;
    const root = this.root;
    if (!root) return [];
    let paths = await listWorkspacePaths(root, this.on, this.git);

    paths = paths
      .filter((p) => p && p !== "." && p !== ".git" && !p.startsWith(".git/"))
      .slice(0, FILES__MAX_LISTED_PATH_COUNT);
    this.names = { key, paths };
    return paths;
  }

  async nameMatches(cx: UiContext): Promise<void> {
    const query = this.name.value().trim(),
      context = this.context;
    if (!query) {
      this.nfMap = null;
      this.nfCollapsed = new Set();
      this.nfLoading = false;
      cx.notify();
      return;
    }
    const f = filters(this.root);
    this.nfLoading = true;
    cx.notify();
    if (query.length > FILES__MAX_NAME_QUERY_CHARACTER_COUNT) {
      this.nfMap = new Map();
      this.nfLoading = false;
      cx.notify();
      return;
    }

    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean),
      paths = await this.fileList();
    if (!this.current(context) || this.name.value().trim() !== query) return;
    this.nfMap = this.nameProjection(paths, f, tokens);
    this.nfLoading = false;
    cx.notify();
  }

  matchesName(rel: string, f: FileFilter, tokens: string[]): boolean {
    if (!f.dotfiles && rel.split("/").some((s) => s.length > 1 && s.startsWith("."))) return false;
    if (!f.ignored && this.isGitIgnored(rel)) return false;
    if (this.statusCodes[rel] === "D") return false;
    const hay = rel.toLowerCase();
    return tokens.every((token) => hay.includes(token));
  }

  nameProjection(paths: string[], f: FileFilter, tokens: string[]): Map<string, FileEntry[]> {
    const map = new Map<string, FileEntry[]>(),
      seen = new Set<string>(),
      add = (prefix: string, name: string, dir: boolean) => {
        const id = `${prefix}\0${name}`;
        if (seen.has(id)) return;
        seen.add(id);
        const list = map.get(prefix) ?? [];
        list.push({ name, dir });
        map.set(prefix, list);
      };
    let count = 0;
    for (const rel of paths) {
      if (count >= FILES__LIST_ENTRIES_TOTAL_COUNT) break;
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

  nameToggle(path: string, cx: UiContext): void {
    if (this.nfCollapsed.has(path)) this.nfCollapsed.delete(path);
    else this.nfCollapsed.add(path);
    cx.notify();
  }

  repo(): string {
    return this.root
      ? (this.root
          .replace(/[\\/]+$/, "")
          .split(/[\\/]/)
          .pop() ?? "")
      : "";
  }

  edited(doc: FileDocument, cx: UiContext): void {
    if (this.doc !== doc) return;
    doc.failure = null;
    const v = ++doc.ver;
    doc.status = "editing";
    cx.timer.after(FILES__AUTOSAVE_DELAY_MS, (timerCx) => {
      if (this.doc === doc && doc.ver === v) this.save(doc, timerCx);
    });
    cx.notify();
  }

  save(doc: FileDocument, cx: UiContext): void {
    const code = this.code;
    if (!code) return;
    const text = code.value(),
      v = doc.ver;
    cx.spawn(async (taskCx) => {
      try {
        await queueSave(doc, text, (_path, nextText, expectedText) =>
          writeEditorFile(
            doc,
            nextText,
            expectedText,
            fileShellExec,
            (writePath, writeValue, previous) =>
              writeTextFile(writePath, writeValue, previous ?? null),
          ),
        );
        if (doc.ver === v) doc.status = "saved";
      } catch (e) {
        doc.status = "failed";
        doc.error = String(e);
      }
      taskCx.notify();
    });
  }

  flush(): Promise<void> | void {
    const doc = this.doc;
    if (!doc || !this.code) return;
    const text = this.code.value();
    const draft = { text, disk: doc.disk, error: doc.error ?? "Save pending" };
    this.drafts.set(doc.full, draft);
    return queueSave(doc, text, (_path, nextText, expectedText) =>
      writeEditorFile(
        doc,
        nextText,
        expectedText,
        fileShellExec,
        (writePath, writeValue, previous) => writeTextFile(writePath, writeValue, previous ?? null),
      ),
    )
      .then(() => {
        if (this.drafts.get(doc.full) === draft) {
          this.drafts.delete(doc.full);
          if (this.viewDraft?.draft === draft) {
            this.reloadDraft = this.viewDraft;
            run(`${MOD__FILES_ID}.refresh`);
          }
        }
      })
      .catch((e) => {
        draft.error = String(e);
        this.operationError = "An unsaved draft is retained in memory. Reopen its file to copy it.";
        run(`${MOD__FILES_ID}.refresh`);
        throw e;
      });
  }

  async close(): Promise<void> {
    this.closed = true;
    this.stopWatching();
    this.refreshTimer?.cancel();
    this.refreshTimer = null;
    this.contentSearch?.close();
    this.nfTimer?.cancel();
    this.nfTimer = null;
    await this.flush();
  }

  show(path: string | null, cx?: UiContext): void {
    this.flush()?.catch(() => {});
    this.code?.release();
    this.code = null;
    this.doc = null;
    this.file = path;
    this.fileError = null;
    this.viewDraft = null;
    if (!path || !cx) return;
    const context = this.context,
      root = this.root,
      on = this.on;
    if (!context) return;
    cx.spawn(async (taskCx) => {
      try {
        await this.loadPreview(path, { context, root, on });
      } catch {
        if (this.previewCurrent(path, context))
          this.fileError = "Cannot preview this file (binary, too large, or unreadable)";
      } finally {
        taskCx.notify();
      }
    });
  }

  async loadPreview(
    path: string,
    { context, root, on }: { context: FileContext; root: string | null; on: string | null },
  ): Promise<void> {
    const full = previewPath(path, root);
    if (!full) {
      this.fileError = "Select a workspace to open this file";
      return;
    }
    const read = await this.readPreview(path, full, { context, on });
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
    const pathSafe = this.canCheckPath(on, draft, content)
      ? await canEditPath(root, full, fileShellExec)
      : false;
    if (!this.previewCurrent(path, context)) return;
    this.installPreview({ path, context, root, full, on, draft, text, content, pathSafe }, make);
  }

  async readPreview(
    path: string,
    full: string,
    { context, on }: { context: FileContext; on: string | null },
  ): Promise<FilePreviewResult | null> {
    let draft: FileDraft | null = !on ? (this.drafts.get(full) ?? null) : null;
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
    return { text, draft };
  }

  previewCurrent(path: string, context: FileContext): boolean {
    return !this.closed && this.file === path && this.current(context);
  }

  canCheckPath(on: string | null, draft: FileDraft | null, content: string): boolean {
    return !on && !draft && content.length <= FILES__MAX_PREVIEW_CHARACTER_COUNT;
  }

  previewEditor(
    path: string,
    content: string,
    draft: FileDraft | null,
  ): (readonly: boolean) => ReturnType<typeof EditorState.new> {
    const t = fileTheme(),
      ext = path.includes(".") ? (path.split(".").pop() ?? "txt") : "txt";

    return (readonly) =>
      EditorState.new({
        language: LANG[ext] ?? ext,
        readonly,
        value:
          !draft && content.length > FILES__MAX_PREVIEW_CHARACTER_COUNT
            ? content.slice(0, FILES__MAX_PREVIEW_CHARACTER_COUNT) + "\n… (file truncated)"
            : content,
        font_family: String(settings().font_family ?? ""),
        font_size: FILE_EXPLORER__PREVIEW_FONT_SIZE_PX,
        syntax: {
          keyword: t.ansi5,
          string: t.ansi2,
          comment: t.dim,
          function: t.ansi4,
          type: t.ansi3,
          number: t.ansi1,
          constant: t.ansi6,
        },
      });
  }

  installPreview(
    { path, context, root, full, on, draft, text, content, pathSafe }: FilePreviewRequest,
    make: (readonly: boolean) => ReturnType<typeof EditorState.new>,
  ): void {
    let editable = pathSafe;
    this.code = make(!editable);
    if (editable && this.code.value() !== text) {
      this.code.release();
      this.code = make(true);
      editable = false;
    }
    if (draft) {
      this.viewDraft = { draft, path, context };
      this.fileError = `Unsaved draft (read-only): ${draft.error}. Copy its contents before closing.`;
    } else if (this.canCheckPath(on, draft, content) && !pathSafe)
      this.fileError =
        "Read-only: file path is outside the workspace, unsafe, or cannot be verified.";
    else if (pathSafe && !editable)
      this.fileError = "Read-only: this text cannot be saved without changing it.";
    if (editable && root && text !== null) {
      const doc = (this.doc = { full, root, disk: text, status: "", ver: 0 });
      this.code.on("change", (_e, eventCx) => this.edited(doc, eventCx));
    }
  }

  menu(path: string, entry: FileEntry): void {
    if (!this.context || !this.current(this.context)) return;
    openOverlay({
      mod: MOD__FILES_ID,
      kind: "popup",
      width: FILE_EXPLORER__ENTRY_MENU_POPUP_WIDTH_PX,
      props: { tab: "file", target: { path, dir: entry.dir, location: location() } },
    });
  }

  act(name: string, cx: UiContext): unknown {
    const value: unknown = props()?.target;
    if (!isFileRequestTarget(value)) return;
    const target = value;
    const { path, dir } = target;
    const overlay = props()?.overlay;
    const close = (): null => {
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
      const [mode, title] = NEW_ITEM[name],
        parent = dir ? full : full.replace(/\/[^/]*$/, "") || "/";
      return this.askName(mode, title, parent, { overlay, location: target.location }, cx);
    }
    if (name === "rename")
      return this.askName(
        "mv",
        "Rename",
        full,
        { overlay, location: target.location, value: path.replace(/^.*\//, "") },
        cx,
      );
    return this.fileAction(name, { target, full, close }, cx);
  }

  askName(
    mode: string,
    title: string,
    full: string,
    {
      overlay,
      location: where,
      value,
    }: { overlay?: string; location: FileRequestTarget["location"]; value?: string },
    cx: UiContext,
  ): void {
    this.prompt = { mode, title, full, overlay, value: value ?? "", ...where };
    this.input.set_value(value || "");
    if (value) this.input.set_selected_range({ start: 0, end: value.length });
    this.input.focus();
    cx.notify();
  }

  fileAction(name: string, { target, full, close }: FileContextMenuAction, cx: UiContext): unknown {
    const { path, dir } = target;
    switch (name) {
      case "copy-file":
        if (plat() === "macos") void copyFileToClipboard(full);
        else void copyText(full, cx);
        return close();
      case "copy-path":
        void copyText(full, cx);
        return close();
      case "copy-rel":
        void copyText(path, cx);
        return close();

      case "duplicate":
        close();
        return this.duplicateFile(target, full, cx);

      case "terminal":
        run(HERDR__COMMAND_ID.terminalOpen, { folder: dir ? full : this.root });
        return close();

      case "view-file": {
        setShared(`${MOD__FILES_ID}.viewFile`, path);
        run(`${MOD__FILES_ID}.view`);
        if (mainFilesView) mainFilesView.show(path, cx);
        return close();
      }

      case "reveal":
        void reveal(full, Boolean(dir));
        return close();
      case "delete":
        close();
        return confirmDelete(target.location, full);
    }
  }

  duplicateFile(target: FileRequestTarget, full: string, cx: UiContext): void {
    const { path } = target;
    const source = { ...target.location, full, mode: "duplicate" };
    cx.spawn(async (taskCx) => {
      try {
        await mutateFile(source, location(), path.slice(path.lastIndexOf("/") + 1), fileShellExec);
        if (mainFilesView && workspaceKey() === JSON.stringify(target.location)) {
          mainFilesView.operationError = null;
          mainFilesView.refresh(taskCx);
        }
        run(`${MOD__FILES_ID}.refresh`);
      } catch (e) {
        if (mainFilesView && workspaceKey() === JSON.stringify(target.location))
          mainFilesView.operationError = `Duplicate failed: ${e instanceof Error ? e.message : String(e)}`;
        run(`${MOD__FILES_ID}.refresh`);
        taskCx.notify();
      }
    });
  }

  apply(name: string, cx: UiContext): void {
    const p = this.prompt;
    if (!p || p.busy) return;
    p.busy = true;
    p.error = undefined;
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

  async remove(token: string, cx: AsyncContext): Promise<void> {
    const targetKey = `${MOD__FILES_ID}.target.${token}`;
    const value: unknown = shared(targetKey);
    const target = isDeleteTarget(value) ? value : undefined;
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

  command(c: string, cx: AsyncContext): unknown {
    if (c.startsWith("remove-")) return this.remove(c.slice(7), cx);

    if (c === "search") {
      this.view = "search";
      this.contentSearch.query.focus();
      if (this.contentSearch.query.value().trim()) this.rerun(cx);
      cx.notify();
      return;
    }
    if (c === "refresh") {
      if (
        this.reloadDraft &&
        this.reloadDraft === this.viewDraft &&
        this.current(this.reloadDraft.context)
      ) {
        const path = this.reloadDraft.path;
        this.reloadDraft = null;
        this.show(path, cx);
      }
      return this.refresh(cx);
    }

    if (c === "filters") return this.scheduleName(cx);
    if (c === "view") {
      const file: unknown = shared(`${MOD__FILES_ID}.viewFile`);
      setShared(`${MOD__FILES_ID}.viewFile`, null);
      if (typeof file === "string") this.show(file, cx);
    }
  }

  rerun(cx: UiContext): void {
    const context = this.context;
    this.contentSearch.rerun(cx, {
      root: this.root,
      on: this.on,
      isCurrent: () => this.current(context),
    });
  }

  flat(prefix: string, depth: number, out: FileRow[], source: FileTreeFilterSource): FileRow[] {
    if (out.length >= FILES__LIST_ENTRIES_TOTAL_COUNT || depth > FILES__MAX_TREE_DEPTH_COUNT)
      return out;
    const named = source === "name",
      f = filters(this.root);
    for (const entry of this.listed(prefix, named)) {
      if (out.length >= FILES__LIST_ENTRIES_TOTAL_COUNT) break;
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;

      if (!named && this.hiddenByFilter(entry, path, f)) continue;

      const open = named ? !this.nfCollapsed.has(path) : this.folders.has(path);
      out.push({ path, name: entry.name, entry, dir: entry.dir, link: entry.link, depth, open });
      if (entry.dir && open) this.flat(path, depth + 1, out, source);
    }
    return out;
  }

  listed(prefix: string, named: boolean): FileEntry[] {
    return (named ? this.nfMap?.get(prefix) : this.entries.get(prefix)) ?? [];
  }

  hiddenByFilter(entry: FileEntry, path: string, f: FileFilter): boolean {
    if (!f.dotfiles && entry.name.length > 1 && entry.name !== ".." && entry.name.startsWith("."))
      return true;

    return !f.ignored && this.isGitIgnored(path);
  }

  treeKey(e: KeyEvent, cx: UiContext): void {
    if (!this.treeOwnsKeyboard()) return;
    const mods = e.modifiers ?? {};
    const index = this.visible.findIndex((r) => r.path === this.selected);
    const row = index === -1 ? null : this.visible[index];
    if (mods.platform || mods.control || mods.alt) return this.treeShortcut(e, mods, row, cx);
    const resolved = resolveTreeKey(e.key, index === -1 ? null : index, this.visible);
    if (this.navigateTree(resolved, row, cx)) return;
    if (row) this.rowKey(e.key, row, cx);
  }

  treeOwnsKeyboard(): boolean {
    return this.view === "files" && !this.file && !this.prompt && this.treeFocus.is_focused();
  }

  rowKey(key: string, row: FileRow, cx: UiContext): void {
    if (key === "space") {
      if (row.dir) this.toggleFolder(row.path, cx);
      else this.show(row.path, cx);
      cx.stop_propagation();
      cx.notify();
      return;
    }
    if (key === KEYBOARD__ENTER_KEY) {
      this.startRename(row, cx);
      cx.stop_propagation();
      return;
    }
    if (key === "delete") {
      this.requestDelete(row.path, row.dir, cx);
      cx.stop_propagation();
    }
  }

  toggleFolder(path: string, cx: UiContext): void {
    if (this.name.value().trim()) this.nameToggle(path, cx);
    else this.toggle(path, cx);
  }

  treeShortcut(e: KeyEvent, mods: KeyEvent["modifiers"], row: FileRow | null, cx: UiContext): void {
    if (isCopyPathKey(e, mods)) {
      if (row)
        void copyText(
          mods.shift ? row.path : `${(this.root ?? "").replace(/\/+$/, "")}/${row.path}`,
          cx,
        );
      cx.stop_propagation();
      return;
    }
    if (isDeleteKey(e, mods)) {
      if (row) this.requestDelete(row.path, row.dir, cx);
      cx.stop_propagation();
      return;
    }
  }

  navigateTree(
    resolved: ReturnType<typeof resolveTreeKey>,
    row: FileRow | null,
    cx: UiContext,
  ): boolean {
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

  startRename(row: FileRow, cx: UiContext): void {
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
      space: loc.space,
    };
    this.input.set_value(row.name);
    this.input.set_selected_range({ start: 0, end: row.name.length });
    this.input.focus();
    cx.notify();
  }

  requestDelete(path: string, dir: boolean, cx: UiContext): void {
    const loc = location();
    if (!this.root || !loc.cwd || !loc.space || JSON.stringify(loc) !== this.context?.key) {
      this.operationError = "Workspace or host changed; action was cancelled.";
      cx.notify();
      return;
    }
    const full = `${loc.cwd.replace(/\/+$/, "")}/${path}`;
    confirmDelete({ cwd: loc.cwd, on: loc.on, space: loc.space }, full);
  }

  treeList(t: FileTheme): NativeElement {
    const list = this.flat("", 0, [], this.name.value().trim() ? "name" : undefined);
    const named = Boolean(this.name.value().trim());
    const find = (key: string): FileRow | undefined => list.find((r) => r.path === key);
    this.visible = list;
    return div()
      .size_full()
      .track_focus(this.treeFocus)
      .tab_index(0)
      .role("tree")
      .on_key_down((e, cx) => this.treeKey(e, cx))
      .child(
        v_virtual_list(
          FILES__TREE_LIST_ID,
          list.length,
          24,
          (i) => list[i]?.path ?? String(i),
          (range) => list.slice(range.start, range.end).map((r) => this.row(r, t)),
        )
          .track_scroll(this.treeScroll)
          .on_item_click((key, cx) => {
            const r = find(key);
            if (!r) return;
            this.selected = r.path;
            this.treeFocus.focus();
            if (r.dir) named ? this.nameToggle(r.path, cx) : this.toggle(r.path, cx);
            else this.show(r.path, cx);
            cx.notify();
          })
          .on_item_secondary_click((key, _event, cx) => {
            const r = find(key);
            if (!r) return;
            cx.stop_propagation();
            this.menu(r.path, r.entry);
          })
          .size_full(),
      );
  }

  rowIcon(
    { path, name, dir, link, open }: FileRow,
    failed: string | null | undefined,
    t: FileTheme,
  ): NativeElement {
    const treeIcon = (file: string) =>
      svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${file}.svg`))
        .size(12)
        .flex_none();
    if (!dir) return (link ? treeIcon("link") : treeIcon(fileIcon(name))).text_color(t.muted);
    if (this.pending.has(path))
      return treeIcon("loader-circle").text_color(t.muted).spin(SPINNER__PERIOD_MS);
    if (failed) return treeIcon("circle-alert").text_color(t.blocked);
    return treeIcon(open ? "folder-open" : "folder").text_color(t.muted);
  }

  row(r: FileRow, t: FileTheme): NativeElement {
    const { path, name, dir, depth, open } = r;

    const statusCode = this.statusCodes[path] ?? (dir ? this.folderStatusCodes[path] : undefined);
    const failed = dir ? this.folderErrors[path] : null;
    const icon = this.rowIcon(r, failed, t);
    return h_flex()
      .id(`${FILES__TREE_ROW_ID_PREFIX}${path}`)
      .w_full()
      .h(24)
      .flex_none()
      .pl(8 + depth * 16)
      .pr(8)
      .gap(4)
      .items_center()
      .rounded(2)
      .text_size(12)
      .cursor_pointer()
      .role("button")
      .accessibility_label(name)
      .when(this.file === path, (el) =>
        el
          .bg(fade(t.accent, 0.7))
          .border_1()
          .border_color(t.border)
          .text_color(t.accent_foreground)
          .hover((s) => s.bg(fade(t.accent, 0.8))),
      )
      .when(this.file !== path, (el) => el.hover((s) => s.bg(t.accent)))

      .when(this.selected === path && this.file !== path, (el) => el.bg(fade(t.accent, 0.55)))
      .child(
        dir
          ? svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}chevron-${open ? "down" : "right"}.svg`))
              .size(12)
              .flex_none()
              .text_color(t.dim)
          : div().w(12).flex_none(),
      )
      .child(icon)
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .when(Boolean(statusCode), (el) => el.text_color(gitStatusColor(statusCode, t)))
          .child(name),
      )
      .children(this.rowStatusIndicators(statusCode, failed, t));
  }

  rowStatusIndicators(
    statusCode: string | undefined,
    failed: string | null | undefined,
    t: FileTheme,
  ) {
    const indicators: NativeElement[] = [];
    if (failed)
      indicators.push(
        div().w(0).flex_1().truncate().text_color(t.blocked).tooltip(failed).child(failed),
      );
    if (statusCode === "!")
      indicators.push(
        div()
          .mr(8)
          .flex_none()
          .child(
            svg(PRODUCT_ASSET__CIRCLE_SLASH_SVG)
              .size(12)
              .flex_none()
              .text_color(gitStatusColor(statusCode, t)),
          ),
      );
    if (statusCode && statusCode !== "!")
      indicators.push(
        div()
          .mr(8)
          .flex_none()
          .text_size(10)
          .font_semibold()
          .text_color(gitStatusColor(statusCode, t))
          .child(statusCode),
      );
    return indicators;
  }

  promptView(t: FileTheme): NativeElement {
    const prompt = this.prompt;
    if (!prompt) return centeredBox();
    const close = (cx: UiContext) => {
      if (!prompt.busy) {
        this.prompt = null;
        cx.notify();
      }
    };
    return v_flex()
      .id(FILES__PROMPT_ID)
      .w_full()
      .min_h(0)
      .p(FILE_EXPLORER__PROMPT_PADDING_PX)
      .gap(FILE_EXPLORER__PROMPT_GAP_PX)
      .bg(t.popover)
      .text_size(FILE_EXPLORER__PROMPT_TEXT_SIZE_PX)
      .text_color(t.foreground)
      .child(
        h_flex()
          .items_center()
          .child(
            div()
              .flex_1()
              .text_size(FILE_EXPLORER__PROMPT_TITLE_TEXT_SIZE_PX)
              .font_semibold()
              .child(prompt.title),
          )
          .child(
            div().text_size(FILE_EXPLORER__PROMPT_HINT_TEXT_SIZE_PX).text_color(t.dim).child("Esc"),
          )
          .on_key_down((e, cx) => {
            if (e.key === KEYBOARD__ESCAPE_KEY) {
              close(cx);
              cx.stop_propagation();
            }
          })
          .track_focus(this.inputHandle),
      )
      .child(
        div()
          .text_size(FILE_EXPLORER__PROMPT_DETAIL_TEXT_SIZE_PX)
          .text_color(t.dim)
          .child(prompt.full),
      )
      .when(Boolean(prompt.error), (el) =>
        el.child(
          div()
            .text_size(FILE_EXPLORER__PROMPT_ERROR_TEXT_SIZE_PX)
            .text_color(t.ansi1)
            .child(prompt.error ?? ""),
        ),
      )
      .child(this.promptInput(t))
      .child(this.promptActions(prompt, close, t));
  }

  promptInput(t: FileTheme): NativeElement {
    return Input.new(this.input)
      .h(FILE_EXPLORER__PROMPT_INPUT_HEIGHT_PX)
      .px(FILE_EXPLORER__PROMPT_INPUT_PADDING_X_PX)
      .rounded(FILE_EXPLORER__PROMPT_INPUT_RADIUS_PX)
      .border_1()
      .border_color(t.input)
      .bg(t.surface)
      .text_size(FILE_EXPLORER__PROMPT_INPUT_TEXT_SIZE_PX)
      .text_color(t.foreground)
      .on_key_down((e, cx) => {
        if (e.key === "enter") {
          void this.apply(this.input.value(), cx);
          cx.stop_propagation();
        }
      });
  }

  promptActions(prompt: FilePrompt, close: (cx: UiContext) => void, t: FileTheme): NativeElement {
    return h_flex()
      .gap(FILE_EXPLORER__PROMPT_ACTIONS_GAP_PX)
      .justify_end()
      .child(
        h_flex()
          .id(FILES__PROMPT_CANCEL_BUTTON_ID)
          .h(FILE_EXPLORER__PROMPT_BUTTON_HEIGHT_PX)
          .px(FILE_EXPLORER__PROMPT_BUTTON_PADDING_X_PX)
          .items_center()
          .rounded(FILE_EXPLORER__PROMPT_BUTTON_RADIUS_PX)
          .border_1()
          .border_color(t.input)
          .text_size(FILE_EXPLORER__PROMPT_BUTTON_TEXT_SIZE_PX)
          .cursor_pointer()
          .hover((s) => s.opacity(FILE_EXPLORER__PROMPT_BUTTON_HOVER_OPACITY))
          .on_click((_e, cx) => close(cx))
          .child("Cancel"),
      )
      .child(
        h_flex()
          .id(FILES__PROMPT_SAVE_BUTTON_ID)
          .h(FILE_EXPLORER__PROMPT_BUTTON_HEIGHT_PX)
          .px(FILE_EXPLORER__PROMPT_BUTTON_PADDING_X_PX)
          .items_center()
          .rounded(FILE_EXPLORER__PROMPT_BUTTON_RADIUS_PX)
          .bg(t.solid)
          .text_color(t.solid_foreground)
          .text_size(FILE_EXPLORER__PROMPT_BUTTON_TEXT_SIZE_PX)
          .font_medium()
          .cursor_pointer()
          .hover((s) => s.opacity(FILE_EXPLORER__PROMPT_BUTTON_HOVER_OPACITY))
          .on_click((_e, cx) => {
            void this.apply(this.input.value(), cx);
            cx.notify();
          })
          .child(prompt.busy ? "Saving…" : "Save"),
      );
  }

  menuItem(t: FileTheme, item: FileContextMenuItem): NativeElement {
    const {
      identity,
      label,
      icon,
      name,
      shortcut,
      destructive = false,
      chevron = false,
      onActivate,
      track,
    } = item;
    return h_flex()
      .id(`${FILES__CONTEXT_MENU_ITEM_ID_PREFIX}${identity}`)
      .h(26)
      .flex_none()
      .px(8)
      .gap(8)
      .items_center()
      .rounded(6)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => (onActivate ? onActivate() : this.act(name, cx)))
      .on_mouse_move((e: MouseMoveEvent) => {
        if (track) {
          track(e);
          if (!shared(`${MOD__FILES_ID}.openIn`)) this.openIn();
        } else this.closeOpenIn();
      })
      .child(
        svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${icon}.svg`))
          .size(14)
          .flex_none()
          .text_color(destructive ? "#ff6568" : t.muted),
      )
      .child(
        div()
          .flex_1()
          .text_color(destructive ? "#ff6568" : t.foreground)
          .child(label),
      )
      .when(Boolean(shortcut), (el) =>
        el.child(
          div()
            .flex_none()
            .text_size(12)
            .text_color(t.muted)
            .child(shortcut ?? ""),
        ),
      )
      .when(chevron, (el) =>
        el.child(
          svg(PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG)
            .size(14)
            .flex_none()
            .text_color(t.muted),
        ),
      );
  }

  menuView(t: FileTheme): NativeElement {
    const value: unknown = props()?.target;
    const dir = isRecord(value) && value.dir === true;
    const revealLabel = byPlatform(
      { macos: "Reveal in Finder", windows: "Reveal in File Explorer" },
      "Open Containing Folder",
    );
    const item = (
      identity: string,
      label: string,
      icon: string,
      name: string,
      options?: Omit<FileContextMenuItem, "identity" | "label" | "icon" | "name">,
    ) => this.menuItem(t, { identity, label, icon, name, ...options });
    const sep = (): NativeElement => div().h(1).my(3).mx(4).bg(t.border);

    return v_flex()
      .id(FILES__MENU_ID)
      .w_full()
      .min_h(0)
      .p(4)
      .bg(t.popover)
      .text_size(FILE_EXPLORER__MENU_TEXT_SIZE_PX)
      .text_color(t.foreground)
      .child(item("new-file", "New File", "file-plus", "new-file"))
      .child(item("new-folder", "New Folder", "folder-plus", "new-folder"))
      .child(sep())
      .child(item("copy-file", "Copy", "copy", "copy-file"))
      .child(item("copy-path", "Copy Path", "copy", "copy-path"))
      .child(item("copy-relative-path", "Copy Relative Path", "copy", "copy-rel"))

      .when(!dir, (el) => el.child(item("duplicate-file", "Duplicate", "files", "duplicate")))

      .when(Boolean(dir), (el) =>
        el.child(item("open-in-terminal", "Open in Terminal", "terminal", "terminal")),
      )

      .when(!dir, (el) => el.child(item("view-file", "View File", "file", "view-file")))

      .child(
        item("open-in", "Open in", "folder-open", "open-in", {
          chevron: true,
          track: (e: MouseMoveEvent) => {
            if (e.local_position && e.bounds) {
              const left = e.position.x - e.local_position.x;
              this.rowEdge = {
                left,
                right: left + e.bounds.width,
                y: e.position.y - e.local_position.y,
              };
            }
          },
          onActivate: () => {
            if (!shared(`${MOD__FILES_ID}.openIn`)) this.openIn();
          },
        }),
      )

      .child(item("reveal", revealLabel, "external-link", "reveal"))
      .child(sep())

      .child(item("rename", "Rename", "pencil", "rename"))
      .child(item("delete", "Delete", "trash", "delete", { destructive: true }));
  }

  openIn(): void {
    const { target, overlay } = props() ?? {};
    this.closeOpenIn();
    const r = this.rowEdge,
      vp = globalViewport();
    const width = FILE_EXPLORER__OPEN_IN_POPUP_WIDTH_PX,
      gap = FILE_EXPLORER__OPEN_IN_POPUP_GAP_PX,
      margin = FILE_EXPLORER__OPEN_IN_POPUP_VIEWPORT_MARGIN_PX;
    let at: "pointer" | { x: number; y: number } = "pointer";
    if (r) {
      const left = r.left - 4 - gap - width,
        right = r.right + gap;
      at = { x: left >= margin ? left : right, y: r.y };
      if (vp && at.x + width > vp.width - margin)
        at.x = Math.max(margin, vp.width - width - margin);
    }
    setShared(
      `${MOD__FILES_ID}.openIn`,
      openOverlay({
        mod: MOD__FILES_ID,
        kind: "popup",
        width,
        at,
        props: { tab: "open-in", target, root: this.root, menu: overlay },
      }),
    );
  }

  closeOpenIn(): void {
    const open = shared(`${MOD__FILES_ID}.openIn`);
    if (typeof open !== "string") return;
    closeOverlay(open);
    setShared(`${MOD__FILES_ID}.openIn`, null);
  }

  openInView(t: FileTheme, cx: UiContext): NativeElement {
    const { target, menu, root: propRoot } = filePopupProps(props());
    const root = propRoot ?? this.root;
    const full = root ? `${root}/${target?.path ?? ""}` : (target?.path ?? "");

    if (!this.openApps) {
      this.openApps = [];
      cx.spawn(async (taskCx) => {
        this.openApps = await openInApps(full);
        taskCx.notify();
      });
    }
    const close = () => closeOpenInPopup(menu);

    return v_flex()
      .id(FILES__OPEN_IN_MENU_ID)
      .w_full()
      .min_h(0)
      .p(4)
      .bg(t.popover)
      .text_size(FILE_EXPLORER__MENU_TEXT_SIZE_PX)
      .text_color(t.foreground)
      .children(
        this.openApps.map((a) =>
          fileActionRow(t, {
            id: `${FILES__OPEN_IN_APP_ITEM_ID_PREFIX}${a.app}`,
            label: a.label,
            icon: "folder-open",
            height: 26,
            onActivate: () => {
              void openWithApp(a.app, full);
              close();
            },
          }),
        ),
      )
      .child(div().h(1).my(3).mx(4).bg(t.border))
      .child(
        fileActionRow(t, {
          id: `${FILES__OPEN_IN_APP_ITEM_ID_PREFIX}customize`,
          label: "Customize apps…",
          icon: "square-pen",
          height: 26,
          onActivate: () => {
            void customizeApps(this.openApps ?? []).then(close);
          },
        }),
      );
  }

  toolbarButton({ id, label, icon, action, enabled, theme: t }: FileToolbarButton): NativeElement {
    return div()
      .id(id)
      .size(24)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(6)
      .text_color(t.muted)
      .tooltip(label)
      .disabled(!enabled)
      .when(enabled, (s) => s.cursor_pointer().hover((x) => x.bg(t.hover).text_color(t.foreground)))
      .when(!enabled, (s) => s.opacity(0.5))
      .role("button")
      .accessibility_label(label)
      .when(enabled, (s) => s.on_click(action))
      .child(icon);
  }

  toolbarActions(t: FileTheme, files: boolean, collapse: boolean): NativeElement[] {
    const button = (
      id: string,
      label: string,
      icon: NativeElement,
      action: (event: import("gpui-kit").ClickEvent, cx: UiContext) => void,
      enabled: boolean,
    ) => this.toolbarButton({ id, label, icon, action, enabled, theme: t });
    return [
      button(
        FILES__COLLAPSE_ALL_BUTTON_ID,
        "Collapse All",
        svg(PRODUCT_ASSET__LIST_COLLAPSE_SVG).size(12).flex_none(),
        (_e, cx) => this.collapseAll(cx),
        collapse,
      ),
      button(
        FILES__REFRESH_BUTTON_ID,
        "Refresh Explorer",
        this.loading
          ? svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(12).flex_none().spin(SPINNER__PERIOD_MS)
          : svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(12).flex_none(),
        (_e, cx) => this.refresh(cx),
        files && !this.loading,
      ),
      button(
        FILES__MORE_BUTTON_ID,
        "More Explorer Actions",
        svg(PRODUCT_ASSET__ELLIPSIS_FILES_SVG).size(12).flex_none(),
        () =>
          openOverlay({
            mod: MOD__FILES_ID,
            kind: "popup",
            width: FILE_EXPLORER__MORE_POPUP_WIDTH_PX,
            height: this.git
              ? FILE_EXPLORER__MORE_POPUP_HEIGHT_WITH_GIT_PX
              : FILE_EXPLORER__MORE_POPUP_HEIGHT_WITHOUT_GIT_PX,
            props: { tab: "more", root: this.root, git: this.git },
          }),
        true,
      ),
    ];
  }

  toolbar(t: FileTheme): NativeElement {
    const name = this.repo(),
      files = this.view === "files";
    const collapse = files && !this.name.value().trim() && this.folders.size > 0;
    return h_flex()
      .id(FILES__TOOLBAR_ID)
      .h(32)
      .flex_none()
      .px(8)
      .gap(8)
      .items_center()
      .border_b(1)
      .border_color(t.border)

      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_size(12)
          .font_medium()
          .text_color(t.foreground)
          .when(Boolean(name), (s) => s.tooltip(name))
          .child(name),
      )

      .children(this.toolbarActions(t, files, collapse));
  }

  moreFilterToggle(
    identity: string,
    label: string,
    on: boolean,
    action: () => void,
    t: FileTheme,
  ): NativeElement {
    return h_flex()
      .id(`${FILES__MORE_FILTER_TOGGLE_ID_PREFIX}${identity}`)
      .h(28)
      .flex_none()
      .px(8)
      .gap(8)
      .items_center()
      .rounded(6)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click(action)
      .child(
        div()
          .w(14)
          .flex_none()
          .text_size(12)
          .child(on ? "✓" : ""),
      )
      .child(div().child(label));
  }

  moreActions({
    root,
    git,
    currentFilters,
    fileManager,
    close,
    theme: t,
  }: MoreActions): NativeElement[] {
    return [
      this.moreFilterToggle(
        "show-dotfiles",
        "Show Dotfiles",
        currentFilters.dotfiles,
        () => {
          setFilter(root, "dotfiles", !currentFilters.dotfiles);
          run(`${MOD__FILES_ID}.filters`);
        },
        t,
      ),
      ...(git
        ? [
            this.moreFilterToggle(
              "show-git-ignored",
              "Show Git Ignored Files",
              currentFilters.ignored,
              () => {
                setFilter(root, "ignored", !currentFilters.ignored);
                run(`${MOD__FILES_ID}.filters`);
              },
              t,
            ),
          ]
        : []),
      div().h(1).mt(4).mb(4).bg(t.border),
      fileActionRow(t, {
        id: `${FILES__MORE_ACTION_ID_PREFIX}open-in-terminal`,
        label: "Open in Terminal",
        icon: "terminal",
        height: 30,
        onActivate: () => {
          if (root) run(HERDR__COMMAND_ID.terminalOpen, { folder: root });
          close();
        },
      }),
      fileActionRow(t, {
        id: `${FILES__MORE_ACTION_ID_PREFIX}reveal-root`,
        label: `Open in ${fileManager}`,
        icon: "folder-open",
        height: 30,
        onActivate: () => {
          if (root) void reveal(root);
          close();
        },
      }),
    ];
  }

  moreView(t: FileTheme): NativeElement {
    const data: unknown = props() ?? {};
    const root = isRecord(data) && typeof data.root === "string" ? data.root : null;
    const git = isRecord(data) && data.git === true;
    const currentFilters = filters(root);
    const close = () => {
      const overlay: unknown = props()?.overlay;
      if (typeof overlay === "string") closeOverlay(overlay);
    };
    const fm = byPlatform({ windows: "File Explorer", macos: "Finder" }, "File Manager");
    return v_flex()
      .id(FILES__MORE_MENU_ID)
      .w_full()
      .min_h(0)
      .p(5)
      .bg(t.popover)
      .text_size(FILE_EXPLORER__MENU_TEXT_SIZE_PX)
      .text_color(t.foreground)

      .children(this.moreActions({ root, git, currentFilters, fileManager: fm, close, theme: t }));
  }

  queryInputRow(t: FileTheme): NativeElement {
    const search = this.view === "search";
    return v_flex()
      .id(FILES__QUERY_PANEL_ID)
      .flex_none()
      .p(8)
      .gap(8)
      .border_b(1)
      .border_color(t.border)
      .child(
        h_flex()
          .w_full()
          .h(28)
          .p(2)
          .gap(4)
          .rounded(6)
          .bg(t.raised)
          .child(this.queryModeButton(FILES__NAME_SEARCH_BUTTON_ID, "Names", "files", t))
          .child(this.queryModeButton(FILES__CONTENT_SEARCH_BUTTON_ID, "Contents", "search", t)),
      )
      .child(
        this.queryRow(
          { state: this.name, id: "names", active: !search, busy: !search && this.nfLoading },
          t,
        ),
      )
      .child(
        contentSearchInputRow(
          this.contentSearch,
          t,
          (icon) => sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${icon}.svg`),
          search,
          "contents",
        ),
      )
      .child(contentSearchFiltersRow(this.contentSearch, t, search));
  }

  queryModeButton(id: string, label: string, view: FileView, t: FileTheme): NativeElement {
    return div()
      .id(id)
      .flex_1()
      .h(24)
      .flex()
      .items_center()
      .justify_center()
      .rounded(6)
      .text_size(12)
      .cursor_pointer()
      .tab_index(0)
      .role("button")
      .accessibility_label(label)
      .tooltip(label)
      .when(this.view === view, (s) => s.bg(t.hover).text_color(t.foreground))
      .when(this.view !== view, (s) =>
        s.text_color(t.muted).hover((x) => x.text_color(t.foreground)),
      )
      .on_click((_e, cx) => {
        this.view = view;
        cx.notify();
      })
      .on_key_down((event, cx) => {
        if (event.key !== KEYBOARD__ENTER_KEY && event.key !== "space") return;
        cx.stop_propagation();
        this.view = view;
        cx.notify();
      })
      .child(label);
  }

  queryRow(
    {
      state,
      id,
      active,
      busy,
    }: {
      state: ReturnType<typeof InputState.new>;
      id: string;
      active: boolean;
      busy: boolean;
    },
    t: FileTheme,
  ): NativeElement {
    return h_flex()
      .w_full()
      .h(32)
      .min_h(0)
      .px(8)
      .gap(4)
      .items_center()
      .rounded(8)
      .overflow_hidden()
      .border_1()
      .border_color(this.nameFocused ? t.ring : t.border)
      .bg(fade(t.input, 0.5))
      .when(!active, (el) => el.hidden())
      .child(svg(PRODUCT_ASSET__LIST_FILTER_SVG).size(14).flex_none().text_color(t.muted))
      .child(
        Input.new(state)
          .flex_1()
          .min_w(0)
          .text_size(12)
          .text_color(t.foreground)
          .bg(themeColor("#00000000"))
          .accessibility_label("Search file names"),
      )
      .when(busy, (el) =>
        el.child(
          svg(PRODUCT_ASSET__LOADER_CIRCLE_SVG)
            .size(12)
            .flex_none()
            .text_color(t.muted)
            .spin(SPINNER__PERIOD_MS),
        ),
      )
      .when(Boolean(state.value().trim()), (el) =>
        el.child(this.nameSearchClearButton(id, state, t)),
      );
  }

  nameSearchClearButton(id: string, state: ReturnType<typeof InputState.new>, t: FileTheme) {
    return div()
      .id(`${FILES__SEARCH_CLEAR_BUTTON_ID_PREFIX}${id}`)
      .p(2)
      .flex_none()
      .rounded(6)
      .cursor_pointer()
      .tab_index(0)
      .role("button")
      .accessibility_label("Clear file name search")
      .text_color(t.muted)
      .hover((s) => s.text_color(t.foreground))
      .on_click((_e, cx) => {
        state.set_value("");
        this.nfMap = null;
        this.nfCollapsed = new Set();
        this.nfLoading = false;
        cx.notify();
      })
      .on_key_down((event, cx) => {
        if (event.key !== KEYBOARD__ENTER_KEY && event.key !== "space") return;
        cx.stop_propagation();
        state.set_value("");
        this.nfMap = null;
        this.nfCollapsed = new Set();
        this.nfLoading = false;
        cx.notify();
      })
      .child(svg(PRODUCT_ASSET__X_FILES_SVG).size(12));
  }

  render(cx: UiContext): NativeElement {
    return rightSidebarFrame(this.renderBody(cx));
  }

  renderBody(cx: UiContext): NativeElement {
    if (workspaceKey() !== this.context?.key) cx.timer.after(0, (timerCx) => this.refresh(timerCx));
    const t = fileTheme();
    const popup = this.popupView(t, cx);
    if (popup) return popup;
    return v_flex()
      .id(FILES__EXPLORER_ID)
      .size_full()
      .min_h(0)
      .overflow_hidden()
      .text_color(t.foreground)
      .text_size(13)
      .when(Boolean(this.operationError), (el) =>
        el.child(
          div()
            .px(12)
            .py(6)
            .text_size(11)
            .text_color(t.ansi1)
            .child(this.operationError ?? ""),
        ),
      )
      .when(Boolean(this.file), (el) => el.child(this.fileHeader(t)))

      .when(!this.file, (el) => el.child(this.toolbar(t)))
      .when(!this.file, (el) => el.child(this.queryInputRow(t)))

      .when(
        !this.file &&
          this.view === "search" &&
          this.contentSearch.hits &&
          (this.contentSearch.hits.files.length > 0 || this.contentSearch.hits.truncated),
        (el) => el.child(contentSearchSummary(this.contentSearch.hits, t)),
      )
      .when(!this.file, (el) => el.child(this.treePane(t)))
      .when(Boolean(this.file), (el) => el.child(this.fileBody(t)));
  }

  popupView(t: FileTheme, cx: UiContext): NativeElement | null {
    if (this.prompt) return this.promptView(t);
    const tab = props()?.tab;
    if (tab === "file") return this.menuView(t);
    if (tab === "open-in") return this.openInView(t, cx);
    if (tab === "more") return this.moreView(t);
    return null;
  }

  fileHeader(t: FileTheme): NativeElement {
    return h_flex()
      .h(30)
      .flex_none()
      .px(10)
      .gap(6)
      .items_center()
      .border_b(1)
      .border_color(t.border)
      .child(
        div()
          .id(FILES__BACK_BUTTON_ID)
          .w(20)
          .cursor_pointer()
          .text_color(t.muted)
          .on_click((_e, clickCx) => {
            this.show(null, clickCx);
            clickCx.notify();
          })
          .child("←"),
      )
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_size(12)
          .text_color(t.dim)
          .child(this.file ?? ""),
      )
      .when(Boolean(this.code), (el) =>
        el.child(
          div()
            .flex_none()
            .text_size(10)
            .text_color(this.doc?.status === "failed" ? t.ansi1 : t.muted)
            .child(this.saveStatusText()),
        ),
      );
  }

  saveStatusText(): string {
    if (!this.doc) return this.fileError || "Read-only";
    if (this.doc.status === "failed") return `Not saved: ${(this.doc.error ?? "").slice(0, 60)}`;
    return { editing: "Editing…", saved: "Saved" }[this.doc.status] ?? "";
  }

  fileBody(t: FileTheme): NativeElement {
    if (this.code)
      return div()
        .id(FILES__EDITOR_VIEWPORT_ID)
        .flex_1()
        .min_h(0)
        .overflow_y_scrollbar()
        .mode("always")
        .child(Editor.new(this.code));
    return div()
      .p(12)
      .text_color(t.dim)
      .child(this.fileError || "Loading file…");
  }

  treePane(t: FileTheme): NativeElement {
    const search = this.view === "search";
    const status = this.treeStatus(t);
    return v_flex()
      .id(FILES__TREE_PANEL_ID)
      .flex_1()
      .min_h(0)
      .relative()
      .pt(8)
      .pb(4)

      .when(search, (pane) => pane.overflow_y_scrollbar().mode("always"))

      .when(search, (pane) =>
        pane.children(
          contentSearchResultRows({
            hits: this.contentSearch.hits,
            collapsed: this.contentSearch.collapsed,
            theme: t,
            fade,
            fileIcon,
            assetPath: (icon) => sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${icon}.svg`),
            onCollapseChange: (path, collapsed, eventCx) => {
              if (collapsed) this.contentSearch.collapsed.add(path);
              else this.contentSearch.collapsed.delete(path);
              eventCx.notify();
            },
            onOpenMatch: (path, eventCx) => this.show(path, eventCx),
          }),
        ),
      )
      .when(!search, (pane) => pane.child(this.treeList(t)))
      .when(!search, (pane) =>
        pane.child(Scrollbar.vertical("files-rows").viewport_from_layout().absolute().inset_0()),
      )
      .when(Boolean(status), (pane) => (status ? pane.child(status) : pane))
      .when(this.limited, (pane) =>
        pane.child(
          div()
            .p(8)
            .text_size(11)
            .text_color(t.dim)
            .child("File list limited to 500 entries per folder and 5,000 total"),
        ),
      );
  }

  treeStatus(t: FileTheme): NativeElement | null {
    if (this.view === "search") return contentSearchStatus(this.contentSearch, t);
    if (this.view !== "files") return null;
    return this.name.value().trim() ? this.filterStatus(t) : this.folderStatus(t);
  }

  filterStatus(t: FileTheme): NativeElement | null {
    if (!this.nfMap && this.nfLoading) return centeredBox().child(spinner(t));
    if (this.nfMap?.size === 0) return statusMessage(t, "No files match this filter");
    return null;
  }

  folderStatus(t: FileTheme): NativeElement | null {
    if (!this.error && this.entries.get("")?.length) return null;
    return this.emptyTreeState(t);
  }

  emptyTreeState(t: FileTheme): NativeElement {
    if (this.error)
      return statusMessage(t, `Could not load files for this workspace: ${this.error}`);
    if (this.loading) return centeredBox().child(spinner(t));
    return statusMessage(
      t,
      this.root ? "No files in this workspace" : "Select a workspace to browse files",
    );
  }
}

const SHARED_ASSET_PATHS: Record<string, string> = Object.freeze({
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
  [PRODUCT_ASSET_SOURCE__FILES__X_SVG]: PRODUCT_ASSET__X_FILES_SVG,
});
function sharedAsset(path: string): string {
  return (
    SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
