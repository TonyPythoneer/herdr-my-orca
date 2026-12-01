#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { ManifestError, ROOT, loadManifests } from "../deploy/build-manifests";

type ManifestTable = ReturnType<typeof loadManifests>["table"];
type ManifestRow = ManifestTable extends Map<string, infer Row> ? Row : never;
export type Hit = { frame: string; edit: string; kind: string; note: string };

const FRAME = /(?:[^\s?:()]*\/)?mods\/([^/\s?:()]+)\/([^\s?:()]+)(?:\?v=\d+)?:([1-9]\d*)(?::([1-9]\d*))?/g;
const escapes = (mod: string, file: string): boolean =>
  `${mod}/${file}`.split("/").some((part) => part === ".." || part === "." || part === "");

function tableNote(row: ManifestRow): string {
  if (row.kind === "entry") return `generated entry from ${row.source}`;
  return `compiled dependency from ${row.source}; consumers ${row.consumers.join(", ")}`;
}

function hitFor(
  frame: string,
  mod: string,
  file: string,
  table: ManifestTable,
): Hit {
  const row = escapes(mod, file) ? undefined : table.get(`mods/${mod}/${file}`);
  if (!row) return { frame, edit: frame, kind: "unknown", note: "unmapped build output" };
  return {
    frame,
    edit: row.source,
    kind: row.kind,
    note: `${tableNote(row)}; source line is unavailable for bundled code`,
  };
}

export function locate(
  text: string,
  table: ManifestTable,
): Hit[] {
  return [...text.matchAll(FRAME)].flatMap((match) => {
    const [, mod, file, line, column] = match;
    if (!mod || !file || !line) return [];
    const frame = `mods/${mod}/${file}:${Number(line)}${column ? `:${Number(column)}` : ""}`;
    return [hitFor(frame, mod, file, table)];
  });
}

async function main(): Promise<void> {
  const root = process.env.ORCA_UI_ROOT ?? ROOT;
  let table: ManifestTable;
  try {
    table = loadManifests({ root, includePackGraph: true }).table;
  } catch (error) {
    const owner = error instanceof ManifestError ? error.path : "src/build-entries.json";
    console.error(
      `${owner}: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(2);
  }
  let text: string;
  try {
    text = process.argv.length > 2 ? process.argv.slice(2).join(" ") : readFileSync(0, "utf8");
  } catch (error) {
    console.error(`cannot read input: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(2);
  }
  const hits = locate(text, table);
  if (!hits.length) {
    console.error("no mods/<mod>/<file>:<line> frame found in the input");
    process.exit(1);
  }
  for (const hit of hits) console.log(`${hit.edit}\n  from ${hit.frame}; ${hit.note}`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
