import { expect, test } from "vite-plus/test";
import { compileNativeJsx } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import {
  lookupOriginal,
  type OriginalPosition,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/source-map";
import type { EncodedMap } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";

const HEALTHY_SOURCE = "export function View(){ const s=$theme.done; return <div>Healthy</div>; }";
const SPREAD_SOURCE = "export function View(){ const s=$theme.done; return <div {...s}>x</div>; }";

function encoded(result: ReturnType<typeof compileNativeJsx>): EncodedMap {
  const map = result.map as unknown as EncodedMap;
  return {
    version: 3,
    sources: map.sources,
    names: map.names,
    mappings: map.mappings,
    sourcesContent: map.sourcesContent,
    file: map.file,
  };
}

function lookupAt(code: string, needle: string, map: EncodedMap): OriginalPosition | null {
  const index = code.indexOf(needle);
  expect(index).toBeGreaterThanOrEqual(0);
  const before = code.slice(0, index);
  const line = before.split("\n").length;
  const column = index - (before.lastIndexOf("\n") + 1);
  return lookupOriginal(map, line, column);
}

test("generated position after a $theme rewrite maps back to the original column", () => {
  const result = compileNativeJsx(HEALTHY_SOURCE, "View.tsx", {
    profile: "production",
    layout: false,
    arity: new Map(),
  });
  const original = lookupAt(result.code, "Healthy", encoded(result));
  expect(original).not.toBeNull();
  expect(original!.column).toBeLessThan(HEALTHY_SOURCE.indexOf("Healthy"));
  expect(encoded(result).sourcesContent?.[0]).toContain("$theme.done");
});

test("composed map keeps the original source content", () => {
  const result = compileNativeJsx(HEALTHY_SOURCE, "View.tsx", {
    profile: "production",
    layout: false,
    arity: new Map(),
  });
  expect(encoded(result).sourcesContent?.[0]).toBe(HEALTHY_SOURCE);
});

test("spread diagnostic after a $theme rewrite reports the original column", () => {
  const result = compileNativeJsx(SPREAD_SOURCE, "View.tsx", {
    profile: "production",
    layout: false,
    arity: new Map(),
  });
  const diagnostic = result.diagnostics.find((item) => item.rule === "spread");
  expect(diagnostic).toBeDefined();
  expect(diagnostic!.column).toBe(SPREAD_SOURCE.indexOf("<div") + 1);
  expect(diagnostic!.line).toBe(1);
});
