import { type LayoutConfigNode, parseLayoutConfig } from "@/settings/layouts/layout-schema";

export type AotTree = Readonly<{
  buildId: string;
  layout: LayoutConfigNode;
  callsites: Readonly<Record<string, string>>;
  components?: Readonly<Record<string, string>>;
}>;

const EMBEDDED: string = "__ORCA_AOT_TREE_JSON__";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringMap(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === "string");
}

export function parseAotTree(text: string): AotTree | undefined {
  if (!text.startsWith("{")) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isRecord(parsed)) return undefined;
  const { buildId, layout, callsites, components } = parsed;
  if (typeof buildId !== "string" || !isStringMap(callsites)) return undefined;
  if (components !== undefined && !isStringMap(components)) return undefined;
  let parsedLayout: LayoutConfigNode;
  try {
    parsedLayout = parseLayoutConfig(layout);
  } catch {
    return undefined;
  }
  return { buildId, layout: parsedLayout, callsites, ...(components ? { components } : {}) };
}

let bundled: AotTree | undefined;
let bundledParsed = false;

export function bundledAotTree(): AotTree | undefined {
  if (!bundledParsed) {
    bundledParsed = true;
    bundled = parseAotTree(EMBEDDED);
  }
  return bundled;
}
