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

export function previewFields(value: unknown, skip: ReadonlySet<string>): ValuePreview {
  const fields: Record<string, string> = {};
  if (typeof value !== "object" || value === null) return Object.freeze(fields);
  try {
    for (const key of Object.keys(value).slice(0, MAX_FIELDS)) {
      if (skip.has(key)) continue;
      fields[key] = previewValue(Reflect.get(value, key));
    }
  } catch {
    return Object.freeze(fields);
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
  const fields: Record<string, string> = {};
  if (typeof value !== "object" || value === null) return Object.freeze(fields);
  try {
    for (const key of Object.keys(value).slice(0, MAX_FIELDS)) {
      if (skip.has(key)) continue;
      fields[key] = previewDeep(Reflect.get(value, key), 60, 1, new Set([value]));
    }
  } catch {
    return Object.freeze(fields);
  }
  return Object.freeze(fields);
}
