import type { FileEntry } from "@/app/apis/system/files/directory-listing";
import type { FileFilter } from "@/app/stores/files/file-explorer-state";
import { FILES__LIST_ENTRIES_TOTAL_COUNT } from "@/settings/system-settings/files-policy";

export type EntryFilterContext = {
  ignored: ReadonlySet<string>;
  git: boolean;
  statusCodes: Record<string, string>;
};

export function compareNames(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

export function compareEntries(a: FileEntry, b: FileEntry): number {
  return (
    Number(b.dir) - Number(a.dir) ||
    compareNames(a.name.toLowerCase(), b.name.toLowerCase()) ||
    compareNames(a.name, b.name)
  );
}

export function isGitIgnored(path: string, context: EntryFilterContext): boolean {
  if (!context.git || !context.ignored.size) return false;
  for (let p = path; ;) {
    if (context.ignored.has(p)) return true;
    const i = p.lastIndexOf("/");
    if (i < 0) return false;
    p = p.slice(0, i);
  }
}

export function matchesName(
  rel: string,
  f: FileFilter,
  tokens: string[],
  context: EntryFilterContext,
): boolean {
  if (!f.dotfiles && rel.split("/").some((s) => s.length > 1 && s.startsWith("."))) return false;
  if (!f.ignored && isGitIgnored(rel, context)) return false;
  if (context.statusCodes[rel] === "D") return false;
  const hay = rel.toLowerCase();
  return tokens.every((token) => hay.includes(token));
}

export function nameProjection(
  paths: string[],
  f: FileFilter,
  tokens: string[],
  context: EntryFilterContext,
): Map<string, FileEntry[]> {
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
    if (!matchesName(rel, f, tokens, context)) continue;
    count++;
    const parts = rel.split("/");
    let prefix = "";
    for (let i = 0; i < parts.length - 1; i++) {
      add(prefix, parts[i], true);
      prefix = prefix ? `${prefix}/${parts[i]}` : parts[i];
    }
    add(prefix, parts[parts.length - 1], false);
  }

  for (const list of map.values()) list.sort((a, b) => compareEntries(a, b));
  return map;
}

export function hiddenByFilter(
  entry: FileEntry,
  path: string,
  f: FileFilter,
  context: EntryFilterContext,
): boolean {
  if (!f.dotfiles && entry.name.length > 1 && entry.name !== ".." && entry.name.startsWith("."))
    return true;

  return !f.ignored && isGitIgnored(path, context);
}
