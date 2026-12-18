const MAX_FIELDS = 40;
const MAX_OBJECT_KEYS = 5;

export type ValuePreview = Readonly<Record<string, string>>;

function cut(text: string, limit: number): string {
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

export function previewValue(value: unknown, textLimit = 60): string {
  if (typeof value === "string") return JSON.stringify(cut(value, textLimit));
  if (typeof value === "function") return "ƒ";
  if (Array.isArray(value)) return `Array(${value.length})`;
  if (typeof value === "object" && value !== null) {
    try {
      const keys = Object.keys(value);
      const shown = keys.slice(0, MAX_OBJECT_KEYS).join(", ");
      return `{${shown}${keys.length > MAX_OBJECT_KEYS ? ", …" : ""}}`;
    } catch {
      return "{…}";
    }
  }
  return String(value);
}

const JSON_MAX_DEPTH = 4;
const JSON_MAX_ITEMS = 24;
const JSON_MAX_NODES = 120;
const JSON_MAX_STRING = 240;

function marker(kind: string, detail?: string): string {
  return `[${kind}${detail ? ` ${detail}` : ""} — not JSON-serializable]`;
}

function functionName(value: { name: string }): string {
  return value.name || "anonymous";
}

type JsonBudget = { nodes: number };
type JsonContext = { depth: number; seen: ReadonlySet<object>; budget: JsonBudget };

function nonJsonMarker(value: unknown): string | undefined {
  if (typeof value === "undefined") return marker("undefined");
  if (typeof value === "function") return marker("function", functionName(value));
  if (typeof value === "symbol") return marker("symbol", value.description ?? "");
  if (typeof value === "bigint") return marker("bigint", `${value}n`);
  if (typeof value === "number" && !Number.isFinite(value)) return marker("number", String(value));
  return undefined;
}

function throwsMarker(error: unknown): string {
  return marker("throws", error instanceof Error ? error.message : String(error));
}

function childContext(context: JsonContext, value: object): JsonContext {
  return {
    depth: context.depth + 1,
    seen: new Set(context.seen).add(value),
    budget: context.budget,
  };
}

function jsonSafeItems(items: readonly unknown[], context: JsonContext): unknown[] {
  return items.map((item) => jsonSafe(item, context));
}

function jsonSafeMap(value: Map<unknown, unknown>, context: JsonContext): unknown {
  const entries = [...value.entries()].slice(0, JSON_MAX_ITEMS);
  const shown = Object.fromEntries(
    entries.map(([key, item]) => [
      typeof key === "string" ? key : jsonValueText(key),
      jsonSafe(item, context),
    ]),
  );
  if (value.size > JSON_MAX_ITEMS) shown["…"] = `${value.size - JSON_MAX_ITEMS} more entries`;
  return shown;
}

function jsonSafeSet(value: Set<unknown>, context: JsonContext): unknown {
  const shown = jsonSafeItems([...value.values()].slice(0, JSON_MAX_ITEMS), context);
  if (value.size > JSON_MAX_ITEMS) shown.push(`… ${value.size - JSON_MAX_ITEMS} more items`);
  return shown;
}

function jsonSafeArray(value: readonly unknown[], context: JsonContext): unknown {
  const shown = jsonSafeItems(value.slice(0, JSON_MAX_ITEMS), context);
  if (value.length > JSON_MAX_ITEMS) shown.push(`… ${value.length - JSON_MAX_ITEMS} more items`);
  return shown;
}

function jsonSafeObject(value: object, context: JsonContext): unknown {
  const keys = Object.keys(value);
  const shown: Record<string, unknown> = {};
  for (const key of keys.slice(0, JSON_MAX_ITEMS)) {
    try {
      shown[key] = jsonSafe(Reflect.get(value, key), context);
    } catch (error) {
      shown[key] = throwsMarker(error);
    }
  }
  if (keys.length > JSON_MAX_ITEMS) shown["…"] = `${keys.length - JSON_MAX_ITEMS} more keys`;
  return shown;
}

function jsonSafeContainer(value: object, context: JsonContext): unknown {
  const child = childContext(context, value);
  if (value instanceof Map) return jsonSafeMap(value, child);
  if (value instanceof Set) return jsonSafeSet(value, child);
  if (value instanceof Error) return { name: value.name, message: value.message };
  const toJson = Reflect.get(value, "toJSON");
  if (typeof toJson === "function" && !Array.isArray(value))
    return jsonSafe(Reflect.apply(toJson, value, []), child);
  if (Array.isArray(value)) return jsonSafeArray(value, child);
  return jsonSafeObject(value, child);
}

function jsonSafe(value: unknown, context: JsonContext): unknown {
  context.budget.nodes -= 1;
  if (context.budget.nodes < 0) return "[… truncated]";
  const marked = nonJsonMarker(value);
  if (marked) return marked;
  if (typeof value === "string")
    return value.length > JSON_MAX_STRING
      ? `${value.slice(0, JSON_MAX_STRING)}… [truncated ${value.length - JSON_MAX_STRING} chars]`
      : value;
  if (typeof value !== "object" || value === null) return value;
  if (context.seen.has(value)) return marker("circular");
  if (value instanceof Date) return value.toISOString();
  if (context.depth >= JSON_MAX_DEPTH)
    return Array.isArray(value) ? `[… Array(${value.length})]` : "[… Object]";
  try {
    return jsonSafeContainer(value, context);
  } catch (error) {
    return throwsMarker(error);
  }
}

export function jsonValueText(value: unknown): string {
  const marked = nonJsonMarker(value);
  if (marked) return marked;
  try {
    const safe = jsonSafe(value, { depth: 0, seen: new Set(), budget: { nodes: JSON_MAX_NODES } });
    return JSON.stringify(safe, null, 2) ?? marker("undefined");
  } catch (error) {
    return throwsMarker(error);
  }
}

export function previewFields(value: unknown, skip: ReadonlySet<string>): ValuePreview {
  const fields: Record<string, string> = {};
  if (typeof value !== "object" || value === null) return Object.freeze(fields);
  let keys: string[];
  try {
    keys = Object.keys(value);
  } catch {
    return Object.freeze(fields);
  }
  for (const key of keys.slice(0, MAX_FIELDS)) {
    if (skip.has(key)) continue;
    try {
      fields[key] = jsonValueText(Reflect.get(value, key));
    } catch (error) {
      fields[key] = throwsMarker(error);
    }
  }
  return Object.freeze(fields);
}

export function changedFields(
  previous: ValuePreview | undefined,
  next: ValuePreview,
): readonly string[] {
  if (!previous) return Object.freeze([]);
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
  return Object.freeze([...keys].filter((key) => previous[key] !== next[key]));
}

export function previewText(values: readonly unknown[], limit = 300): string {
  return cut(
    values.map((value) => (typeof value === "string" ? value : previewValue(value))).join(" "),
    limit,
  );
}

const DEEP_ITEMS = 50;
const DEEP_DEPTH = 2;

export function previewDeep(
  value: unknown,
  textLimit = 60,
  depth = 0,
  seen: ReadonlySet<object> = new Set(),
): string {
  if (typeof value === "function") return "fn";
  if (typeof value !== "object" || value === null) return previewValue(value, textLimit);
  if (seen.has(value)) return "[Circular]";
  const path = new Set(seen).add(value);
  try {
    if (Array.isArray(value)) return previewDeepArray(value, textLimit, depth, path);
    const keys = Object.keys(value);
    if (depth >= DEEP_DEPTH) return `{${keys.slice(0, MAX_OBJECT_KEYS).join(", ")}}`;
    const shown = keys
      .slice(0, MAX_OBJECT_KEYS)
      .map((key) => `${key}: ${previewDeep(Reflect.get(value, key), textLimit, depth + 1, path)}`);
    return `{${shown.join(", ")}${keys.length > MAX_OBJECT_KEYS ? ", …" : ""}}`;
  } catch {
    return "{…}";
  }
}

function previewDeepArray(
  value: readonly unknown[],
  textLimit: number,
  depth: number,
  path: ReadonlySet<object>,
): string {
  if (depth >= DEEP_DEPTH) return `Array(${value.length})`;
  const shown = value
    .slice(0, DEEP_ITEMS)
    .map((item) => previewDeep(item, textLimit, depth + 1, path));
  const note = value.length > DEEP_ITEMS ? `, … (${DEEP_ITEMS} of ${value.length})` : "";
  return `[${shown.join(", ")}${note}]`;
}

export function previewDeepFields(value: unknown, skip: ReadonlySet<string>): ValuePreview {
  return previewFields(value, skip);
}
