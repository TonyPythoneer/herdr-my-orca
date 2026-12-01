import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { PANE__COMMAND_ID } from "./pane-commands.js";

export type AppConfig = { app_name: string; app_prefix: string };

export const APP_DEFAULT: AppConfig = { app_name: "Orca", app_prefix: "orca" };

const reservedPrefixes = new Set([
  ...Object.values(HERDR__COMMAND_ID).map((id) => id.split(".")[0]),
  ...Object.values(PANE__COMMAND_ID).map((id) => id.split(".")[0]),
  "herdr",
  "gpui",
]);

export function validateAppConfig(value: unknown): AppConfig {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new TypeError("app config must be an object");
  const { app_name, app_prefix } = value as Record<string, unknown>;
  if (typeof app_name !== "string" || !app_name.trim())
    throw new TypeError("app_name must be a non-empty string");
  if (
    typeof app_prefix !== "string" ||
    !/^[a-z](?:[a-z0-9]*)(?:-[a-z0-9]+)*$/.test(app_prefix)
  )
    throw new TypeError("app_prefix must be lower-case ASCII words separated by single hyphens");
  if (reservedPrefixes.has(app_prefix)) throw new TypeError(`app_prefix is reserved: ${app_prefix}`);
  return { app_name: app_name.trim(), app_prefix };
}

export function appConfigFromEnvironment(env: Record<string, string | undefined>): AppConfig {
  return validateAppConfig({
    app_name: env.HERDR_APP_NAME ?? APP_DEFAULT.app_name,
    app_prefix: env.HERDR_APP_PREFIX ?? APP_DEFAULT.app_prefix,
  });
}

export function assertUniqueAppOutputs(paths: readonly string[]): void {
  const seen = new Set<string>();
  for (const path of paths) {
    const normalized = path.toLowerCase();
    if (seen.has(normalized)) throw new TypeError(`app output collision: ${path}`);
    seen.add(normalized);
  }
}

export function deriveAppModuleName(app: AppConfig, value: string): string {
  const prefix = validateAppConfig(app).app_prefix;
  const defaultPrefix = APP_DEFAULT.app_prefix;
  return value.startsWith(`${defaultPrefix}-`)
    ? `${prefix}${value.slice(defaultPrefix.length)}`
    : value;
}

export function deriveAppModuleOutput(app: AppConfig, path: string): string {
  const match = /^(mods\/)([^/]+)(\/.*)?$/.exec(path);
  if (!match) return path;
  return `${match[1]}${deriveAppModuleName(app, match[2])}${match[3] ?? ""}`;
}

export function sourceAppModuleOutput(app: AppConfig, output: string): string {
  const prefix = validateAppConfig(app).app_prefix;
  const defaultPrefix = APP_DEFAULT.app_prefix;
  if (prefix === defaultPrefix) return output;
  const [root, mod, ...rest] = output.split("/");
  if (root !== "mods" || !mod.startsWith(`${prefix}-`) || !rest.length) return output;
  return [root, `${defaultPrefix}${mod.slice(prefix.length)}`, ...rest].join("/");
}

export function appModIds(app: AppConfig, definitions: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(definitions).map(([name, value]) => [name, deriveAppModuleName(app, value)]),
  );
}
