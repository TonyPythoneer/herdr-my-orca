const idOf = (call: unknown): string | undefined => {
  if (!Array.isArray(call) || call[0] !== "id" || !Array.isArray(call[1])) return undefined;
  return typeof call[1][0] === "string" ? call[1][0] : undefined;
};

export function duplicateRecordedIds(tree: unknown): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      const node = value as { c?: unknown; calls?: unknown };
      const calls = node.c ?? node.calls;
      const own = new Set<string>();
      if (Array.isArray(calls)) for (const call of calls) own.add(idOf(call) ?? "");
      own.delete("");
      for (const id of own) {
        if (seen.has(id)) duplicates.add(id);
        seen.add(id);
      }
      Object.values(value).forEach(walk);
    }
  };
  walk(tree);
  return [...duplicates];
}
