import {
  compileNativeJsx,
  type NativeJsxMap,
  type NativeJsxSource,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import { CORE_MOD_ROLES_MODULE } from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/layout";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import type { HerdrSfc } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { parseOxc, type OxcNode } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import { lowerLayout } from "@/vite-plus/plugins/herdr-app-framework-compiler/transform/layouts";

function isMacroStatement(statement: OxcNode): boolean {
  if (statement.type !== "VariableDeclaration") {
    return false;
  }
  const declarations = (statement.declarations as OxcNode[] | undefined) ?? [];
  if (declarations.length !== 1) {
    return false;
  }
  const init = declarations[0]!.init as OxcNode | undefined;
  if (!init || init.type !== "CallExpression") {
    return false;
  }
  const callee = init.callee as OxcNode | undefined;
  return (
    !!callee &&
    callee.type === "Identifier" &&
    (callee.name === "defineProps" || callee.name === "defineEmits")
  );
}

function scriptStatements(sfc: HerdrSfc): string[] {
  if (!sfc.script) {
    return [];
  }
  const content = sfc.script.content;
  const parsed = parseOxc(content);
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const body = (parsed.program.body as OxcNode[] | undefined) ?? [];
  return body
    .filter((statement) => !isMacroStatement(statement))
    .map((statement) => content.slice(statement.start, statement.end));
}

export function compileLayout(
  sfc: HerdrSfc,
  options: { profile: BuildProfile; arity: ReadonlyMap<string, number> },
): { code: string; map: NativeJsxMap; sources: NativeJsxSource[] } {
  const jsx = lowerLayout(sfc);
  const statements = scriptStatements(sfc);
  const moduleCode = [
    `import { coreModRef, isCoreRole } from "${CORE_MOD_ROLES_MODULE}";`,
    ...statements,
    `export default (${jsx});`,
  ].join("\n");
  const compiled = compileNativeJsx(moduleCode, sfc.file, {
    profile: options.profile,
    layout: true,
    arity: options.arity,
    template: { marker: "export default (", enclosed: false },
  });
  const diagnostic = compiled.diagnostics[0];
  if (diagnostic) {
    throw new HerdrCompileError(
      diagnostic.file,
      diagnostic.line,
      diagnostic.column,
      diagnostic.message,
    );
  }
  return { code: compiled.code, map: compiled.map, sources: compiled.sources };
}
