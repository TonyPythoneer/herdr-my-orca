import { KEYBOARD__ESCAPE_KEY } from "../../../config/system-settings/keyboard.js";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Component, Indexed, Page, OcrRow } from "../../../types/herdr/ui-tooling";
import {
  buildIndex,
  findEntity,
  searchIndex,
  audit,
  outline,
  textMap,
  uiIdNames,
  canonicalModEntry,
  consumerLink,
  relatedTests,
  staticUiId,
  type DeclarationLink,
  type LinkedIndex,
  type UiIdDeclaration,
} from "./ui-index";
import * as live from "./ui-live";
import { readConfigIndex, findConfig, auditConfig } from "./config-index";

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const ARTIFACTS = join(ROOT, "artifacts", "ui");

type Flags = { _?: string[]; [key: string]: string | boolean | string[] | undefined };

const USAGE = `usage: vp run discovery <command> [terms] [--json] [--out path]

  discover (works offline)
    find <term>            components, stable ids, labels, mods
    where <term>           the source line for an id, label or component name
    impact <path|symbol>   imports, dependents, tests, ids and delivery impact
    outline <mod>          components of a mod grouped by file
    mod <name>             one mod: description, pages, tests, shared helpers
    pages                  layout blocks and the command that opens each
    audit                  interactive components missing a stable id
    index [--out path]     the whole index as JSON
    config list            canonical exported config declarations
    config find <term>     match config name, path or declaration
    config where <name>    exact config name with source location
    config audit           report config naming/category violations
    config validate        fail on detected config naming/category violations
    preview                offline SVG gallery of every panel and surface (artifacts/ui-preview)

  run the app (native Herdr APIs; input needs an unlocked Mac)
    status                 layout, space, tab, overlays, errors
    open <page|mod>        select a layout page, or open a mod
    shot [--out path]      screenshot the window
    tree [--map]           screenshot + OCR; --map names the builder of each text
    find-text <text>       visible positions of a text, as --point x,y
    click (--id|--text|--point)   click, then report what changed
    type <text> [--enter]  paste text into the focused field
    key <name>             escape, return, tab, up, down, ...
    scroll <up|down>       scroll at a target or the window center`;

export function parseArgs(argv: string[]): Flags {
  const flags: Flags = { _: [] };
  for (let at = 0; at < argv.length; at++) {
    const arg = argv[at];
    if (!arg.startsWith("--")) {
      (flags._ as string[]).push(arg);
      continue;
    }
    const key = arg.slice(2);
    const next = argv[at + 1];
    if (next === undefined || next.startsWith("--")) {
      flags[key] = true;
    } else {
      flags[key] = next;
      at++;
    }
  }
  return flags;
}

let cached: Promise<LinkedIndex> | null = null;
export async function getIndex(): Promise<LinkedIndex> {
  if (!cached) cached = buildIndex(ROOT);
  return cached;
}

export const oneLine = (text: unknown, width = 96): string =>
  String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, width);
export const quoted = (values: (string | undefined)[]): string =>
  values
    .filter(Boolean)
    .map((value) => `"${value}"`)
    .join(", ");
const unique = <T>(values: T[]): T[] => [...new Set(values)];
const emit = (value: unknown, json: boolean): void =>
  console.log(json ? JSON.stringify(value, null, 2) : value);

export function componentLine(item: Component): string {
  const bits = [`${item.file}:${item.line}`, item.name.padEnd(34), `[${item.kind}]`];
  if (item.ids?.length) bits.push(`id ${item.ids.join(",")}`);
  if (item.labels?.length) bits.push(quoted(item.labels));
  if (item.events?.length) bits.push(`events ${item.events.join(",")}`);
  if (item.description) bits.push(`— ${oneLine(item.description, 70)}`);
  return bits.join("  ");
}

const CANONICAL_SOURCE_DIRS = [
  "src/declarative-ui",
  "src/composables",
  "src/services",
  "src/config",
];

function canonicalSourceFiles(root: string): string[] {
  return CANONICAL_SOURCE_DIRS.flatMap((dir) =>
    readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
      .filter((entry) => entry.endsWith(".ts"))
      .map((entry) => `${dir}/${entry}`),
  );
}

export function knownSources(indexed: Indexed): string[] {
  const modFiles = Object.values(indexed.mods).flatMap((mod) => mod.files ?? []);
  const sharedSources = indexed.shared.map((helper: { source: string }) => helper.source);
  return [...new Set([...canonicalSourceFiles(indexed.root), ...modFiles, ...sharedSources])];
}

export function references(indexed: Indexed, needle: string, limit = 12): string[] {
  if (!needle) return [];
  const hits: string[] = [];
  for (const file of knownSources(indexed)) {
    let text: string;
    try {
      text = readFileSync(join(indexed.root, file), "utf8");
    } catch {
      continue;
    }
    text.split(/\r?\n/).forEach((line, at) => {
      if (line.includes(needle)) hits.push(`${file}:${at + 1}`);
    });
    if (hits.length >= limit) break;
  }
  return hits.slice(0, limit);
}

function sourceFileFor(indexed: Indexed, term: string): string | undefined {
  const sources = knownSources(indexed).filter((file) => file.startsWith("src/"));
  if (indexed.sourceRelations.imports[term]) return term;
  const pathMatch = sources.find((file) => file === term || file.endsWith(`/${term}`));
  if (pathMatch) return pathMatch;
  const entity = findEntity(indexed, term);
  if (entity?.file) return entity.file;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const declaration = new RegExp(
    `\\bexport\\s+(?:default\\s+)?(?:async\\s+)?(?:function|class|const|let|var|interface|type|enum)\\s+${escaped}\\b`,
  );
  for (const file of sources) {
    if (declaration.test(readFileSync(join(indexed.root, file), "utf8"))) return file;
  }
  return undefined;
}

function sourceClosure(indexed: Indexed, entry: string): Set<string> {
  const found = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (found.has(file)) continue;
    found.add(file);
    queue.push(...(indexed.sourceRelations.imports[file] ?? []));
  }
  return found;
}

export function sourceImpact(indexed: Indexed, term: string) {
  const file = sourceFileFor(indexed, term);
  if (!file) return null;
  const closure = sourceClosure(indexed, file);
  const configFiles = [...closure].filter((path) => path.startsWith("src/config/"));
  const configs = readConfigIndex(indexed.root)
    .filter((entry) => configFiles.includes(entry.file))
    .map((entry) => `${entry.name} (${entry.file}:${entry.line})`);
  const components = indexed.components.filter((item) => item.file === file);
  return {
    file,
    owners: indexed.sourceRelations.owners[file] ?? [],
    imports: indexed.sourceRelations.imports[file] ?? [],
    dependents: indexed.sourceRelations.dependents[file] ?? [],
    tests: indexed.sourceRelations.tests[file] ?? [],
    ids: unique(components.flatMap((item) => item.ids)),
    events: unique(components.flatMap((item) => item.events ?? [])),
    config: configs,
    delivery: indexed.sourceRelations.delivery[file] ?? [],
    unresolved: indexed.sourceRelations.unresolved[file] ?? [],
  };
}

function printSourceWhere(
  term: string,
  source: NonNullable<ReturnType<typeof sourceImpact>>,
  json: boolean,
): void {
  if (json) return emit(source, true);
  console.log(`${term} → ${source.file}`);
  if (source.owners.length) console.log(`  owner:   ${source.owners.join(", ")}`);
  if (source.tests.length) console.log(`  tests:   ${source.tests.join(", ")}`);
  if (source.delivery.length) console.log(`  delivery: ${source.delivery.join(", ")}`);
}

export function cmdImpact(indexed: Indexed, flags: Flags): void {
  const term = (flags._ as string[]).join(" ");
  if (!term) throw new Error("impact needs a source path or exported symbol");
  const result = sourceImpact(indexed, term);
  if (!result) return console.log(`no source match for "${term}".`);
  if (flags.json) return emit(result, true);
  console.log(`${term} → ${result.file}`);
  for (const [label, rows] of Object.entries(result).slice(1))
    if (Array.isArray(rows) && rows.length) console.log(`  ${label}: ${rows.join(", ")}`);
}

function consumerMods(indexed: LinkedIndex, file: string | undefined): string[] {
  if (!file) return [];
  return [...new Set((indexed.consumers[file] ?? []).map((link) => link.mod))];
}

export function cmdFind(indexed: LinkedIndex, flags: Flags): void {
  const term = (flags._ as string[]).join(" ");
  if (!term) throw new Error("find needs a term, for example: find toggle");
  const hits = searchIndex(indexed, term, Number(flags.limit ?? 25));
  if (flags.json) return emit(hits, true);
  if (!hits.length)
    return console.log(
      'nothing matches "' + term + '". Try: find list, find dialog, find <mod name>.',
    );
  for (const hit of hits) {
    if (hit.type === "mod") {
      let where = `mods/${hit.mod}`;
      if (hit.mod === "shared") where = "shared canonical source";
      else if (hit.file?.startsWith("src/")) where = hit.file;
      console.log(`${where}  mod  — ${oneLine(hit.description)}`);
    } else {
      const mods = consumerMods(indexed, hit.file);
      const consumed = mods.length ? `  consumed by ${mods.join(", ")}` : "";
      console.log(componentLine(hit as unknown as Component) + consumed);
    }
  }
}

type Found = NonNullable<ReturnType<typeof findEntity>>;

interface Builder {
  name?: string;
  file: string;
  line: number;
}

interface WhereReport {
  owner?: string;
  declared?: UiIdDeclaration;
  source?: Builder;
  consumers: DeclarationLink[];
  tests: string[];
}

function enclosingComponent(
  indexed: LinkedIndex,
  file: string,
  line: number,
): Component | undefined {
  return indexed.components
    .filter((item) => item.file === file && item.line <= line && line < item.line + item.lines)
    .sort((a, b) => b.line - a.line)[0];
}

function builderOf(indexed: LinkedIndex, hit: Found): Builder | undefined {
  const prefix = hit.prefix;
  if (!prefix)
    return hit.file ? { name: hit.name, file: hit.file, line: hit.line ?? 0 } : undefined;
  const located = references(indexed, prefix.name, 8)
    .filter((site) => !site.startsWith(`${prefix.file}:`))
    .map((site): Builder => {
      const at = site.lastIndexOf(":");
      const file = site.slice(0, at);
      const line = Number(site.slice(at + 1));
      const enclosing = enclosingComponent(indexed, file, line);
      return { name: enclosing?.name, file, line: enclosing?.line ?? line };
    });
  return located.find((builder) => builder.name) ?? located[0];
}

function routeOf(link: DeclarationLink): string {
  return link.basis === "import" ? link.via.join(" > ") : "shared manifest";
}

function printNearest(indexed: LinkedIndex, term: string): void {
  const near = searchIndex(indexed, term, 5);
  if (!near.length) return console.log(`no match for "${term}".`);
  console.log(`no exact match for "${term}"; closest:`);
  for (const item of near) {
    if (item.type === "mod") console.log(`  mods/${item.mod}`);
    else console.log(`  ${componentLine(item as unknown as Component)}`);
  }
}

function whereUsedBy(indexed: LinkedIndex, hit: Found): string[] {
  const idVal = hit.id;
  const componentVal = (hit as { component?: string }).component;
  return [
    ...new Set(
      [hit.labels?.[0], ...(idVal ? uiIdNames(idVal) : []), idVal, hit.name, componentVal]
        .filter(Boolean)
        .flatMap((needle) => references(indexed, String(needle), 4)),
    ),
  ].slice(0, 12);
}

function whereReport(indexed: LinkedIndex, hit: Found): WhereReport {
  const declared = hit.prefix ?? (hit.id ? staticUiId(hit.id) : undefined);
  const source = builderOf(indexed, hit);
  const owner = hit.file?.startsWith("src/") ? mirroredTests(indexed, hit) : undefined;
  const needles = declared ? [declared.value, declared.name] : [];
  return {
    owner: owner?.owner,
    declared,
    source,
    consumers: source ? (indexed.consumers[source.file] ?? []) : [],
    tests: [
      ...new Set([...(owner?.tests ?? []), ...relatedTests(indexed.root, source?.file, needles)]),
    ],
  };
}

export function cmdWhere(indexed: LinkedIndex, flags: Flags): void {
  const term = (flags._ as string[]).join(" ");
  if (!term) throw new Error("where needs an id, label or component name");
  const hit = findEntity(indexed, term);
  if (!hit) {
    const source = sourceImpact(indexed, term);
    if (source) return printSourceWhere(term, source, Boolean(flags.json));
    return printNearest(indexed, term);
  }
  const used = whereUsedBy(indexed, hit);
  const report = whereReport(indexed, hit);
  if (flags.json) return emit({ ...hit, references: used, ...report }, true);
  printWhere(hit, used, report);
}

function mirroredTests(indexed: LinkedIndex, hit: { file?: string; mod?: string }) {
  const directory = `src/test/${hit.file!.replace(/^src\//, "").replace(/\/[^/]+$/, "")}/`;
  const mod = hit.mod && hit.mod !== "shared" ? indexed.mods[hit.mod] : undefined;
  const tests = (mod?.tests ?? []).filter((test) => test.startsWith(directory));
  return { owner: mod || hit.mod === "shared" ? hit.mod : undefined, tests };
}

function identityLines(hit: Found, report: WhereReport): string[] {
  const declared = report.declared;
  return [
    hit.label && `  label:   ${hit.label}`,
    hit.role && `  role:    ${hit.role}`,
    declared && `  canonical: ${declared.name}  ${declared.file}:${declared.line}`,
    hit.identity !== undefined && `  identity:  ${hit.identity} (runtime value; not in source)`,
  ].filter((line): line is string => Boolean(line));
}

function sourceText(source: Builder | undefined): string {
  if (!source) return "unresolved (no builder found in src)";
  return `${source.file}:${source.line}${source.name ? `  in ${source.name}` : ""}`;
}

function consumerLines(consumers: DeclarationLink[]): string[] {
  if (!consumers.length)
    return [
      "  consumer: unresolved (no build entry imports this source and no shared manifest delivers it)",
    ];
  return consumers.map((link) => `  consumer: ${link.mod}  ${link.output}  via ${routeOf(link)}`);
}

export function printWhere(hit: Found, used: string[], report: WhereReport): void {
  const lines = [
    `${hit.type}: ${hit.id ?? hit.name}`,
    ...identityLines(hit, report),
    `  source:  ${sourceText(report.source)}`,
  ];
  if (hit.events?.length) lines.push(`  events:  ${hit.events.join(", ")}`);
  if (hit.description) lines.push(`  purpose: ${oneLine(hit.description, 160)}`);
  if (report.owner) lines.push(`  owner:   ${report.owner}`);
  lines.push(...consumerLines(report.consumers));
  if (report.tests.length) lines.push(`  tests:   ${report.tests.join(", ")}`);
  if (used.length) lines.push(`  used by: ${used.join(", ")}`);
  for (const line of lines) console.log(line);
}

export function cmdMod(indexed: Indexed, flags: Flags): void {
  const name = (flags._ as string[])[0];
  const mod = indexed.mods[name];
  if (!mod) return console.log(`unknown mod "${name}". Run: vp run discovery find <term>`);
  if (flags.json) return emit(mod, true);
  const extras = [
    [
      "pages",
      mod.pageNodes?.length
        ? `${mod.pageNodes.join(", ")}   (vp run discovery open ${mod.pageNodes[0]})`
        : "",
    ],
    ["tests", (mod.tests ?? []).join(", ")],
    ["shared", (mod.shared ?? []).join(", ")],
    ["next", (mod.next ?? []).join(", ")],
  ].filter(([, value]) => value);
  const lines = [
    `${name}${mod.area ? `  (${mod.area})` : ""}`,
    mod.description,
    `  files:   ${(mod.files ?? []).length}`,
    ...extras.map(([label, value]) => `  ${label}${" ".repeat(7 - label.length)}${value}`),
    `  -> vp run discovery outline ${name}`,
  ].filter(Boolean);
  console.log(lines.join("\n"));
}

export function cmdOutline(indexed: LinkedIndex, flags: Flags): void {
  const name = (flags._ as string[])[0];
  if (!indexed.mods[name]) return console.log(`unknown mod "${name}".`);
  const grouped = outline(indexed, name);
  const mod = indexed.mods[name];
  console.log(`${name} — ${oneLine(mod.description, 120)}`);
  const entry = canonicalModEntry(indexed.root, mod);
  if (entry) console.log(`entry: ${entry.source} -> ${entry.output}`);
  for (const [file, items] of Object.entries(grouped)) {
    const link = items.some((item) => item.mod === name)
      ? undefined
      : consumerLink(indexed, file, name);
    console.log(`\n${file}${link ? `  consumed via ${routeOf(link)}` : ""}`);
    for (const item of items) {
      const bits = [`  L${String(item.line).padEnd(5)}`, item.name.padEnd(38), item.kind.padEnd(7)];
      if (item.ids.length) bits.push(`id ${item.ids.join(",")}`);
      if (item.labels.length) bits.push(quoted(item.labels.slice(0, 2)));
      console.log(bits.join(" "));
    }
  }
}

export function cmdPages(indexed: Indexed, flags: Flags): void {
  if (flags.json) return emit(indexed.pages, true);
  for (const page of indexed.pages) {
    const open = page.stack ? `vp run discovery open ${page.node}` : `mod ${page.mod}`;
    console.log(
      `${page.layout}  ${String(page.node).padEnd(16)} ${(page.mod ?? "(native)").padEnd(30)} ${open}`,
    );
  }
}

export function cmdAudit(indexed: Indexed, flags: Flags): void {
  const report = audit(indexed);
  if (flags.json) return emit(report, true);
  const percent = report.interactive
    ? Math.round((report.missingIds.length / report.interactive) * 100)
    : 0;
  console.log(
    `interactive builders: ${report.interactive}  without a stable id: ${report.missingIds.length} (${percent}%)`,
  );
  console.log(`literal ids reused on more than one builder: ${report.duplicateIds.length}`);
  for (const duplicate of report.duplicateIds.slice(0, 5))
    console.log(`  ${duplicate.id}: ${duplicate.first} and ${duplicate.second}`);
  const byMod: Record<string, number> = {};
  for (const item of report.missingIds) byMod[item.mod] = (byMod[item.mod] ?? 0) + 1;
  for (const [mod, count] of Object.entries(byMod).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  )) {
    console.log(`  ${mod.padEnd(32)} ${count}`);
  }
  console.log(
    'Add .id("<mod>-<name>") and .accessibility_label("<what it does>") to a control before writing a new one.',
  );
}

function cmdStatus(flags: Flags): void {
  const status = live.appStatus();
  if (flags.json) return emit(status, true);
  console.log(
    `layout=${status.layout} space=${status.space} tab=${status.tab} agent=${status.agent ?? "-"}`,
  );
  console.log(`overlays=${(status.overlays ?? []).length} errors=${(status.errors ?? []).length}`);
  for (const error of status.errors ?? []) console.log(`  ! ${error}`);
}

export function resolvePage(indexed: Indexed, term: string): Page | undefined {
  const query = String(term).toLowerCase();
  return (
    indexed.pages.find((page) => page.node?.toLowerCase() === query) ??
    indexed.pages.find((page) => page.mod?.toLowerCase() === query) ??
    indexed.pages.find(
      (page) => page.node?.toLowerCase().includes(query) || page.mod?.toLowerCase().includes(query),
    )
  );
}

export function openResult(page: Page | undefined, term: string) {
  if (!page) return live.appDo(["mod.open", "--name", term]);
  if (page.stack) return live.appDo(["layout.select", "--stack", page.stack, "--child", page.node]);
  if (!page.mod) throw new Error(`${page.node} is not inside a stack and has no mod`);
  return live.appDo(["mod.open", "--name", page.mod]);
}

export function cmdOpen(indexed: Indexed, flags: Flags): void {
  const term = (flags._ as string[])[0];
  if (!term) throw new Error("open needs a page node or mod name; see: vp run discovery pages");
  const page = resolvePage(indexed, term);
  const result = openResult(page, term);
  if (flags.json) return emit({ page: page ?? null, result }, true);
  console.log(page ? `opened ${page.node} (${page.mod ?? "native"})` : `opened mod ${term}`);
  emit(result, false);
}

export function shotPath(flags: Flags): string {
  const out = flags.out ? resolve(String(flags.out)) : join(ARTIFACTS, "latest.png");
  mkdirSync(join(out, ".."), { recursive: true });
  return out;
}

export function cmdShot(flags: Flags): void {
  const path = shotPath(flags);
  live.capture(path);
  live.assertShotMatchesWindow(live.appPid(), path);
  const [width, height] = live.imageSize(path);
  if (flags.json) return emit({ shot: path, width, height }, true);
  console.log(`${path}  ${width}x${height}`);
}

export function currentRows(flags: Flags) {
  const path = shotPath(flags);
  live.capture(path);
  live.assertShotMatchesWindow(live.appPid(), path);
  return { path, rows: live.ocr(path) };
}

export function formatTag(row: { components: { id: string | null; name: string }[] }): string {
  if (!row.components.length) return "";
  return `  <- ${row.components.map((item) => item.id ?? item.name).join(", ")}`;
}

export function cmdTree(indexed: Indexed, flags: Flags): void {
  const { path, rows } = currentRows(flags);
  const map = flags.map ? textMap(indexed) : null;
  const annotate = (row: OcrRow) =>
    (map?.get(live.normalize(row.text)) ?? []).map((item: Component) => ({
      id: item.ids[0] ?? null,
      name: item.name,
      file: item.file,
      line: item.line,
    }));
  const ordered = live
    .readingOrder(rows)
    .map((row: OcrRow) => ({ ...row, components: annotate(row) }));
  let status: { layout?: string; space?: string; tab?: string; overlays?: unknown[] } | null = null;
  try {
    status = live.appStatus();
  } catch {}
  if (flags.json) return emit({ shot: path, layout: status?.layout ?? null, rows: ordered }, true);
  if (status)
    console.log(
      `# ${status.layout ?? "?"} space=${status.space ?? "?"} tab=${status.tab ?? "?"} overlays=${(status.overlays ?? []).length}`,
    );
  for (const row of ordered) {
    console.log(`${row.y.toFixed(3)}  x=${row.x.toFixed(3)}  ${row.text}${formatTag(row)}`);
  }
}

export async function rowsWithText(text: string, flags: Flags) {
  const path = shotPath(flags);
  let rows: OcrRow[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    live.capture(path);
    live.assertShotMatchesWindow(live.appPid(), path);
    rows = live.ocr(path);
    if (live.matchWords(rows, text).length) break;
    await live.waitForChange(180);
  }
  return { path, rows, matches: live.matchWords(rows, text) };
}

export async function cmdFindText(flags: Flags): Promise<void> {
  const text = (flags._ as string[]).join(" ");
  if (!text) throw new Error("find-text needs text");
  const found = await rowsWithText(text, flags);
  const matches = found.matches.map(
    (row: { text: string; x: number; y: number; confidence: number }) => ({
      text: row.text,
      point: live.pointOf(row),
      confidence: row.confidence,
    }),
  );
  if (flags.json) return emit({ shot: found.path, matches }, true);
  if (!matches.length) return console.log(`"${text}" is not visible. Run: vp run discovery tree`);
  for (const match of matches)
    console.log(
      `${match.point[0].toFixed(3)},${match.point[1].toFixed(3)}  "${match.text}"  (${String(match.confidence).padEnd(4)})`,
    );
}

export function targetText(indexed: Indexed, flags: Flags): string | null {
  if (flags.text) return String(flags.text);
  if (!flags.id) return null;
  const entry = (indexed as Indexed & { ids: Record<string, { id: string; label: string }> }).ids[
    flags.id as string
  ];
  if (!entry) throw new Error(`unknown id "${flags.id}"; run: vp run discovery find ${flags.id}`);
  if (!entry.label || entry.label.includes("${"))
    throw new Error(`id ${flags.id} has no fixed accessible label; use --text`);
  return entry.label;
}

export async function driveClick(indexed: Indexed, flags: Flags): Promise<unknown> {
  const pid = live.appPid();
  const bounds = live.windowBounds(pid);
  const before = join(ARTIFACTS, "before.png");
  const after = join(ARTIFACTS, "after.png");
  let point: [number, number] | null = flags.point
    ? (String(flags.point).split(",").map(Number) as [number, number])
    : null;
  const label = point ? String(flags.point) : targetText(indexed, flags);
  if (!point && !label) throw new Error("click needs --id, --text or --point x,y");
  let rowsBefore: OcrRow[] = [];
  if (point) {
    live.capture(before);
    rowsBefore = live.ocr(before);
  } else {
    const found = await rowsWithText(String(label), { out: before });
    const word = live.pickWord(found.matches, flags.occurrence as string | undefined);
    if (!word) throw new Error(`"${label}" is not visible. Run: vp run discovery tree`);
    point = live.pointOf(word);
    rowsBefore = found.rows;
  }
  if (!point) throw new Error("unexpected: click point is null");
  if (flags["dry-run"]) return console.log(`would click ${point[0]},${point[1]} (${label})`);
  const pixels = live.clickPoint(pid, point, bounds);
  await live.waitForChange();
  live.capture(after);
  const rowsAfter = live.ocr(after);
  return { before, after, point, pixels, label, ...live.textDiff(rowsBefore, rowsAfter) };
}

export async function cmdClick(indexed: Indexed, flags: Flags): Promise<void> {
  const result = await driveClick(indexed, flags);
  if (!result) return;
  if (flags.json) return emit(result, true);
  const r = result as {
    label: string;
    point: [number, number];
    before: string;
    after: string;
    added: string[];
    removed: string[];
  };
  console.log(`clicked ${r.label} at ${r.point[0].toFixed(3)},${r.point[1].toFixed(3)}`);
  console.log(`  before: ${r.before}`);
  console.log(`  after:  ${r.after}`);
  console.log(`  changed text: +${r.added.length} -${r.removed.length}`);
  for (const text of r.added) console.log(`    + ${text}`);
  for (const text of r.removed) console.log(`    - ${text}`);
}

export function cmdType(flags: Flags): void {
  const text = (flags._ as string[]).join(" ");
  if (!text) throw new Error("type needs text");
  live.paste(live.appPid(), text);
  if (flags.enter) live.pressKey(live.appPid(), "return");
  console.log(`typed ${text.length} characters${flags.enter ? " and pressed return" : ""}`);
}

export function cmdKey(flags: Flags): void {
  const key = (flags._ as string[])[0];
  if (!key) throw new Error("key needs a name, for example: key escape");
  if (key === KEYBOARD__ESCAPE_KEY) {
    let overlays = 0;
    try {
      overlays = (live.appStatus().overlays ?? []).length;
    } catch {}
    if (overlays) {
      live.appDo(["overlay.close"]);
      console.log(`closed ${overlays} overlay with herdr-app do overlay.close`);
      return;
    }
  }
  console.log(live.pressKey(live.appPid(), key));
}

export async function cmdScroll(indexed: Indexed, flags: Flags): Promise<void> {
  const direction = ((flags._ as string[])[0] ?? "down") as "up" | "down";
  if (!["up", "down"].includes(direction)) throw new Error("scroll needs up or down");
  const pid = live.appPid();
  const bounds = live.windowBounds(pid);
  let point: [number, number] = flags.point
    ? (String(flags.point).split(",").map(Number) as [number, number])
    : [0.5, 0.5];
  if (flags.text) {
    const word = live.pickWord(
      (await rowsWithText(String(flags.text), { out: join(ARTIFACTS, "scroll.png") })).matches,
      flags.occurrence as string | undefined,
    );
    if (!word) throw new Error(`"${flags.text}" is not visible`);
    point = live.pointOf(word as { x: number; y: number });
  }
  const amount = Number(flags.amount ?? 400) * (direction === "down" ? -1 : 1);
  live.scrollPoint(pid, point, bounds, amount);
  console.log(`scrolled ${direction} at ${point[0]},${point[1]}`);
}

function printConfigAudit(
  entries: ReturnType<typeof readConfigIndex>,
  operation: string,
  flags: Flags,
): void {
  const violations = auditConfig(entries);
  if (flags.json) emit(violations, true);
  else for (const violation of violations) console.log(violation);
  if (operation === "validate" && violations.length)
    throw new Error(`${violations.length} config naming/category violations`);
}

function printConfigMatches(
  entries: ReturnType<typeof readConfigIndex>,
  operation: string,
  terms: string[],
  flags: Flags,
): void {
  if (!["list", "find", "where"].includes(operation))
    throw new Error("config needs list, find, where, audit or validate");
  const term = terms.join(" ");
  if (operation !== "list" && !term) throw new Error("config find/where needs a term");
  const matches = operation === "list" ? entries : findConfig(entries, term, operation === "where");
  if (flags.json) return emit(matches, true);
  for (const entry of matches) console.log(`${entry.file}:${entry.line}  ${entry.name}`);
}

export function cmdConfig(root: string, flags: Flags): void {
  const [operation = "list", ...terms] = flags._ ?? [];
  const entries = readConfigIndex(root);
  if (operation === "audit" || operation === "validate")
    return printConfigAudit(entries, operation, flags);
  printConfigMatches(entries, operation, terms, flags);
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  const flags = parseArgs(rest);
  if (!command || command === "help" || command === "--help") return console.log(USAGE);
  if (command === "config") return cmdConfig(ROOT, flags);
  if (command === "preview") {
    if (rest.length) throw new Error(`preview takes no arguments\n\n${USAGE}`);
    const { generatePreview, previewSummary } = await import("../preview/ui-preview.js");
    console.log(previewSummary(await generatePreview(ROOT)));
    process.exit(0);
  }
  const indexed = await getIndex();
  const local: Record<string, () => void | Promise<void>> = {
    find: () => cmdFind(indexed, flags),
    where: () => cmdWhere(indexed, flags),
    impact: () => cmdImpact(indexed, flags),
    outline: () => cmdOutline(indexed, flags),
    mod: () => cmdMod(indexed, flags),
    pages: () => cmdPages(indexed, flags),
    audit: () => cmdAudit(indexed, flags),
    status: () => cmdStatus(flags),
    open: () => cmdOpen(indexed, flags),
    shot: () => cmdShot(flags),
    tree: () => cmdTree(indexed, flags),
    "find-text": () => cmdFindText(flags),
    click: () => cmdClick(indexed, flags),
    type: () => cmdType(flags),
    key: () => cmdKey(flags),
    scroll: () => cmdScroll(indexed, flags),
    index: () =>
      flags.out
        ? writeFileSync(String(flags.out), JSON.stringify(indexed, null, 2))
        : console.log(
            `${Object.keys(indexed.mods).length} mods, ${indexed.components.length} components, ${Object.keys(indexed.ids).length} ids, ${indexed.pages.length} pages`,
          ),
  };
  if (!local[command]) throw new Error(`unknown command "${command}"\n\n${USAGE}`);
  await local[command]();
}

if (import.meta.main) {
  main().catch((error: Error) => {
    console.error(`ui: ${error.message}`);
    process.exit(1);
  });
}
