import type { FileEntry } from "@/app/apis/system/files/directory-listing";
import type { FileFilter } from "@/app/stores/files/file-explorer-state";
import {
  hiddenByFilter,
  type EntryFilterContext,
} from "@/app/components/right-sidebar/file-explorer/entry-filter";
import {
  FILES__LIST_ENTRIES_TOTAL_COUNT,
  FILES__MAX_TREE_DEPTH_COUNT,
} from "@/settings/system-settings/files-policy";

export type FileRow = FileEntry & { path: string; entry: FileEntry; depth: number; open: boolean };
export type FileTreeFilterSource = "name" | undefined;

export type VisibleEntriesContext = {
  entries: ReadonlyMap<string, FileEntry[]>;
  nfMap: ReadonlyMap<string, FileEntry[]> | null;
  folders: ReadonlySet<string>;
  nfCollapsed: ReadonlySet<string>;
  filter: FileFilter;
  entryFilter: EntryFilterContext;
};

export function flat(
  prefix: string,
  depth: number,
  out: FileRow[],
  source: FileTreeFilterSource,
  context: VisibleEntriesContext,
): FileRow[] {
  if (out.length >= FILES__LIST_ENTRIES_TOTAL_COUNT || depth > FILES__MAX_TREE_DEPTH_COUNT)
    return out;
  const named = source === "name",
    f = context.filter;
  for (const entry of listed(prefix, named, context)) {
    if (out.length >= FILES__LIST_ENTRIES_TOTAL_COUNT) break;
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;

    if (!named && hiddenByFilter(entry, path, f, context.entryFilter)) continue;

    const open = named ? !context.nfCollapsed.has(path) : context.folders.has(path);
    out.push({ path, name: entry.name, entry, dir: entry.dir, link: entry.link, depth, open });
    if (entry.dir && open) flat(path, depth + 1, out, source, context);
  }
  return out;
}

export function listed(
  prefix: string,
  named: boolean,
  context: VisibleEntriesContext,
): FileEntry[] {
  return (named ? context.nfMap?.get(prefix) : context.entries.get(prefix)) ?? [];
}
