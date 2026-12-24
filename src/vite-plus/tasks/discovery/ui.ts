import { readCoreRole } from "@/settings/definitions/core-mod-roles";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Component, Indexed } from "@/types/herdr/ui-tooling";
import {
  buildIndex,
  findEntity,
  searchIndex,
  audit,
  outline,
  uiIdNames,
  canonicalModEntry,
  consumerLink,
  relatedTests,
  staticUiId,
  type DeclarationLink,
  type LinkedIndex,
  type UiIdDeclaration,
} from "@/vite-plus/tasks/discovery/ui-index";
import { readConfigIndex, findConfig, auditConfig } from "@/vite-plus/tasks/discovery/config-index";
import {
  formatRecordingReport,
  linkRecordingSources,
  recordingReport,
} from "@/vite-plus/tasks/discovery/recording-report";

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

type Flags = { _?: string[]; [key: string]: string | boolean | string[] | undefined };

const USAGE = `usage: bun --tsconfig-override=tsconfig.layout.json src/vite-plus/tasks/discovery/ui.ts <command> [terms] [--json] [--out path]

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
    recording <path>       report a matching local debug/profiling recording
      [--kind view.render] [--role <mod-id>] [--symbol <src/file.tsx#Lx:Cy>]
      [--action <src/file.ts#function>] [--trace <trace-id>] [--json]
`;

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

export function knownSources(indexed: Indexed): string[] {
  const modFiles = Object.values(indexed.mods).flatMap((mod) => mod.files ?? []);
  const sharedSources = indexed.shared.map((helper: { source: string }) => helper.source);
  return [
    ...new Set([...Object.keys(indexed.sourceRelations.imports), ...modFiles, ...sharedSources]),
  ];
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

export function sourceImpact(indexed: Indexed, term: string) {
  const file = sourceFileFor(indexed, term);
  if (!file) return null;
  const configFiles = (indexed.sourceRelations.imports[file] ?? []).filter((path) =>
    path.startsWith("src/settings/"),
  );
  const source = readFileSync(join(indexed.root, file), "utf8");
  const configs = readConfigIndex(indexed.root)
    .filter((entry) => configFiles.includes(entry.file))
    .filter((entry) => new RegExp(`\\b${entry.name}\\b`).test(source))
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
  return {
    owner: hit.mod,
    tests: indexed.sourceRelations.tests[hit.file!] ?? [],
  };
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
  if (!mod)
    return console.log(
      `unknown mod "${name}". Run: bun --tsconfig-override=tsconfig.layout.json src/vite-plus/tasks/discovery/ui.ts find <term>`,
    );
  if (flags.json) return emit(mod, true);
  const extras = [
    [
      "pages",
      mod.pageNodes?.length
        ? `${mod.pageNodes.join(", ")}   (bun --tsconfig-override=tsconfig.layout.json src/vite-plus/tasks/discovery/ui.ts open ${mod.pageNodes[0]})`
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
    `  -> bun --tsconfig-override=tsconfig.layout.json src/vite-plus/tasks/discovery/ui.ts outline ${name}`,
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
    const role = readCoreRole(page.props);
    const owner = role ? `${page.mod} / ${role}` : (page.mod ?? "(native)");
    const open = page.stack
      ? `bun --tsconfig-override=tsconfig.layout.json src/vite-plus/tasks/discovery/ui.ts open ${page.node}`
      : `bun --tsconfig-override=tsconfig.layout.json src/vite-plus/tasks/discovery/ui.ts mod ${role ?? page.mod}`;
    console.log(`${page.layout}  ${String(page.node).padEnd(16)} ${owner.padEnd(42)} ${open}`);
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

export function cmdRecording(indexed: LinkedIndex, flags: Flags): void {
  const [path] = flags._ ?? [];
  if (!path) throw new Error("recording needs a JSON file path");
  const report = recordingReport(path, indexed.root, {
    kind: typeof flags.kind === "string" ? flags.kind : undefined,
    role: typeof flags.role === "string" ? flags.role : undefined,
    symbol: typeof flags.symbol === "string" ? flags.symbol : undefined,
    action: typeof flags.action === "string" ? flags.action : undefined,
    trace: typeof flags.trace === "string" ? flags.trace : undefined,
  });
  const linkedReport = linkRecordingSources(indexed, report);
  emit(flags.json ? linkedReport : formatRecordingReport(linkedReport), Boolean(flags.json));
}

export async function main(argv: string[]): Promise<number> {
  try {
    const [command, ...rest] = argv;
    const flags = parseArgs(rest);
    if (!command || command === "help" || command === "--help") {
      console.log(USAGE);
      return 0;
    }
    if (command === "config") {
      cmdConfig(ROOT, flags);
      return 0;
    }
    if (command === "recording") {
      const indexed = await getIndex();
      cmdRecording(indexed, flags);
      return 0;
    }
    if (!["find", "where", "impact", "outline", "mod", "pages", "audit", "index"].includes(command))
      throw new Error(`unknown command "${command}"\n\n${USAGE}`);
    const indexed = await getIndex();
    const local: Record<string, () => void | Promise<void>> = {
      find: () => cmdFind(indexed, flags),
      where: () => cmdWhere(indexed, flags),
      impact: () => cmdImpact(indexed, flags),
      outline: () => cmdOutline(indexed, flags),
      mod: () => cmdMod(indexed, flags),
      pages: () => cmdPages(indexed, flags),
      audit: () => cmdAudit(indexed, flags),
      index: () =>
        flags.out
          ? writeFileSync(String(flags.out), JSON.stringify(indexed, null, 2))
          : console.log(
              `${Object.keys(indexed.mods).length} mods, ${indexed.components.length} components, ${Object.keys(indexed.ids).length} ids, ${indexed.pages.length} pages`,
            ),
    };
    if (!local[command]) throw new Error(`unknown command "${command}"\n\n${USAGE}`);
    await local[command]();
    return 0;
  } catch (error) {
    console.error(`ui: ${(error as Error).message}`);
    return 1;
  }
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
