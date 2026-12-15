import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import type { BuildEntry } from "@/vite-plus/tasks/deploy/build-manifests";
import { entryChunks } from "@/vite-plus/tasks/deploy/entry-chunks";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const demo: BuildEntry = {
  source: "src/demo.ts",
  mod: "MOD__HEADER_ID",
  file: "main.js",
  output: "mods/orca/main.js",
  packName: "mods/orca/main",
};

function directoryOf(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "entry-chunks-"));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

test.each([
  {
    name: "entry with no imports has no chunks",
    files: { "mods/orca/main.js": "export const value = 1;\n" },
    expected: [] as string[],
    error: "",
  },
  {
    name: "reachable chunks through dynamic and static imports",
    files: {
      "mods/orca/main.js": "export const load = () => import(`./lazy-a-1.js`);\n",
      "mods/orca/lazy-a-1.js":
        'import { value } from "./main.js";\nimport { other } from "./lazy-b-2.js";\nexport const loaded = other + String(value);\n',
      "mods/orca/lazy-b-2.js": "export const other = 2;\n",
    },
    expected: ["mods/orca/lazy-a-1.js", "mods/orca/lazy-b-2.js"],
    error: "",
  },
  {
    name: "unreferenced file in the mod folder is not a chunk",
    files: {
      "mods/orca/main.js": "export const value = 1;\n",
      "mods/orca/lazy-unreferenced-3.js": "export const other = 2;\n",
    },
    expected: [] as string[],
    error: "",
  },
  {
    name: "non-literal dynamic import throws",
    files: {
      "mods/orca/main.js": "export const load = (name) => import(name);\n",
    },
    expected: [] as string[],
    error: "non-literal dynamic import",
  },
])("$name", ({ files, expected, error }) => {
  const root = directoryOf(files);
  expect(existsSync(root)).toBe(true);
  if (error) {
    expect(() => entryChunks(root, [demo])).toThrow(error);
    return;
  }
  expect(entryChunks(root, [demo])).toEqual(expected);
});
