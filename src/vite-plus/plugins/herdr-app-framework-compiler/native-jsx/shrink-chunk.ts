import { composeStageMaps } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/source-map";
import type { EncodedMap } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import { inlineLiteralProps } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/literal-props";
import { positionalProps } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/positional-props";

const STEPS = [positionalProps, inlineLiteralProps];

export function shrinkChunk(code: string): { code: string; map: EncodedMap } | null {
  let current = code;
  const maps: EncodedMap[] = [];
  for (const step of STEPS) {
    const result = step(current);
    if (!result) continue;
    current = result.code;
    maps.unshift(JSON.parse(result.map) as EncodedMap);
  }
  return maps.length === 0 ? null : { code: current, map: composeStageMaps(maps) };
}
