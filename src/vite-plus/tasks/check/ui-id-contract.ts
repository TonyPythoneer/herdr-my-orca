import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const definitionsDir = "src/settings/definitions/ui-ids/";
const definitionPattern = /export const ([^\s=]+)\s*=\s*([^;]+);/g;
const constantName = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*__[A-Z0-9]+(?:_[A-Z0-9]+)*_ID(?:_PREFIX)?$/;
const idValue = /^[a-z0-9]+(?:-[a-z0-9]+)*--[a-z0-9]+(?:-[a-z0-9]+)*$/;
const prefixValue = /^[a-z0-9]+(?:-[a-z0-9]+)*--[a-z0-9]+(?:-[a-z0-9]+)*-$/;
const genericSemanticNames =
  /--(?:items|element|elements|entry|entries|node|nodes|value|values|cell|cells|id|ids)-?$/;
const idArgument =
  /(?<callee>\.id|\b(?:Button|Link|Popover|HoverCard)\.new|\b(?:OButton|ODropdownMenu|OSelectMenu|renderMenuItem|OSelectMenuTrigger|OSelectMenuList|selectionScrollArea)(?:\.new)?|\bowner\.button|\bgatewayField|\b(?:this\.)?(?:selectionListItem|scrollArea)|\b(?:Settings)?ToggleSwitch)\(\s*(?<argument>"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)/g;
const importedIds = /import\s*\{([^}]*)\}\s*from\s*"([^"]*ui-ids\/[^"]*)"/g;
const scannedDirs = ["src/app/"];
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import type { ContractParseCache } from "@/vite-plus/tasks/check/architecture-contract";

export type ContractReport = {
  errors: string[];
  legacyValues: string[];
  hardcodedSites: string[];
  definitionCount: number;
};

type Owners = Map<string, string>;

function checkDefinition(
  path: string,
  name: string,
  initializer: string,
  owners: { name: Owners; value: Owners },
  report: ContractReport,
): void {
  report.definitionCount += 1;
  if (!constantName.test(name))
    report.errors.push(`${path}: constant name ${name} breaks COMPONENT__PROPERTY_ID`);
  if (owners.name.has(name))
    report.errors.push(`duplicate definition of ${name}: ${owners.name.get(name)} and ${path}`);
  owners.name.set(name, path);
  let value: unknown;
  try {
    value = JSON.parse(initializer.trim());
  } catch {
    report.errors.push(`${path}: ${name} must be a complete string literal`);
    return;
  }
  if (typeof value !== "string") {
    report.errors.push(`${path}: ${name} must be a complete string literal`);
    return;
  }
  if (owners.value.has(value))
    report.errors.push(`duplicate UI ID value "${value}": ${owners.value.get(value)} and ${path}`);
  owners.value.set(value, path);
  if (/--item(?:-|$)/.test(value))
    report.errors.push(`${path}: generic item semantic name is prohibited in UI ID ${name}`);
  else if (genericSemanticNames.test(value))
    report.errors.push(`${path}: generic semantic name is prohibited in UI ID ${name}`);
  const conforming = name.endsWith("_PREFIX") ? prefixValue.test(value) : idValue.test(value);
  if (!conforming) report.legacyValues.push(`${path}: ${name} = "${value}"`);
}

function checkImports(
  path: string,
  text: string,
  files: Map<string, string>,
  report: ContractReport,
): void {
  for (const [, specifiers, source] of text.matchAll(importedIds)) {
    const base = source.startsWith("@/")
      ? resolve(root, "src", source.slice(2))
      : resolve(root, path, "..", source);
    const moduleBase = base.replace(/\.js$/, "");
    const targetPaths = /\.tsx?$/.test(moduleBase)
      ? [moduleBase]
      : [`${moduleBase}.ts`, `${moduleBase}.tsx`];
    const targetRel = targetPaths
      .map((target) =>
        target
          .slice(root.length)
          .replace(/^[/\\]/, "")
          .split(sep)
          .join("/"),
      )
      .find((target) => files.has(target));
    const targetText = targetRel === undefined ? undefined : files.get(targetRel);
    if (targetText === undefined) {
      report.errors.push(`${path}: unresolved UI ID module ${source}`);
      continue;
    }
    const defined = new Set([...targetText.matchAll(definitionPattern)].map(([, name]) => name));
    for (const raw of specifiers.split(",")) {
      const specifier = raw.trim();
      if (!specifier) continue;
      const exported = specifier.split(/\s+as\s+/i)[0].trim();
      if (exported && !defined.has(exported))
        report.errors.push(`${path}: ${exported} is not defined in ${source}`);
    }
  }
}

function collectHardcodedSites(path: string, text: string, report: ContractReport): void {
  for (const match of text.matchAll(idArgument)) {
    const callee = match.groups?.callee;
    const argument = match.groups?.argument;
    if (!callee || !argument) continue;
    if (argument.startsWith("`")) {
      const literals = argument.slice(1, -1).split(/\$\{[^}]*\}/);
      if (literals.some((piece) => /[a-z]/.test(piece)))
        report.hardcodedSites.push(
          `${path}: ${callee}(${argument}${callee === ".id" || callee.endsWith(".new") ? ")" : ""}`,
        );
    } else {
      report.hardcodedSites.push(`${path}: ${callee}(${argument})`);
    }
  }
}

const genericScopeHelper = /\b(scopedId|createId|buildScopedId)\b/g;
const indexInterpolation =
  /\$\{[^}]*\b(?:i|j|k|n|idx|index|[A-Za-z_$][\w$]*Index|position|pos)\b[^}]*\}|\$\{[^}]*\.\s*(?:findIndex|indexOf)\s*\(/;
const leadingInterpolation =
  /(?:\.id|\b(?:Button|Link|Popover|HoverCard)\.new|\bOButton(?:\.new)?|\bowner\.button|\bgatewayField)\(\s*`\$\{\s*([^}]*)\}/g;
const canonicalPrefixName = /^[A-Z][A-Z0-9_]*_PREFIX$/;
const surfaceInjectedPrefixName = /^[a-z][A-Za-z0-9]*IdPrefix$/;

const prefixBranches = (expression: string): string[] => {
  const branchText = expression.includes("?")
    ? expression.slice(expression.indexOf("?") + 1)
    : expression;
  return branchText.split(":").map((branch) => branch.trim());
};

const isPrefixReference = (name: string): boolean =>
  canonicalPrefixName.test(name) || surfaceInjectedPrefixName.test(name);

function collectDynamicIdentityViolations(
  path: string,
  text: string,
  report: ContractReport,
): void {
  for (const [helper] of text.matchAll(genericScopeHelper))
    report.errors.push(`${path}: generic scope helper ${helper} is prohibited`);
  for (const match of text.matchAll(idArgument)) {
    const argument = match.groups?.argument;
    if (argument?.startsWith("`") && indexInterpolation.test(argument))
      report.errors.push(`${path}: index-based runtime UI identity ${match[0]}`);
  }
  for (const [, expression] of text.matchAll(leadingInterpolation)) {
    if (!prefixBranches(expression).every(isPrefixReference))
      report.errors.push(
        `${path}: dynamic UI identity does not start with a canonical *_PREFIX: ${expression.trim()}`,
      );
  }
}

const injectedBindingPattern = /\b([a-z][A-Za-z0-9]*IdPrefix)\s*:\s*([^;{}]*?),\n/g;
const injectedJsxBindingPattern = /\b([a-z][A-Za-z0-9]*IdPrefix)\s*=\s*\{([^}]*)\}/g;
const injectedVariablePattern = /\b(?:const|let|var)\s+([a-z][A-Za-z0-9]*IdPrefix)\s*=\s*([^;]+);/g;
const injectedUsePattern = /`\$\{\s*([a-z][A-Za-z0-9]*IdPrefix)\s*\}/g;

function checkInjectedPrefixes(
  bindings: [string, string, string][],
  uses: [string, string][],
  report: ContractReport,
): void {
  const bound = new Set<string>();
  for (const [path, name, expression] of bindings) {
    bound.add(name);
    for (const branch of prefixBranches(expression))
      if (!canonicalPrefixName.test(branch))
        report.errors.push(
          `${path}: injected prefix ${name} must be bound to canonical *_PREFIX values, found: ${branch}`,
        );
  }
  for (const [path, name] of uses)
    if (!bound.has(name))
      report.errors.push(
        `${path}: injected prefix ${name} is used but never bound to a canonical *_PREFIX`,
      );
}

function herdrScannedText(path: string, text: string, cache?: ContractParseCache): string {
  const cached = cache?.get(path);
  if (cached && cached.source === text) {
    if ("error" in cached) throw cached.error;
    return cached.script ?? "";
  }
  try {
    const script = parseHerdr(text, path).script?.content;
    cache?.set(path, { source: text, script });
    return script ?? "";
  } catch (error) {
    if (error instanceof HerdrCompileError) cache?.set(path, { source: text, error });
    throw error;
  }
}

function scannedTextOf(path: string, text: string, cache?: ContractParseCache): string | undefined {
  const isHerdr = path.startsWith("src/app/") && path.endsWith(".herdr");
  if (isHerdr) return herdrScannedText(path, text, cache);
  if (!scannedDirs.some((dir) => path.startsWith(dir)) || !/\.tsx?$/.test(path)) return undefined;
  return text;
}

export function checkContract(
  files: Map<string, string>,
  cache?: ContractParseCache,
): ContractReport {
  const report: ContractReport = {
    errors: [],
    legacyValues: [],
    hardcodedSites: [],
    definitionCount: 0,
  };
  const injectedBindings: [string, string, string][] = [];
  const injectedUses: [string, string][] = [];
  const owners = {
    name: new Map<string, string>() as Owners,
    value: new Map<string, string>() as Owners,
  };
  for (const [path, text] of files) {
    if (/\.test\.(?:ts|tsx|js|mjs)$/.test(path)) continue;
    if (path.startsWith(definitionsDir) && path.endsWith(".ts")) {
      for (const [, name, initializer] of text.matchAll(definitionPattern))
        checkDefinition(path, name, initializer, owners, report);
    }
    const scanned = scannedTextOf(path, text, cache);
    if (scanned === undefined) continue;
    checkImports(path, scanned, files, report);
    collectHardcodedSites(path, scanned, report);
    collectDynamicIdentityViolations(path, scanned, report);
    for (const [, name, expression] of scanned.matchAll(injectedBindingPattern))
      injectedBindings.push([path, name, expression]);
    for (const [, name, expression] of scanned.matchAll(injectedJsxBindingPattern))
      injectedBindings.push([path, name, expression]);
    for (const [, name, expression] of scanned.matchAll(injectedVariablePattern))
      injectedBindings.push([path, name, expression]);
    for (const [, name] of scanned.matchAll(injectedUsePattern)) injectedUses.push([path, name]);
  }
  checkInjectedPrefixes(injectedBindings, injectedUses, report);
  return report;
}

function loadFiles(): Map<string, string> {
  const tracked = execFileSync(
    "git",
    ["ls-files", "-co", "--exclude-standard", "-z", "--", "src"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\0")
    .filter((path) => path && existsSync(resolve(root, path)));
  return new Map(tracked.map((path) => [path, readFileSync(resolve(root, path), "utf8")]));
}

export function main(
  argv: string[],
  files?: Map<string, string>,
  cache?: ContractParseCache,
): number {
  const strict = argv.includes("--strict");
  const report = checkContract(files ?? loadFiles(), cache);
  for (const error of report.errors) console.error(`error: ${error}`);
  console.log(
    `ui-ids: ${report.definitionCount} definitions, ${report.errors.length} errors, ` +
      `${report.legacyValues.length} non-conforming values, ${report.hardcodedSites.length} hardcoded ID sites`,
  );
  if (argv.includes("--list")) {
    for (const value of report.legacyValues) console.log(`legacy value: ${value}`);
    for (const site of report.hardcodedSites) console.log(`hardcoded: ${site}`);
  }
  if (report.errors.length) return 1;
  if (strict && (report.legacyValues.length || report.hardcodedSites.length)) return 1;
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exitCode = main(process.argv.slice(2));
}
