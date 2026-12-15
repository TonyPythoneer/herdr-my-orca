import { expect, test } from "vite-plus/test";
import MagicString from "magic-string";
import {
  composeStageMaps,
  lookupOriginal,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/source-map";
import type { EncodedMap } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";

const SOURCE = 'function view() { return { color: $theme.done, label: "Healthy" } }';

function prePassTheme(source: string): { code: string; map: EncodedMap } {
  const magic = new MagicString(source);
  let index = source.indexOf("$theme");
  while (index >= 0) {
    magic.overwrite(index, index + "$theme".length, "__theme");
    index = source.indexOf("$theme", index + 1);
  }
  return {
    code: magic.toString(),
    map: magic.generateMap({
      source: "fixture.herdr",
      hires: true,
      includeContent: true,
    }) as unknown as EncodedMap,
  };
}

function stage2(code: string): { code: string; map: EncodedMap } {
  const magic = new MagicString(code);
  const index = code.indexOf("view");
  magic.overwrite(index, index + "view".length, "render");
  return {
    code: magic.toString(),
    map: magic.generateMap({
      source: "fixture.herdr",
      hires: true,
      includeContent: true,
    }) as unknown as EncodedMap,
  };
}

test("composed maps find the original column after a $theme rewrite", () => {
  const first = prePassTheme(SOURCE);
  const second = stage2(first.code);
  const column = second.code.indexOf('"Healthy"');
  const composed = composeStageMaps([second.map, first.map]);
  expect(lookupOriginal(composed, 1, column)).toEqual({
    source: expect.any(String),
    line: 1,
    column: SOURCE.indexOf('"Healthy"'),
  });
});

test("the stage-2 map alone is off by one column", () => {
  const first = prePassTheme(SOURCE);
  const second = stage2(first.code);
  const column = second.code.indexOf('"Healthy"');
  expect(lookupOriginal(second.map, 1, column)?.column).toBe(SOURCE.indexOf('"Healthy"') + 1);
});

test("composed sourcesContent is the original text", () => {
  const first = prePassTheme(SOURCE);
  const second = stage2(first.code);
  const composed = composeStageMaps([second.map, first.map]);
  expect(composed.sourcesContent?.[0]).toBe(SOURCE);
});

test("returns null for injected code with no mapping", () => {
  const first = prePassTheme(SOURCE);
  const magic = new MagicString(first.code);
  magic.prepend("// injected\n");
  const second = {
    code: magic.toString(),
    map: magic.generateMap({
      source: "fixture.herdr",
      hires: true,
      includeContent: true,
    }) as unknown as EncodedMap,
  };
  const composed = composeStageMaps([second.map, first.map]);
  expect(lookupOriginal(composed, 1, 0)).toBeNull();
});
