import { readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { parseArgs } from "node:util";

export type Sizes = ReadonlyMap<string, number>;

type Row = { name: string; base: number; head: number };

const MARKER = "<!-- herdr-dist-size-report -->";
const BIGGEST_OTHER_CHANGES = 10;
const TOP_ATTRIBUTION_AREAS = 15;
const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export const chunkKey = (path: string): string =>
  path.replace(/^(mods\/[^/]+\/lazy-.+)-[0-9A-Za-z_-]{8}\.js$/, "$1.js");

export const normalize = (sizes: Sizes): Sizes => {
  const normalized = new Map<string, number>();
  for (const [path, size] of sizes)
    normalized.set(chunkKey(path), (normalized.get(chunkKey(path)) ?? 0) + size);
  return normalized;
};

export const area = (source: string): string => {
  let path = source;
  while (path.startsWith("../")) path = path.slice(3);
  const start = path.indexOf("src/");
  if (start > 0) path = path.slice(start);
  const parts = path.split("/");
  return parts.length > 4 ? parts.slice(0, 4).join("/") : path;
};

type Segment = { col: number; source?: number };

function decodeSegment(text: string): number[] {
  const values: number[] = [];
  let shift = 0;
  let value = 0;
  for (const character of text) {
    let digit = BASE64.indexOf(character);
    if (digit < 0) continue;
    const continuation = (digit & 32) !== 0;
    digit &= 31;
    value += digit << shift;
    if (continuation) {
      shift += 5;
      continue;
    }
    values.push(value & 1 ? -(value >> 1) : value >> 1);
    value = 0;
    shift = 0;
  }
  return values;
}

function decodeLine(text: string, state: { source: number; line: number; col: number }): Segment[] {
  const segments: Segment[] = [];
  let col = 0;
  for (const part of text.split(",")) {
    if (!part) continue;
    const fields = decodeSegment(part);
    if (fields.length === 0) continue;
    col += fields[0] ?? 0;
    if (fields.length >= 4) {
      state.source += fields[1] ?? 0;
      state.line += fields[2] ?? 0;
      state.col += fields[3] ?? 0;
      segments.push({ col, source: state.source });
      continue;
    }
    segments.push({ col });
  }
  return segments;
}

export const attribute = (
  code: string,
  map: { sources: string[]; mappings: string },
): Map<string, number> => {
  const charged = new Map<string, number>();
  const codeLines = code.split("\n");
  const state = { source: 0, line: 0, col: 0 };
  map.mappings.split(";").forEach((text, lineIndex) => {
    const segments = decodeLine(text, state);
    const lineLength = codeLines[lineIndex]?.length ?? 0;
    segments.forEach((segment, index) => {
      if (segment.source === undefined) return;
      const source = map.sources[segment.source];
      if (source === undefined) return;
      const span = (segments[index + 1]?.col ?? lineLength) - segment.col;
      if (span > 0) charged.set(source, (charged.get(source) ?? 0) + span);
    });
  });
  return charged;
};

const isModJs = (path: string): boolean => path.startsWith("mods/") && path.endsWith(".js");

export const collect = (root: string): Sizes => {
  const sizes = new Map<string, number>();
  const visit = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile())
        sizes.set(relative(root, path).split(sep).join("/"), statSync(path).size);
    }
  };
  visit(root);
  return sizes;
};

const kind = (path: string): string => extname(path).slice(1) || "other";

const bytes = (value: number): string => value.toLocaleString("en-US");

const delta = (base: number, head: number): string => {
  const change = head - base;
  if (change === 0) return "0";
  return `${change > 0 ? "+" : "−"}${bytes(Math.abs(change))}`;
};

const percent = (base: number, head: number): string => {
  if (base === 0) return head === 0 ? "0.0%" : "new";
  const value = ((head - base) / base) * 100;
  if (Number(value.toFixed(1)) === 0) return "0.0%";
  return `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(1)}%`;
};

const line = (cells: readonly string[]): string => `| ${cells.join(" | ")} |`;

const cells = ({ name, base, head }: Row): string[] => [
  name,
  bytes(base),
  bytes(head),
  delta(base, head),
  percent(base, head),
];

const total = (name: string, rows: readonly Row[]): Row => ({
  name,
  base: rows.reduce((sum, row) => sum + row.base, 0),
  head: rows.reduce((sum, row) => sum + row.head, 0),
});

const rowsFor = (base: Sizes, head: Sizes, paths: Iterable<string>): Row[] =>
  [...paths].sort().map((name) => ({ name, base: base.get(name) ?? 0, head: head.get(name) ?? 0 }));

const header = (first: string): string[] => [
  line([first, "Tag", "Head", "Delta (bytes)", "Delta %"]),
  "|---|---:|---:|---:|---:|",
];

const section = (
  title: string,
  first: string,
  rows: readonly Row[],
  totalName: string,
): string[] => [
  `### ${title}`,
  "",
  ...header(first),
  ...rows.map((row) => line(cells(row))),
  line(
    cells(total(`**${totalName}**`, rows)).map((cell, index) =>
      index === 0 ? cell : `**${cell}**`,
    ),
  ),
  "",
];

const byKind = (base: Sizes, head: Sizes, paths: readonly string[]): Row[] => {
  const grouped = new Map<string, Row>();
  for (const path of paths) {
    const name = kind(path);
    const row = grouped.get(name) ?? { name, base: 0, head: 0 };
    grouped.set(name, {
      name,
      base: row.base + (base.get(path) ?? 0),
      head: row.head + (head.get(path) ?? 0),
    });
  }
  return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
};

const biggestChanges = (rows: readonly Row[]): Row[] =>
  rows
    .filter((row) => row.base !== row.head)
    .sort(
      (a, b) =>
        Math.abs(b.head - b.base) - Math.abs(a.head - a.base) || a.name.localeCompare(b.name),
    )
    .slice(0, BIGGEST_OTHER_CHANGES);

const isLazyChunk = (path: string): boolean =>
  path.slice(path.lastIndexOf("/") + 1).startsWith("lazy-");

const isStartupEntry = (path: string): boolean =>
  path.slice(path.lastIndexOf("/") + 1) === "main.js";

const attributionRows = (attribution: ReadonlyMap<string, number>): Array<[string, number]> => {
  const areas = new Map<string, number>();
  for (const [source, size] of attribution)
    areas.set(area(source), (areas.get(area(source)) ?? 0) + size);
  return [...areas.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, TOP_ATTRIBUTION_AREAS);
};

const startupLines = (
  base: Sizes,
  head: Sizes,
  startupPaths: readonly string[],
  lazyPaths: readonly string[],
): string[] =>
  lazyPaths.length === 0
    ? []
    : [
        "### Startup vs lazy JS",
        "",
        ...header("Scope"),
        line(cells(total("startup", rowsFor(base, head, startupPaths)))),
        line(cells(total("lazy", rowsFor(base, head, lazyPaths)))),
        "",
      ];

const attributionLines = (attribution?: ReadonlyMap<string, number>): string[] => {
  const areas = attribution ? attributionRows(attribution) : [];
  return areas.length === 0
    ? []
    : [
        "### What the head main.js is made of",
        "",
        line(["Area", "Bytes"]),
        "|---|---:|",
        ...areas.map(([name, size]) => line([name, bytes(size)])),
        "",
      ];
};

export type Report = { tag: string; tagUrl: string; headUrl: string };

export const render = (
  base: Sizes,
  head: Sizes,
  report: Report,
  attribution?: ReadonlyMap<string, number>,
): string => {
  const normalizedBase = normalize(base);
  const normalizedHead = normalize(head);
  const paths = [...new Set([...normalizedBase.keys(), ...normalizedHead.keys()])];
  const js = paths.filter(isModJs);
  const other = paths.filter((path) => !isModJs(path));
  const otherRows = rowsFor(normalizedBase, normalizedHead, other);
  const added = other.filter((path) => !normalizedBase.has(path)).length;
  const removed = other.filter((path) => !normalizedHead.has(path)).length;
  const startupPaths = js.filter((path) => !isLazyChunk(path) && isStartupEntry(path));
  const lazyPaths = js.filter(isLazyChunk);
  const lines = [
    MARKER,
    `## Dist size vs latest tag [${report.tag}](${report.tagUrl}) (informational, never fails CI)`,
    "",
    `Production \`dist\` of [this branch](${report.headUrl}) against the production \`dist\` built from the tag. Sizes are raw bytes.`,
    "",
    ...section(
      "mods/**/*.js",
      "File",
      rowsFor(normalizedBase, normalizedHead, js),
      "Total mods JS",
    ),
    ...startupLines(normalizedBase, normalizedHead, startupPaths, lazyPaths),
    ...section(
      "Everything else, by type",
      "Type",
      byKind(normalizedBase, normalizedHead, other),
      "Total everything else",
    ),
  ];
  const changes = biggestChanges(otherRows);
  if (changes.length > 0)
    lines.push(
      `### Largest changes outside mods JS (${added} added, ${removed} removed)`,
      "",
      ...header("File"),
      ...changes.map((row) => line(cells(row))),
      "",
    );
  lines.push(
    ...section(
      "Whole dist",
      "Scope",
      [
        total("mods JS", rowsFor(normalizedBase, normalizedHead, js)),
        total("everything else", otherRows),
      ],
      "Total dist",
    ),
  );
  lines.push(...attributionLines(attribution));
  return lines.join("\n");
};

const main = (): void => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      tag: { type: "string" },
      "tag-url": { type: "string" },
      "head-url": { type: "string" },
      attribute: { type: "string" },
    },
  });
  const [headDist, tagDist] = positionals;
  if (!headDist || !tagDist || !values.tag) {
    console.error(
      "usage: dist-size-comment <head-dist> <tag-dist> --tag <tag> [--tag-url <url>] [--head-url <url>] [--attribute <main.js>]",
    );
    process.exitCode = 2;
    return;
  }
  const attribution = values.attribute
    ? attribute(
        readFileSync(values.attribute, "utf8"),
        JSON.parse(readFileSync(`${values.attribute}.map`, "utf8")) as {
          sources: string[];
          mappings: string;
        },
      )
    : undefined;
  const markdown = render(
    collect(tagDist),
    collect(headDist),
    {
      tag: values.tag,
      tagUrl: values["tag-url"] ?? "",
      headUrl: values["head-url"] ?? "",
    },
    attribution,
  );
  console.log(markdown);
};

if (import.meta.main) main();
