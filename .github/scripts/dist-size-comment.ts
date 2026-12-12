import { readdirSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { parseArgs } from "node:util";

export type Sizes = ReadonlyMap<string, number>;

type Row = { name: string; base: number; head: number };

const MARKER = "<!-- herdr-dist-size-report -->";
const BIGGEST_OTHER_CHANGES = 10;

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

export type Report = { tag: string; tagUrl: string; headUrl: string };

export const render = (base: Sizes, head: Sizes, report: Report): string => {
  const paths = [...new Set([...base.keys(), ...head.keys()])];
  const js = paths.filter(isModJs);
  const other = paths.filter((path) => !isModJs(path));
  const otherRows = rowsFor(base, head, other);
  const added = other.filter((path) => !base.has(path)).length;
  const removed = other.filter((path) => !head.has(path)).length;
  const lines = [
    MARKER,
    `## Dist size vs latest tag [${report.tag}](${report.tagUrl}) (informational, never fails CI)`,
    "",
    `Production \`dist\` of [this branch](${report.headUrl}) against the production \`dist\` built from the tag. Sizes are raw bytes.`,
    "",
    ...section("mods/**/*.js", "File", rowsFor(base, head, js), "Total mods JS"),
    ...section(
      "Everything else, by type",
      "Type",
      byKind(base, head, other),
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
      [total("mods JS", rowsFor(base, head, js)), total("everything else", otherRows)],
      "Total dist",
    ),
  );
  return lines.join("\n");
};

const main = (): void => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      tag: { type: "string" },
      "tag-url": { type: "string" },
      "head-url": { type: "string" },
    },
  });
  const [headDist, tagDist] = positionals;
  if (!headDist || !tagDist || !values.tag) {
    console.error(
      "usage: dist-size-comment <head-dist> <tag-dist> --tag <tag> [--tag-url <url>] [--head-url <url>]",
    );
    process.exitCode = 2;
    return;
  }
  const markdown = render(collect(tagDist), collect(headDist), {
    tag: values.tag,
    tagUrl: values["tag-url"] ?? "",
    headUrl: values["head-url"] ?? "",
  });
  console.log(markdown);
};

if (import.meta.main) main();
