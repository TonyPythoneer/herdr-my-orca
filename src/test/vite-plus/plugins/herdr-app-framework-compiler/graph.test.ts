import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { buildGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/graph";
import { discoverHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/discover";

function nameOf(path: string): string {
  const base = path.split("/").pop() ?? path;
  return base.endsWith(".herdr") ? base.slice(0, -".herdr".length) : base;
}

function graphOf(files: Record<string, string>) {
  const list = Object.keys(files)
    .sort()
    .map((path) => ({ path, name: nameOf(path) }));
  return buildGraph(list, (path) => {
    const source = files[path];
    if (source === undefined) throw new Error(`missing fixture ${path}`);
    return source;
  });
}

function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof HerdrCompileError) return error.message;
    throw error;
  }
  throw new Error("expected a HerdrCompileError");
}

function sfc(template: string, script = ""): string {
  const body = script ? `<script setup lang="ts">${script}</script>\n` : "";
  return `${body}<template>${template}</template>`;
}

test("nested directory", () => {
  const root = mkdtempSync(join(tmpdir(), "herdr-graph-"));
  try {
    const nested = join(root, "src/app/components/footer/keep-awake");
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(nested, "KeepAwake.herdr"), sfc("<div />"));
    writeFileSync(join(root, "src/app/A.herdr"), sfc("<KeepAwake />"));
    const discovered = discoverHerdr(root);
    expect(discovered).toEqual([
      { path: "src/app/A.herdr", name: "A" },
      { path: "src/app/components/footer/keep-awake/KeepAwake.herdr", name: "KeepAwake" },
    ]);
    const graph = buildGraph(discovered, (path) => {
      const source = { "src/app/A.herdr": sfc("<KeepAwake />") }[path];
      return source ?? sfc("<div />");
    });
    expect(graph.byName.get("KeepAwake")?.path).toBe(discovered[1]!.path);
    expect(graph.edges.get("A")).toEqual(["KeepAwake"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("edges", () => {
  const graph = graphOf({
    "A.herdr": sfc("<B />"),
    "B.herdr": sfc("<div />"),
  });
  expect(graph.edges.get("A")).toEqual(["B"]);
  expect(graph.edges.get("B")).toEqual([]);
});

test("views", () => {
  const graph = graphOf({
    "src/app/layouts/main.herdr": sfc('<KeepAwake :role="X" />'),
    "src/app/components/KeepAwake.herdr": sfc("<div />"),
  });
  expect(graph.views.has("KeepAwake")).toBe(true);
  expect(graph.edges.get("src/app/layouts/main.herdr") ?? []).not.toContain("KeepAwake");
});

test("unused", () => {
  const graph = graphOf({
    "src/app/main.herdr": sfc("<A />"),
    "A.herdr": sfc("<B />"),
    "B.herdr": sfc("<div />"),
    "C.herdr": sfc("<div />"),
  });
  expect(graph.unused).toEqual(["C"]);
});

test("role-only component is not unused", () => {
  const graph = graphOf({
    "src/app/layouts/main.herdr": sfc('<KeepAwake :role="X" />'),
    "src/app/main.herdr": sfc("<div />"),
    "KeepAwake.herdr": sfc("<div />"),
  });
  expect(graph.unused).toEqual([]);
});

test("role reference in layout", () => {
  const graph = graphOf({
    "src/app/layouts/main.herdr": sfc('<Tabs :role="X" />'),
    "src/app/main.herdr": sfc("<div />", 'import Tabs from "@/app/regions/header/native-tab-bar";'),
  });
  expect(graph.edges.get("src/app/layouts/main.herdr") ?? []).not.toContain("Tabs");
});

test("native tag name is allowed as a role view", () => {
  const graph = graphOf({
    "src/app/components/header/Tabs.herdr": sfc("<div />"),
    "src/app/layouts/main.herdr": sfc('<Tabs :role="X" />'),
    "src/app/main.herdr": sfc("<div />"),
  });
  expect(graph.views.has("Tabs")).toBe(true);
  expect(graph.byName.get("Tabs")?.path).toBe("src/app/components/header/Tabs.herdr");
});

test("explicit import is known", () => {
  const graph = graphOf({
    "A.herdr": sfc("<Foo />", 'import Foo from "@/app/x";'),
  });
  expect(graph.edges.get("A")).toEqual([]);
});

test("duplicate name", () => {
  expect(
    messageOf(() =>
      graphOf({
        "src/app/components/left-sidebar/Status.herdr": sfc("<div />"),
        "src/app/components/terminal-panel/Status.herdr": sfc("<div />"),
      }),
    ),
  ).toBe(
    "src/app/components/terminal-panel/Status.herdr:1:1 Status is defined twice: " +
      "src/app/components/left-sidebar/Status.herdr and src/app/components/terminal-panel/Status.herdr",
  );
});

test.each([
  { path: "src/app/components/HerdrPage.herdr", name: "HerdrPage" },
  { path: "src/app/components/GpuiBaseButton.herdr", name: "GpuiBaseButton" },
])("reserved name $name", ({ path, name }) => {
  expect(messageOf(() => graphOf({ [path]: sfc("<div />") }))).toBe(
    `${path}:1:1 ${name} is a reserved name`,
  );
});

test("unknown component", () => {
  expect(messageOf(() => graphOf({ "A.herdr": sfc("<Foo />") }))).toBe(
    "A.herdr:1:11 unknown Component Foo",
  );
});

test("cycle", () => {
  expect(
    messageOf(() =>
      graphOf({
        "A.herdr": sfc("<B />"),
        "B.herdr": sfc("<A />"),
      }),
    ),
  ).toBe("A.herdr:1:1 Component cycle: A → B → A");
});
