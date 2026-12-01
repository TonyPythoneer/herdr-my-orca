import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { PANE__COMMAND_ID } from "./pane-commands.js";

export type ProductIdentity = { displayName: string; prefix: string };

export const PRODUCT_IDENTITY_DEFAULT: ProductIdentity = {
  displayName: "Orca",
  prefix: "orca",
};

const fixedCommandIds = [...Object.values(HERDR__COMMAND_ID), ...Object.values(PANE__COMMAND_ID)];

export const PRODUCT_IDENTITY_SCHEMA = {
  hostFixedCommandIds: Object.values(HERDR__COMMAND_ID),
  persistedCommandIds: Object.values(PANE__COMMAND_ID),
  fixedModuleNamespaces: ["herdr", "gpui"],
  reservedNames: [...new Set([...fixedCommandIds.map((id) => id.split(".")[0]), "herdr", "gpui"])],
  fixedOutputPaths: ["layouts/orca.svg", "keys.json", "programs.json", "settings.json"],
} as const;

export function validateProductIdentity(value: unknown): ProductIdentity {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new TypeError("product identity must be an object");
  const { displayName, prefix } = value as Record<string, unknown>;
  if (typeof displayName !== "string" || !displayName.trim())
    throw new TypeError("product displayName must be a non-empty string");
  if (typeof prefix !== "string" || !/^[a-z](?:[a-z0-9]*)(?:-[a-z0-9]+)*$/.test(prefix))
    throw new TypeError(
      "product prefix must be lower-case ASCII words separated by single hyphens",
    );
  if ((PRODUCT_IDENTITY_SCHEMA.reservedNames as readonly string[]).includes(prefix))
    throw new TypeError(`product prefix is reserved: ${prefix}`);
  return { displayName: displayName.trim(), prefix };
}

export function productIdentityFromEnvironment(
  env: Record<string, string | undefined>,
): ProductIdentity {
  return validateProductIdentity({
    displayName: env.HERDR_PRODUCT_DISPLAY_NAME ?? PRODUCT_IDENTITY_DEFAULT.displayName,
    prefix: env.HERDR_PRODUCT_PREFIX ?? PRODUCT_IDENTITY_DEFAULT.prefix,
  });
}

export function assertUniqueProductOutputs(paths: readonly string[]): void {
  const seen = new Set<string>();
  for (const path of paths) {
    const normalized = path.toLowerCase();
    if (seen.has(normalized)) throw new TypeError(`product output collision: ${path}`);
    seen.add(normalized);
  }
}

export function deriveProductName(identity: ProductIdentity, value: string): string {
  const prefix = validateProductIdentity(identity).prefix;
  const defaultPrefix = PRODUCT_IDENTITY_DEFAULT.prefix;
  return value.startsWith(`${defaultPrefix}-`)
    ? `${prefix}${value.slice(defaultPrefix.length)}`
    : value;
}

export function deriveProductOutput(identity: ProductIdentity, path: string): string {
  const match = /^(mods\/)([^/]+)(\/.*)?$/.exec(path);
  if (!match) return path;
  return `${match[1]}${deriveProductName(identity, match[2])}${match[3] ?? ""}`;
}

export function sourceProductOutput(identity: ProductIdentity, output: string): string {
  const prefix = validateProductIdentity(identity).prefix;
  if (prefix === PRODUCT_IDENTITY_DEFAULT.prefix) return output;
  const [root, mod, ...rest] = output.split("/");
  if (root !== "mods" || !mod.startsWith(`${prefix}-`) || !rest.length) return output;
  return [root, `${PRODUCT_IDENTITY_DEFAULT.prefix}${mod.slice(prefix.length)}`, ...rest].join("/");
}

export function productModIds(
  identity: ProductIdentity,
  definitions: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(definitions).map(([name, value]) => [name, deriveProductName(identity, value)]),
  );
}
