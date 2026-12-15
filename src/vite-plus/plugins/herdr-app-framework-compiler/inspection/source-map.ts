import remapping from "@jridgewell/remapping";
import { TraceMap, originalPositionFor } from "@jridgewell/trace-mapping";
import type { EncodedMap } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";

export const STAGE_MAP_SOURCE = "chunk.js";

export type OriginalPosition = { source: string; line: number; column: number };

export function composeStageMaps(maps: EncodedMap[]): EncodedMap {
  if (maps.length === 0) {
    return { version: 3, sources: [], names: [], mappings: "" };
  }
  const composed = remapping(
    maps as Parameters<typeof remapping>[0],
    () => null,
  ) as unknown as EncodedMap;
  return {
    version: 3,
    sources: composed.sources,
    names: composed.names,
    mappings: composed.mappings,
    sourcesContent: composed.sourcesContent,
    file: composed.file,
  };
}

export function lookupOriginal(
  map: EncodedMap,
  line: number,
  column: number,
): OriginalPosition | null {
  const trace = new TraceMap(map as ConstructorParameters<typeof TraceMap>[0]);
  const position = originalPositionFor(trace, { line, column });
  if (position.source === null || position.line === null || position.column === null) {
    return null;
  }
  return { source: position.source, line: position.line, column: position.column };
}
