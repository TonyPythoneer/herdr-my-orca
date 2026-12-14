import type { ContentSearch } from "@/app/components/right-sidebar/file-explorer/content-search";

export type SearchToggle = {
  id: string;
  enabled: boolean;
  label: string;
  icon: string;
  flip: () => void;
};

export function contentSearchToggles(search: ContentSearch): SearchToggle[] {
  return [
    {
      id: "files-case",
      enabled: search.caseSensitive,
      label: "Match Case",
      icon: "case-sensitive",
      flip: () => (search.caseSensitive = !search.caseSensitive),
    },
    {
      id: "files-word",
      enabled: search.wholeWord,
      label: "Match Whole Word",
      icon: "whole-word",
      flip: () => (search.wholeWord = !search.wholeWord),
    },
    {
      id: "files-regex",
      enabled: search.useRegex,
      label: "Use Regular Expression",
      icon: "regex",
      flip: () => (search.useRegex = !search.useRegex),
    },
  ];
}

export function contentSearchActiveCount(search: ContentSearch): number {
  const include = search.include.value();
  const exclude = search.exclude.value();
  return Number(Boolean(include.trim())) + Number(Boolean(exclude.trim()));
}

export function contentSearchStatusMessage(search: ContentSearch): string | null {
  if (search.error) return search.error;
  if (search.hits && search.hits.totalMatches === 0 && !search.searching)
    return "No results. Try another search or adjust your filters.";
  return null;
}
