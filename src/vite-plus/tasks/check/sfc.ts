import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { SfcDiagnostic } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/compile";

export function checkSfc(diagnostics: SfcDiagnostic[]): { errors: string[] } {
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
  const path = resolve(root, ".vite/debug/sfc-diagnostics.json");
  if (!existsSync(path)) {
    console.error(`sfc diagnostics are missing; build the debug profile first: ${path}`);
    return 1;
  }
  let diagnostics: SfcDiagnostic[];
  try {
    diagnostics = JSON.parse(readFileSync(path, "utf8")) as SfcDiagnostic[];
  } catch (error) {
    console.error(`cannot read sfc diagnostics: ${error instanceof Error ? error.message : error}`);
    return 1;
  }
  if (!Array.isArray(diagnostics)) {
    console.error("sfc diagnostics must contain an array");
    return 1;
  }
  const { errors } = checkSfc(diagnostics);
  if (errors.length) {
    for (const error of errors) console.error(error);
    return 1;
  }
  console.info(`sfc diagnostics passed (${diagnostics.length} compiler diagnostics)`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main();
