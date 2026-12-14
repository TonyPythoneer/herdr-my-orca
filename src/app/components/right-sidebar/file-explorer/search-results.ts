import type { SearchResults } from "@/app/apis/system/files/text-search";

type SearchFile = SearchResults["files"][number];
type SearchMatch = SearchFile["matches"][number];

export type SearchRowEntry =
  | { kind: "file"; file: SearchFile; collapsed: boolean; name: string; directory: string }
  | { kind: "match"; path: string; match: SearchMatch };

export function contentSearchSummaryText(hits: SearchResults): string {
  const results = `${hits.totalMatches} ${hits.totalMatches === 1 ? "result" : "results"}`;
  const files = `${hits.fileCount} ${hits.fileCount === 1 ? "file" : "files"}`;
  return `${results} in ${files}${hits.truncated ? " (results truncated)" : ""}`;
}

export function contentSearchRows(
  hits: SearchResults | null,
  collapsed: ReadonlySet<string>,
): SearchRowEntry[] {
  if (!hits?.files.length) return [];
  return hits.files.flatMap((file): SearchRowEntry[] => {
    const isCollapsed = collapsed.has(file.path);
    const slash = file.path.lastIndexOf("/");
    const name = slash === -1 ? file.path : file.path.slice(slash + 1);
    const directory = slash === -1 ? "" : file.path.slice(0, slash);
    const row: SearchRowEntry = { kind: "file", file, collapsed: isCollapsed, name, directory };
    if (isCollapsed) return [row];
    return [
      row,
      ...file.matches.map((match): SearchRowEntry => ({ kind: "match", path: file.path, match })),
    ];
  });
}
