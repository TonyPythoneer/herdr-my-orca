import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

export type ConfigEntry = {
  file: string;
  line: number;
  category: string;
  name: string;
  declaration: string;
};

const CONFIG_ROOT = "src/settings";
const CATEGORIES = new Set([
  "definitions",
  "keys",
  "layouts",
  "programs",
  "settings",
  "system-settings",
  "themes",
  "ui-settings",
]);
const SETTING_CATEGORIES = new Set(["ui-settings", "system-settings"]);
const SETTING_NAME = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*__[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;

function configFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return configFiles(path);
      return entry.isFile() && entry.name.endsWith(".ts") ? [path] : [];
    });
}

export function readConfigIndex(root: string): ConfigEntry[] {
  const configRoot = join(root, CONFIG_ROOT);
  if (!existsSync(configRoot)) return [];
  return configFiles(configRoot).flatMap((path) => {
    const file = relative(root, path).split(sep).join("/");
    const firstSegment = file.slice(CONFIG_ROOT.length + 1).split("/")[0] ?? "";
    const category = firstSegment.endsWith(".ts") ? firstSegment.slice(0, -3) : firstSegment;
    return readFileSync(path, "utf8")
      .split(/\r?\n/)
      .flatMap((declaration, index) => {
        const match = /^export\s+const\s+([A-Za-z_$][\w$]*)\b/.exec(declaration);
        return match ? [{ file, line: index + 1, category, name: match[1], declaration }] : [];
      });
  });
}

export function findConfig(entries: ConfigEntry[], term: string, exact = false): ConfigEntry[] {
  const query = term.trim().toLowerCase();
  if (!query) return [];
  return entries.filter((entry) =>
    exact
      ? entry.name.toLowerCase() === query
      : [entry.name, entry.file, entry.declaration].some((value) =>
          value.toLowerCase().includes(query),
        ),
  );
}

export function auditConfig(entries: ConfigEntry[]): string[] {
  return entries.flatMap((entry) => {
    const location = `${entry.file}:${entry.line}`;
    if (!CATEGORIES.has(entry.category)) return [`${location}: unknown config category`];
    if (SETTING_CATEGORIES.has(entry.category) && !SETTING_NAME.test(entry.name))
      return [`${location}: ${entry.name} must use COMPONENT__PROPERTY[_UNIT]`];
    return [];
  });
}
