import {
  FILES__SEARCH_FILE_RESULT_ID_PREFIX,
  FILES__SEARCH_MATCH_RESULT_ID_PREFIX,
  FILES__SEARCH_SUMMARY_ID,
} from "@/config/definitions/ui-ids/files-ids";
import type { SearchResults } from "@/apis/system/files/text-search";
import type { Color, Context as UiContext, NativeElement } from "gpui-kit";

type FileTheme = Record<string, Color>;

type ContentSearchResultsOptions = {
  hits: SearchResults | null;
  collapsed: ReadonlySet<string>;
  theme: FileTheme;
  fade: (color: Color, factor: number) => Color;
  fileIcon: (name: string) => string;
  assetPath: (icon: string) => string;
  onCollapseChange: (path: string, collapsed: boolean, cx: UiContext) => void;
  onOpenMatch: (path: string, cx: UiContext) => void;
};

export function contentSearchSummary(hits: SearchResults | null, theme: FileTheme): NativeElement {
  if (!hits) return <div flex_1 flex items_center justify_center />;
  const results = `${hits.totalMatches} ${hits.totalMatches === 1 ? "result" : "results"}`;
  const files = `${hits.fileCount} ${hits.fileCount === 1 ? "file" : "files"}`;
  return (
    <h_flex
      id={FILES__SEARCH_SUMMARY_ID}
      flex_none
      px={8}
      py={4}
      border_b={1}
      border_color={theme.border}
      text_size={11}
      text_color={theme.muted}
    >
      {`${results} in ${files}${hits.truncated ? " (results truncated)" : ""}`}
    </h_flex>
  );
}

export function contentSearchResultRows(options: ContentSearchResultsOptions): NativeElement[] {
  const { hits } = options;
  if (!hits?.files.length) return [];
  return hits.files.flatMap((file) => searchGroup(file, options));
}

function searchGroup(
  file: SearchResults["files"][number],
  options: ContentSearchResultsOptions,
): NativeElement[] {
  const collapsed = options.collapsed.has(file.path);
  const slash = file.path.lastIndexOf("/");
  const name = slash === -1 ? file.path : file.path.slice(slash + 1);
  const directory = slash === -1 ? "" : file.path.slice(0, slash);
  const row = searchResultRow(file, options, { collapsed, name, directory });
  return collapsed
    ? [row]
    : [row, ...file.matches.map((match) => searchMatch(file.path, match, options))];
}

type SearchResultRowParts = {
  collapsed: boolean;
  name: string;
  directory: string;
  rowHeightPx?: number;
  chevronSizePx?: number;
  fileIconSizePx?: number;
};

function searchResultRow(
  file: SearchResults["files"][number],
  options: ContentSearchResultsOptions,
  {
    collapsed,
    name,
    directory,
    rowHeightPx = 28,
    chevronSizePx = 12,
    fileIconSizePx = 14,
  }: SearchResultRowParts,
): NativeElement {
  const { theme, assetPath, fileIcon, onCollapseChange } = options;
  return (
    <h_flex
      id={`${FILES__SEARCH_FILE_RESULT_ID_PREFIX}${file.path}`}
      role="button"
      accessibility_label={`${collapsed ? "Expand" : "Collapse"} ${file.path}`}
      w_full
      h={rowHeightPx}
      flex_none
      pt={6}
      pr={8}
      pl={8}
      gap={4}
      items_center
      rounded={2}
      cursor_pointer
      tab_index={0}
      hover={(state) => state.bg(theme.hover)}
      tooltip={file.path}
      on_click={(_event, cx) => onCollapseChange(file.path, !collapsed, cx)}
      on_key_down={(event, cx) => {
        if (event.key !== "enter" && event.key !== "space") return;
        cx.stop_propagation();
        onCollapseChange(file.path, !collapsed, cx);
      }}
    >
      <svg
        path={assetPath(`chevron-${collapsed ? "right" : "down"}`)}
        size={chevronSizePx}
        flex_none
        text_color={theme.muted}
      />
      <svg
        path={assetPath(fileIcon(name))}
        size={fileIconSizePx}
        flex_none
        text_color={theme.muted}
      />
      {searchResultLabel(name, directory, theme)}
      {searchResultMatchCount(file.matches.length, theme, options.fade)}
    </h_flex>
  );
}

function searchResultLabel(name: string, directory: string, theme: FileTheme): NativeElement {
  return (
    <h_flex flex_1 min_w={0} items_center gap={6}>
      <div min_w={0} truncate text_size={12} text_color={theme.foreground}>
        {name}
      </div>
      {Boolean(directory) && (
        <div min_w={0} truncate text_size={11} text_color={theme.muted}>
          {directory}
        </div>
      )}
    </h_flex>
  );
}

function searchMatch(
  path: string,
  match: SearchResults["files"][number]["matches"][number],
  options: ContentSearchResultsOptions,
  { rowHeightPx = 20 }: { rowHeightPx?: number } = {},
): NativeElement {
  const { theme, onOpenMatch } = options;
  return (
    <h_flex
      id={`${FILES__SEARCH_MATCH_RESULT_ID_PREFIX}${path}-${match.line}-${match.column}`}
      role="button"
      accessibility_label={`Open ${path}, line ${match.line}`}
      w_full
      h={rowHeightPx}
      flex_none
      pl={28}
      pr={8}
      gap={4}
      items_center
      cursor_pointer
      tab_index={0}
      hover={(state) => state.bg(theme.hover)}
      on_click={(_event, cx) => onOpenMatch(path, cx)}
      on_key_down={(event, cx) => {
        if (event.key !== "enter" && event.key !== "space") return;
        cx.stop_propagation();
        onOpenMatch(path, cx);
      }}
    >
      <div flex_none text_size={10} text_color={theme.muted}>
        {String(match.line)}
      </div>
      <div flex_1 min_w={0} truncate text_size={12} text_color={theme.muted}>
        {match.text}
      </div>
    </h_flex>
  );
}

function searchResultMatchCount(
  count: number,
  theme: FileTheme,
  fade: ContentSearchResultsOptions["fade"],
): NativeElement {
  return (
    <div
      flex_none
      text_size={10}
      text_color={theme.muted}
      rounded={999}
      px={6}
      bg={fade(theme.raised, 0.8)}
    >
      {String(count)}
    </div>
  );
}
