export type Point = { x: number; y: number };
export type Rect = Point & { width: number; height: number };
export type PickerNode = {
  id?: string;
  type?: string;
  hidden?: boolean;
  size?: { px?: number; weight?: number };
  min?: number;
  max?: number;
  padding?: number;
  gap?: number;
  divider?: { width?: number };
  active?: string;
  children?: readonly PickerNode[];
  content?: { mod?: string; tab?: string; terminal?: string };
};
export type Block = Rect & { path: string[]; mod?: string; type?: string; depth: number };
export type Overlay = { name: string; kind: string; rect: Rect | null };

export function contains(rect: Rect, point: Point): boolean {
  return point.x >= rect.x && point.y >= rect.y &&
    point.x < rect.x + rect.width && point.y < rect.y + rect.height;
}

export function blocks(node: PickerNode, area: Rect, path: string[] = []): Block[] {
  if (!node || node.hidden || area.width <= 0 || area.height <= 0) return [];
  const next = [...path, node.id ?? node.type ?? "?"];
  const current = { ...area, path: next, mod: node.content?.mod, type: node.type, depth: path.length };
  const children = (node.children ?? []).filter((child) => !child.hidden);
  if (node.type === "stack") {
    const active = children.find((child) => child.id === node.active) ?? children[0];
    return active ? [current, ...blocks(active, area, next)] : [current];
  }
  if (node.type !== "row" && node.type !== "column") return [current];
  const horizontal = node.type === "row";
  const padding = node.padding ?? 0;
  const inner = { x: area.x + padding, y: area.y + padding, width: Math.max(0, area.width - padding * 2), height: Math.max(0, area.height - padding * 2) };
  const gap = (node.gap ?? 0) + (node.divider?.width ?? 0);
  const available = Math.max(0, (horizontal ? inner.width : inner.height) - gap * Math.max(0, children.length - 1));
  const sizes = children.map((child) => child.size?.px === undefined ? undefined : Math.max(child.min ?? 0, Math.min(child.max ?? Infinity, child.size.px)));
  const remaining = Math.max(0, available - sizes.reduce<number>((sum, size) => sum + (size ?? 0), 0));
  const weights = children.map((child, index) => sizes[index] === undefined ? Math.max(0, child.size?.weight ?? 1) : 0);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  let offset = 0;
  return [current, ...children.flatMap((child, index) => {
    const length = sizes[index] ?? remaining * weights[index] / totalWeight;
    const rect = horizontal
      ? { ...inner, x: inner.x + offset, width: length }
      : { ...inner, y: inner.y + offset, height: length };
    offset += length + gap;
    return blocks(child, rect, next);
  })];
}

export function hit(rectangles: readonly Block[], point: Point): Block | undefined {
  return rectangles.reduce<Block | undefined>((best, block) =>
    contains(block, point) && (!best || best.depth <= block.depth) ? block : best, undefined);
}

export function overlayBounds(spec: { width?: number; height?: number; kind?: string; at?: unknown; offset?: number }, window: Rect): Rect | null {
  const length = (value: number | undefined, total: number) =>
    typeof value === "number" && value > 0 ? (value <= 1 ? value * total : value) : undefined;
  const width = length(spec.width, window.width);
  const height = length(spec.height, window.height);
  if (width === undefined || height === undefined) return null;
  if ((spec.kind ?? "dialog") === "dialog") return { x: (window.width - width) / 2, y: (window.height - height) / 2, width, height };
  if (spec.at === "top") return { x: (window.width - width) / 2, y: spec.offset ?? 0, width, height };
  if (typeof spec.at === "object" && spec.at !== null && "x" in spec.at && "y" in spec.at && typeof spec.at.x === "number" && typeof spec.at.y === "number") {
    return { x: spec.at.x, y: spec.at.y, width, height };
  }
  return null;
}

export function locator(layout: string, point: Point, block?: Block, overlay?: Overlay): string {
  const coordinates = (rect: Rect) => `at=(${Math.round(point.x)},${Math.round(point.y)}) in (${Math.round(point.x - rect.x)},${Math.round(point.y - rect.y)}) of ${Math.round(rect.width)}×${Math.round(rect.height)}`;
  if (overlay) return [
    `layout=${layout}`, `overlay=${overlay.name}`, `kind=${overlay.kind}`, `mod=${overlay.name}`, `file=mods/${overlay.name}/main.js`,
    overlay.rect ? coordinates(overlay.rect) : `at=(${Math.round(point.x)},${Math.round(point.y)}) (overlay position unknown)`,
    !overlay.rect && block ? `under=${block.path.join(" > ")}` : "",
  ].filter(Boolean).join(" | ");
  if (!block) return "";
  return [
    `layout=${layout}`, `block=${block.path.at(-1)}`, block.mod ? `mod=${block.mod}` : `type=${block.type ?? "unknown"}`,
    block.mod ? `file=mods/${block.mod}/main.js` : "", `path=${block.path.join(" > ")}`, coordinates(block),
  ].filter(Boolean).join(" | ");
}
