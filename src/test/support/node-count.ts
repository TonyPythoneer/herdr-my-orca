type RecordedNode = Readonly<{ n: string; c: readonly unknown[] }>;

const NON_ELEMENT_KINDS: ReadonlySet<string> = new Set(["hover", "paint_path", "path-builder"]);

function isRecordedNode(value: unknown): value is RecordedNode {
  if (value === null || typeof value !== "object") return false;
  const node = value as Partial<RecordedNode>;
  return typeof node.n === "string" && Array.isArray(node.c);
}

function countValue(value: unknown): number {
  if (isRecordedNode(value)) return countNode(value);
  if (Array.isArray(value)) return value.reduce((total, item) => total + countValue(item), 0);
  if (value !== null && typeof value === "object")
    return Object.values(value).reduce((total, item) => total + countValue(item), 0);
  return 0;
}

function countNode(node: RecordedNode): number {
  const self = NON_ELEMENT_KINDS.has(node.n) ? 0 : 1;
  return node.c.reduce<number>((total, entry) => {
    const values = Array.isArray(entry) ? entry[1] : undefined;
    return total + countValue(values);
  }, self);
}

export function countNodes(value: unknown): number {
  const root = (value as { __node?: unknown } | null)?.__node ?? value;
  return countValue(root);
}
