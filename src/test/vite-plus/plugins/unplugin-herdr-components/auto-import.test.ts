import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import type {
  HerdrFile,
  HerdrGraph,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { buildGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/graph";
import { discoverHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/discover";
import { componentDeclarations } from "@/vite-plus/plugins/unplugin-herdr-components/declarations";
import herdrComponents, {
  injectComponentImports,
} from "@/vite-plus/plugins/unplugin-herdr-components/index";

const KEEP_AWAKE_MENU = {
  name: "KeepAwakeMenu",
  path: "src/app/components/footer/keep-awake/KeepAwakeMenu.herdr",
};

function graphOf(entries: readonly HerdrFile[]): HerdrGraph {
  return {
    byName: new Map(entries.map((entry) => [entry.name, entry])),
    views: new Set(),
    edges: new Map(),
    unused: [],
  };
}

function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof HerdrCompileError) {
      return error.message;
    }
    throw error;
  }
  throw new Error("expected a HerdrCompileError");
}

test.each([
  {
    name: "resolves a nested Component",
    graph: graphOf([KEEP_AWAKE_MENU]),
    source: '<script setup lang="ts"></script>\n<template>\n<KeepAwakeMenu />\n</template>',
    contains: [
      'import KeepAwakeMenu from "@/app/components/footer/keep-awake/KeepAwakeMenu.herdr";',
    ],
    absent: "",
    unchanged: false,
  },
  {
    name: "does not import a lazy tag",
    graph: graphOf([KEEP_AWAKE_MENU]),
    source: '<script setup lang="ts"></script>\n<template>\n<KeepAwakeMenu lazy />\n</template>',
    contains: [],
    absent: "import KeepAwakeMenu",
    unchanged: true,
  },
  {
    name: "treats a Component function declared in the script as known",
    graph: graphOf([KEEP_AWAKE_MENU]),
    source:
      '<script setup lang="ts">\nexport function Local() { return <div />; }\nconst view = <Local />;\n</script>\n<template>\n<div />\n</template>',
    contains: [],
    absent: "import Local",
    unchanged: true,
  },
  {
    name: "keeps an explicit import",
    graph: graphOf([KEEP_AWAKE_MENU]),
    source:
      '<script setup lang="ts">\nimport KeepAwakeMenu from "./KeepAwakeMenu.herdr";\n</script>\n<template>\n<KeepAwakeMenu />\n</template>',
    contains: [],
    absent: "",
    unchanged: true,
  },
  {
    name: "resolves a Component used only in script JSX",
    graph: graphOf([KEEP_AWAKE_MENU]),
    source:
      '<script setup lang="ts">\nfunction body() { return <KeepAwakeMenu overlay="x" />; }\n</script>\n<template>\n<div />\n</template>',
    contains: [
      'import KeepAwakeMenu from "@/app/components/footer/keep-awake/KeepAwakeMenu.herdr";',
    ],
    absent: "",
    unchanged: false,
  },
  {
    name: "imports only what is used",
    graph: graphOf([
      { name: "A", path: "src/app/A.herdr" },
      { name: "B", path: "src/app/B.herdr" },
    ]),
    source: '<script setup lang="ts"></script>\n<template>\n<A />\n</template>',
    contains: ['import A from "@/app/A.herdr";'],
    absent: 'import B from "@/app/B.herdr";',
    unchanged: false,
  },
])("$name", ({ graph, source, contains, absent, unchanged }) => {
  const output = injectComponentImports(source, "x.herdr", graph);
  for (const fragment of contains) {
    expect(output).toContain(fragment);
  }
  if (absent) {
    expect(output).not.toContain(absent);
  }
  if (unchanged) {
    expect(output).toBe(source);
  }
});

test("tolerates jsx in the script while collecting imports", () => {
  const source =
    '<script setup lang="ts">\nconst badge = <div>hi</div>;\nimport KeepAwakeMenu from "./KeepAwakeMenu.herdr";\n</script>\n<template>\n<KeepAwakeMenu />\n</template>';
  expect(injectComponentImports(source, "x.herdr", graphOf([KEEP_AWAKE_MENU]))).toBe(source);
});

test("ignores .ts modules", () => {
  const source = "<template>\n<Foo />\n</template>";
  expect(messageOf(() => injectComponentImports(source, "x.herdr", graphOf([])))).toBe(
    "x.herdr:2:1 unknown Component Foo",
  );
});

test("duplicate name", () => {
  const files = [
    { name: "Status", path: "src/app/components/left-sidebar/Status.herdr" },
    { name: "Status", path: "src/app/components/terminal-panel/Status.herdr" },
  ];
  expect(messageOf(() => buildGraph(files, () => "<template><div /></template>"))).toBe(
    "src/app/components/terminal-panel/Status.herdr:1:1 Status is defined twice: " +
      "src/app/components/left-sidebar/Status.herdr and src/app/components/terminal-panel/Status.herdr",
  );
});

test("declarations", () => {
  expect(componentDeclarations(graphOf([KEEP_AWAKE_MENU]))).toContain(
    'KeepAwakeMenu: (typeof import("@/app/components/footer/keep-awake/KeepAwakeMenu.herdr"))["default"];',
  );
});

test("declarations file is current", () => {
  let files: HerdrFile[];
  try {
    files = discoverHerdr(".");
  } catch (error) {
    if ((error as { code?: string }).code !== "ENOENT") {
      throw error;
    }
    files = [];
  }
  const graph = buildGraph(files, (path) => readFileSync(path, "utf8"));
  const committed = readFileSync(
    fileURLToPath(new URL("../../../../types/herdr-components.d.ts", import.meta.url)),
    "utf8",
  );
  expect(committed).toBe(componentDeclarations(graph));
});

type TransformResult = { code: string; map: { sources: string[]; mappings: string } } | null;

function pluginTransform(): (code: string, id: string) => unknown {
  const plugin = herdrComponents.vite({ root: "." });
  const value = (plugin as { transform: unknown }).transform;
  const fn = typeof value === "function" ? value : (value as { handler: unknown }).handler;
  return fn as (code: string, id: string) => unknown;
}

test.each([
  {
    name: "no missing import returns null",
    code: '<script setup lang="ts">\nimport KeepAwakeMenu from "./KeepAwakeMenu.herdr";\n</script>\n<template>\n<KeepAwakeMenu />\n</template>',
    returnsNull: true,
  },
  {
    name: "inserted imports carry a map",
    code: '<script setup lang="ts"></script>\n<template>\n<KeepAwakeMenu />\n</template>',
    returnsNull: false,
  },
])("$name", ({ code, returnsNull }) => {
  const id = "src/app/Example.herdr";
  const result = pluginTransform()(code, id) as TransformResult;
  if (returnsNull) {
    expect(result).toBeNull();
    return;
  }
  expect(result?.code).toBe(injectComponentImports(code, id, graphOf([KEEP_AWAKE_MENU])));
  expect(result?.map.sources).toEqual([id]);
  expect(result === null ? "" : result.map.mappings).not.toBe("");
});

test("plugin is herdr:auto-import with enforce pre", () => {
  const plugin = herdrComponents.vite({ root: "." });
  expect(plugin).toMatchObject({ name: "herdr:auto-import", enforce: "pre" });
});
