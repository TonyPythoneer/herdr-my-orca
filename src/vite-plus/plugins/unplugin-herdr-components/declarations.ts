import type { HerdrGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";

export function componentImportSpecifier(path: string): string {
  const normalized = path.replace(/\\/g, "/").replace(/^\.\//, "");
  if (normalized.startsWith("src/")) {
    return `@/${normalized.slice("src/".length)}`;
  }
  const marker = "/src/";
  const index = normalized.indexOf(marker);
  if (index >= 0) {
    return `@/${normalized.slice(index + marker.length)}`;
  }
  return `@/${normalized}`;
}

export function componentDeclarations(graph: HerdrGraph): string {
  const entries = [...graph.byName.values()].sort(
    (left, right) => left.name.localeCompare(right.name) || left.path.localeCompare(right.path),
  );
  if (entries.length === 0) {
    return "declare const herdrComponents: {};\n\nexport default herdrComponents;\n";
  }
  const lines = entries.map(
    (entry) =>
      `  ${entry.name}: (typeof import("${componentImportSpecifier(entry.path)}"))["default"];`,
  );
  return `declare const herdrComponents: {\n${lines.join("\n")}\n};\n\nexport default herdrComponents;\n`;
}
