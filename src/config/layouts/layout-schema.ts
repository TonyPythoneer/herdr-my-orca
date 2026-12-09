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

function parseChildren(value: unknown, floating = false): LayoutConfigNode[] {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((child) => {
    if (Array.isArray(child)) return parseChildren(child, floating);
    if (child === null || child === undefined || typeof child === "boolean") return [];
    if (
      floating &&
      isRecord(child) &&
      child.type === undefined &&
      typeof child.id === "string" &&
      isRecord(child.content)
    )
      return [parseLayoutConfig({ ...child, type: "block" })];
    return [parseLayoutConfig(child)];
  });
}

export function parseLayoutConfig(value: unknown): LayoutConfigNode {
  if (!isRecord(value) || !isLayoutKind(value.type))
    throw new TypeError("layout node must have a supported type");

  const children = value.children === undefined ? undefined : parseChildren(value.children);
  const floating = value.floating === undefined ? undefined : parseChildren(value.floating, true);
  return {
    ...value,
    type: value.type,
    ...(children === undefined ? {} : { children }),
    ...(floating === undefined ? {} : { floating }),
  };
}
