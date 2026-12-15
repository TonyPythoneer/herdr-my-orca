export type TreeRow = { path: string; dir?: boolean; depth?: number; open?: boolean };

export type TreeAction =
  | { type: "move"; index: number }
  | { type: "expand"; index: number; path: string }
  | { type: "collapse"; index: number; path: string }
  | { type: "none" }
  | { type: "unhandled" };

const PAGE_DIVISOR = 10;
const move = (index: number): TreeAction => ({ type: "move", index });

const MOVES: Record<string, (current: number, total: number, page: number) => number> = {
  arrowdown: (current, total) => Math.min(total - 1, current + 1),
  arrowup: (current) => Math.max(0, current - 1),
  home: () => 0,
  end: (_current, total) => total - 1,
  pagedown: (current, total, page) => Math.min(total - 1, current + page),
  pageup: (current, _total, page) => Math.max(0, current - page),
};
const FIRST_ROW_KEYS = ["arrowdown", "end", "pagedown"],
  LAST_ROW_KEYS = ["arrowup", "home", "pageup"];

function fromNoSelection(key: string, total: number): TreeAction {
  if (FIRST_ROW_KEYS.includes(key)) return move(0);
  if (LAST_ROW_KEYS.includes(key)) return move(total - 1);
  return { type: "unhandled" };
}

function arrowRight(rows: readonly TreeRow[], current: number, row: TreeRow): TreeAction {
  if (!row.dir) return move(current);
  if (!row.open) return { type: "expand", index: current, path: row.path };
  const child = rows[current + 1];
  const deeper =
    child !== undefined &&
    child.depth !== undefined &&
    row.depth !== undefined &&
    child.depth > row.depth;
  return move(deeper ? current + 1 : current);
}

function arrowLeft(rows: readonly TreeRow[], current: number, row: TreeRow): TreeAction {
  if (row.dir && row.open) return { type: "collapse", index: current, path: row.path };
  return move(parentIndex(rows, current) ?? current);
}

export function resolveTreeKey(
  key: string,
  current: number | null | undefined,
  rows: readonly TreeRow[],
): TreeAction {
  const total = rows.length;
  if (!total) return { type: "none" };
  if (current === null || current === undefined) return fromNoSelection(key, total);
  const row = rows[current];
  if (!row) return { type: "none" };
  if (Object.hasOwn(MOVES, key)) {
    return move(MOVES[key](current, total, Math.max(1, Math.floor(total / PAGE_DIVISOR))));
  }
  if (key === "arrowright") return arrowRight(rows, current, row);
  if (key === "arrowleft") return arrowLeft(rows, current, row);
  return { type: "unhandled" };
}

export function parentIndex(rows: readonly TreeRow[], index: number): number | null {
  const row = rows[index];
  if (!row) return null;
  const depth = row.depth;
  for (let i = index - 1; i >= 0; i--) {
    const candidate = rows[i].depth;
    if (candidate !== undefined && depth !== undefined && candidate < depth) return i;
  }
  return null;
}
