export type LayoutKind = "column" | "row" | "block" | "stack";

export type LayoutConfigNode = {
  id?: string;
  type: LayoutKind;
  content?: { mod?: string; [key: string]: unknown };
  children?: LayoutConfigNode[];
  floating?: LayoutConfigNode[];
  [key: string]: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLayoutKind(value: unknown): value is LayoutKind {
  return value === "column" || value === "row" || value === "block" || value === "stack";
}

function parseChildren(value: unknown): LayoutConfigNode[] {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((child) => {
    if (Array.isArray(child)) return parseChildren(child);
    if (child === null || child === undefined || typeof child === "boolean") return [];
    return [parseLayoutConfig(child)];
  });
}

export function parseLayoutConfig(value: unknown): LayoutConfigNode {
  if (!isRecord(value) || !isLayoutKind(value.type))
    throw new TypeError("layout node must have a supported type");

  const children = value.children === undefined ? undefined : parseChildren(value.children);
  const floating = value.floating === undefined ? undefined : parseChildren(value.floating);
  return {
    ...value,
    type: value.type,
    ...(children === undefined ? {} : { children }),
    ...(floating === undefined ? {} : { floating }),
  };
}
