import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseSync } from "vite-plus";
import { expect, test } from "vite-plus/test";
import {
  lowerStyle,
  type StyleReader,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/style-lowering";
import { node, type Recorder } from "@/test/support/recording";
import type { Style } from "@/app/runtime/style-properties";
import { applyStyle, resolveStyles, type AnyStyles } from "@/app/runtime/styles";

const ROOT = process.cwd();
const MAX_FULL_SELECTIONS = 64;

type StylesCase = {
  exportName: string;
  styles: AnyStyles;
  selections: readonly Record<string, string>[];
};

type FileCase = {
  file: string;
  stylesList: readonly StylesCase[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStyles(value: unknown): value is AnyStyles {
  if (!isRecord(value)) return false;
  if (typeof value.name !== "string") return false;
  return isRecord(value.slots);
}

function collectStyleFiles(dir: string): string[] {
  const found: string[] = [];
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...collectStyleFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".styles.ts")) found.push(full);
  }
  return found;
}

function fullSelections(
  groups: readonly (readonly [string, readonly string[]])[],
): Record<string, string>[] {
  let selections: Record<string, string>[] = [{}];
  for (const [group, options] of groups) {
    selections = selections.flatMap((prefix) =>
      options.map((option) => ({ ...prefix, [group]: option })),
    );
  }
  return selections;
}

function coveringSelections(
  groups: readonly (readonly [string, readonly string[]])[],
  base: Record<string, string>,
): Record<string, string>[] {
  const selections: Record<string, string>[] = [base];
  for (const [group, options] of groups) {
    for (const option of options) selections.push({ ...base, [group]: option });
  }
  return [
    ...new Map(selections.map((selection) => [JSON.stringify(selection), selection])).values(),
  ];
}

function selectionsFor(styles: AnyStyles): Record<string, string>[] {
  const groups = Object.entries(styles.variants ?? {})
    .map(([group, table]) => [group, Object.keys(table)] as const)
    .filter(([, options]) => options.length > 0);
  if (groups.length === 0) return [{}];
  const product = groups.reduce((size, [, options]) => size * options.length, 1);
  if (product <= MAX_FULL_SELECTIONS) return fullSelections(groups);
  const defaults = styles.defaultVariants ?? {};
  const base: Record<string, string> = {};
  for (const [group, options] of groups) {
    const fallback = defaults[group];
    base[group] = fallback !== undefined && options.includes(fallback) ? fallback : options[0];
  }
  return coveringSelections(groups, base);
}

const STYLE_FILES = collectStyleFiles(join(ROOT, "src/app")).map((full) =>
  relative(ROOT, full).split(sep).join("/"),
);

const FILE_CASES: FileCase[] = [];
for (const file of STYLE_FILES) {
  const loaded = (await import(pathToFileURL(join(ROOT, file)).href)) as Record<string, unknown>;
  const stylesList: StylesCase[] = [];
  for (const [exportName, value] of Object.entries(loaded)) {
    if (!isStyles(value)) continue;
    stylesList.push({ exportName, styles: value, selections: selectionsFor(value) });
  }
  FILE_CASES.push({ file, stylesList });
}

function themeValue(): Record<string, string> {
  return new Proxy<Record<string, string>>(
    {},
    {
      get: (_target, property) => String(property),
    },
  );
}

function expressionOf(file: string, code: string): unknown {
  const parsed = parseSync(file, code, { lang: "tsx", sourceType: "module" });
  const expressions: unknown[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    if (typeof value !== "object" || value === null) return;
    const current = value as Record<string, unknown>;
    if (current.type === "JSXAttribute" && (current.name as { name: string }).name === "style")
      expressions.push((current.value as { expression: unknown }).expression);
    for (const [key, child] of Object.entries(current)) if (key !== "loc") walk(child);
  };
  walk(parsed.program);
  if (expressions.length !== 1)
    throw new Error(`expected one style expression in ${file}, found ${expressions.length}`);
  return expressions[0];
}

function styleReader(): StyleReader {
  const cache = new Map<string, string>();
  return (candidate) => {
    const cached = cache.get(candidate);
    if (cached !== undefined) return { file: candidate, code: cached };
    let code: string;
    try {
      code = readFileSync(join(ROOT, candidate), "utf8");
    } catch {
      return undefined;
    }
    cache.set(candidate, code);
    return { file: candidate, code };
  };
}

function importPathOf(file: string): string {
  return `@/${file.slice("src/".length).replace(/\.tsx?$/, "")}`;
}

function consumerFileOf(file: string): string {
  return `${file.split("/").slice(0, -1).join("/")}/__style-lowering-consumer__.tsx`;
}

function sourceCodeOf(
  fileCase: FileCase,
  stylesCase: StylesCase,
  selection: Record<string, string>,
  slot: string,
): string {
  const selectionText = Object.entries(selection)
    .map(([group, option]) => `${group}: ${JSON.stringify(option)}`)
    .join(", ");
  return [
    `import { ${stylesCase.exportName} } from ${JSON.stringify(importPathOf(fileCase.file))};`,
    `import { resolveStyles } from "@/app/runtime/styles";`,
    `const s = resolveStyles(${stylesCase.exportName}, { ${selectionText} });`,
    `const el = <div style={s.${slot}} />;`,
  ].join("\n");
}

function checkSlot(
  fileCase: FileCase,
  stylesCase: StylesCase,
  selection: Record<string, string>,
  slot: string,
  read: StyleReader,
): void {
  const context = `${fileCase.file} ${stylesCase.exportName}.${slot} ${JSON.stringify(selection)}`;
  const consumerFile = consumerFileOf(fileCase.file);
  const code = sourceCodeOf(fileCase, stylesCase, selection, slot);
  const lowered = lowerStyle({ file: consumerFile, code, read }, expressionOf(consumerFile, code));
  if (!("chain" in lowered))
    throw new Error(`${context}: expected a lowered chain, got ${JSON.stringify(lowered)}`);
  const runChain = new Function("el", "__theme", `return el${lowered.chain}`) as (
    el: Recorder,
    theme: Record<string, string>,
  ) => Recorder;
  const loweredResult = runChain(node("el", []), themeValue());
  const resolved = resolveStyles(stylesCase.styles, selection)[slot];
  const appliedResult = applyStyle(node("el", []) as never, resolved as Style, themeValue());
  expect((loweredResult as Recorder).__node, context).toEqual(
    (appliedResult as unknown as Recorder).__node,
  );
}

test("discovers at least one real stylesheet per discovered file", () => {
  expect(FILE_CASES.length).toBeGreaterThan(0);
  for (const fileCase of FILE_CASES) {
    expect(fileCase.stylesList.length, fileCase.file).toBeGreaterThan(0);
    for (const stylesCase of fileCase.stylesList) {
      expect(
        Object.keys(stylesCase.styles.slots).length,
        `${fileCase.file} ${stylesCase.exportName}`,
      ).toBeGreaterThan(0);
      expect(
        stylesCase.selections.length,
        `${fileCase.file} ${stylesCase.exportName}`,
      ).toBeGreaterThan(0);
    }
  }
});

test.concurrent.for(FILE_CASES)("$file lowered chains match applyStyle", (fileCase) => {
  const read = styleReader();
  for (const stylesCase of fileCase.stylesList) {
    for (const slot of Object.keys(stylesCase.styles.slots)) {
      for (const selection of stylesCase.selections) {
        checkSlot(fileCase, stylesCase, selection, slot, read);
      }
    }
  }
});
