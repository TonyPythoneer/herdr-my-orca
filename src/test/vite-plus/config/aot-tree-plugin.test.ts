import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Plugin } from "vite-plus";
import { expect, test } from "vite-plus/test";
import {
  AOT_TREE_PLACEHOLDER,
  aotTreePlugin,
  collectAotCallsites,
  injectAotTree,
} from "@/vite-plus/config/aot-tree-plugin";

type RenderChunk = (code: string) => unknown;

function renderChunkOf(plugin: Plugin): RenderChunk {
  const hook = plugin.renderChunk;
  if (typeof hook === "function") return (code) => hook.call({}, code, {} as never, {} as never);
  if (hook && typeof hook === "object" && "handler" in hook) {
    const handler = hook.handler;
    return (code) => handler.call({}, code, {} as never, {} as never);
  }
  throw new Error("the plugin has no renderChunk hook");
}

test.for([
  [
    "observeNativeBuilder",
    'observeNativeBuilder(x, "div", "src/app/a.tsx#L1:C2", "")',
    { "src/app/a.tsx#L1:C2": "div" },
  ],
  [
    "observeComponent",
    'observeComponent("IconButton", "src/app/b.tsx#L3:C4", IconButton)',
    { "src/app/b.tsx#L3:C4": "IconButton" },
  ],
  [
    "builder marker",
    '__orcaObserveNativeBuilder(h_flex(), "h_flex", "src/app/c.tsx#L5:C6", ".gap(2)")',
    { "src/app/c.tsx#L5:C6": "h_flex" },
  ],
  [
    "component marker",
    '__orcaObserveNativeBuilderComponent("navButton", "src/app/d.tsx#L7:C1", v)',
    { "src/app/d.tsx#L7:C1": "navButton" },
  ],
  ["not a sourceId", 'f("a", "b")', {}],
  [
    "first name wins",
    'g("one", "src/app/e.tsx#L1:C1"); g("two", "src/app/e.tsx#L1:C1")',
    { "src/app/e.tsx#L1:C1": "one" },
  ],
] as const)("collectAotCallsites reads %s", ([, code, expected]) => {
  expect(collectAotCallsites(code)).toEqual(expected);
});

test("injectAotTree keeps replacement patterns literally", () => {
  const tree = {
    buildId: "b1",
    layout: { id: "root", type: "column", note: "$& $1 $$" },
    callsites: {},
  };
  const out = injectAotTree(`const EMBEDDED = "${AOT_TREE_PLACEHOLDER}";`, tree);
  expect(out).toBe(`const EMBEDDED = ${JSON.stringify(JSON.stringify(tree))};`);
});

test.for([0, 2])("injectAotTree rejects %i placeholders", (count) => {
  const code = Array.from({ length: count }, () => `"${AOT_TREE_PLACEHOLDER}"`).join(";");
  expect(() => injectAotTree(code, { buildId: "b", layout: {}, callsites: {} })).toThrow(
    `AOT tree placeholder must appear exactly once, found ${count}`,
  );
});

test("the plugin leaves chunks without the placeholder alone", () => {
  const plugin = aotTreePlugin({ layoutFile: undefined, buildId: "b", root: "" });
  expect(renderChunkOf(plugin)("const a = 1;")).toBeNull();
});

test("the plugin requires the layout file when the placeholder is present", () => {
  const plugin = aotTreePlugin({ layoutFile: undefined, buildId: "b", root: "" });
  expect(() => renderChunkOf(plugin)(`x = "${AOT_TREE_PLACEHOLDER}"`)).toThrow(
    "ORCA_AOT_LAYOUT_FILE is not set for the debug build",
  );
});

test("the plugin embeds the layout file and the chunk callsites", async () => {
  const dir = await mkdtemp(join(tmpdir(), "aot-"));
  const layoutFile = join(dir, "layout.json");
  await writeFile(layoutFile, '{"id":"root","type":"column"}');
  await mkdir(join(dir, "src/app/components"), { recursive: true });
  await writeFile(
    join(dir, "src/app/components/button.tsx"),
    "export function OButton() {}\nexport const OSwitch = 1;\nexport function helper() {}\n",
  );
  try {
    const code = `c("div", "src/app/a.tsx#L1:C1"); const E = "${AOT_TREE_PLACEHOLDER}";`;
    const out = renderChunkOf(aotTreePlugin({ layoutFile, buildId: "b9", root: dir }))(code) as {
      code: string;
    };
    const embedded: unknown = JSON.parse(
      JSON.parse(out.code.slice(out.code.indexOf("const E = ") + 10, -1)),
    );
    expect(embedded).toEqual({
      buildId: "b9",
      layout: { id: "root", type: "column" },
      callsites: { "src/app/a.tsx#L1:C1": "div" },
      components: {
        OButton: "src/app/components/button.tsx",
        OSwitch: "src/app/components/button.tsx",
      },
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
