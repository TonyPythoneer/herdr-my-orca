import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { NativeJsxDiagnostic } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";

export function checkNativeJsx(diagnostics: NativeJsxDiagnostic[]): { errors: string[] } {
  return {
    errors: diagnostics
      .filter(
        (diagnostic) =>
          diagnostic.rule === "R2" || diagnostic.rule === "R3" || diagnostic.rule === "R4",
      )
      .map(
        ({ file, line, column, rule, message }) => `${file}:${line}:${column} ${rule} ${message}`,
      ),
  };
}

function main(): number {
  const root = fileURLToPath(new URL("../../../../", import.meta.url));
  const path = resolve(root, ".vite/debug/native-jsx-diagnostics.json");
  if (!existsSync(path)) {
    console.error(`native JSX diagnostics are missing; build the debug profile first: ${path}`);
    return 1;
  }
  let diagnostics: NativeJsxDiagnostic[];
  try {
    diagnostics = JSON.parse(readFileSync(path, "utf8")) as NativeJsxDiagnostic[];
  } catch (error) {
    console.error(
      `cannot read native JSX diagnostics: ${error instanceof Error ? error.message : error}`,
    );
    return 1;
  }
  if (!Array.isArray(diagnostics)) {
    console.error("native JSX diagnostics must contain an array");
    return 1;
  }
  const { errors } = checkNativeJsx(diagnostics);
  if (errors.length) {
    for (const error of errors) console.error(error);
    return 1;
  }
  console.info(`native JSX diagnostics passed (${diagnostics.length} compiler diagnostics)`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main();
