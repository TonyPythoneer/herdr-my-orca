import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseOxc, type OxcNode } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import { compileLayout } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/layout";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import {
  composeLayout,
  hasCompositionMarkers,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/compose-layout";

type ModuleNamespace = Record<string, unknown>;

function evaluate(code: string, modules: Record<string, ModuleNamespace>): unknown {
  const parsed = parseOxc(code, "ts");
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const ast = parsed.program as unknown as { body: OxcNode[] };
  const locals: string[] = [];
  const values: unknown[] = [];
  const ranges: Array<{ start: number; end: number }> = [];
  for (const statement of ast.body) {
    if (statement.type !== "ImportDeclaration") continue;
    ranges.push({ start: statement.start, end: statement.end });
    const specifier = statement.source as { value: string };
    const namespace = modules[specifier.value];
    if (!namespace) throw new Error(`unregistered layout module ${specifier.value}`);
    for (const item of (statement.specifiers as OxcNode[] | undefined) ?? []) {
      const local = item.local as { name: string };
      locals.push(local.name);
      if (item.type === "ImportNamespaceSpecifier") {
        values.push(namespace);
      } else if (item.type === "ImportDefaultSpecifier") {
        values.push(namespace.default);
      } else {
        const imported = item.imported as { name: string };
        values.push(namespace[imported.name]);
      }
    }
  }
  let stripped = code;
  for (const range of [...ranges].sort((a, b) => b.start - a.start)) {
    stripped = stripped.slice(0, range.start) + stripped.slice(range.end);
  }
  const body = stripped.replace(/\bexport\s+default\s+/, "return ");
  const run = new Function(...locals, body) as (...args: unknown[]) => unknown;
  return run(...values);
}

export function loadLayout(
  root: string,
  path: string,
  modules: Record<string, ModuleNamespace>,
): unknown {
  const source = readFileSync(join(root, path), "utf8");
  const parsedLayout = parseHerdr(source, path);
  let sfc = parsedLayout;
  if (hasCompositionMarkers(parsedLayout)) {
    const appPath = join(root, "src/app/main.herdr");
    if (existsSync(appPath)) {
      const appSfc = parseHerdr(readFileSync(appPath, "utf8"), "src/app/main.herdr");
      sfc = composeLayout(appSfc, parsedLayout);
    }
  }
  const { code } = compileLayout(sfc, { profile: "production", arity: new Map() });
  return evaluate(code, modules);
}
