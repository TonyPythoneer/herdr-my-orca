export type InsertionSide = "left" | "right";

export function insertionSide(
  event: { bounds?: { width?: number }; local_position?: { x?: number } },
  fallbackWidth: number,
): InsertionSide {
  const width = event.bounds?.width ?? fallbackWidth;
  const localX = event.local_position?.x ?? width / 2;
  return localX < width / 2 ? "left" : "right";
}

export function reorderedTabPosition(
  from: number,
  over: number,
  side: InsertionSide | null | undefined,
): number | null {
  if (from === over) return null;
  const rawInsertIndex = over + (side === "right" ? 1 : 0);
  const nextIndex = from < rawInsertIndex ? rawInsertIndex - 1 : rawInsertIndex;
  return from === nextIndex ? null : nextIndex + 1;
}
