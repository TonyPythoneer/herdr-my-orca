import { FILES__MAX_SEARCH_HIT_COUNT } from "../../../config/system-settings/files-policy.js";

export type SearchMatch = { line: number; column: number; text: string };
export type SearchFile = { path: string; matches: SearchMatch[] };
export type SearchResults = {
  totalMatches: number;
  fileCount: number;
  files: SearchFile[];
  truncated: boolean;
};

export function splitGlobs(text: string): string[] {
  const globs: string[] = [];
  let pattern = "",
    braces = 0;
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

export function searchResults(stdout: string): SearchResults {
  const groups = new Map<string, SearchFile>();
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
    if (totalMatches > FILES__MAX_SEARCH_HIT_COUNT) continue;
    let group = groups.get(file);
    if (!group) {
      group = { path: file, matches: [] };
      groups.set(file, group);
    }
    group.matches.push({
      line: Number(match[1]),
      column: Number(match[2]),
      text: match[3].trim(),
    });
  }
  const files = [...groups.values()];
  return {
    totalMatches,
    fileCount: files.length,
    files,
    truncated: totalMatches > FILES__MAX_SEARCH_HIT_COUNT,
  };
}
