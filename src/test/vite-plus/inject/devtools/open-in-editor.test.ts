import { expect, test } from "vite-plus/test";
import { editorCommand } from "@/vite-plus/inject/devtools/open-in-editor";

const base = { sourceFiles: ["src/app/example.tsx"], root: "/repo" };

test.each([
  {
    name: "opens the file at the line and column with the default editor",
    sourceId: "src/app/example.tsx#L12:C5",
    options: base,
    expected: { command: "code", args: ["-g", "/repo/src/app/example.tsx:12:5"] },
  },
  {
    name: "uses the configured editor",
    sourceId: "src/app/example.tsx#L1:C1",
    options: { ...base, editor: "cursor" },
    expected: { command: "cursor", args: ["-g", "/repo/src/app/example.tsx:1:1"] },
  },
  {
    name: "rejects a file that was not observed",
    sourceId: "src/app/other.tsx#L1:C1",
    options: base,
    expected: { error: "Not an observed source location: src/app/other.tsx#L1:C1" },
  },
  {
    name: "rejects path traversal",
    sourceId: "src/../../etc/passwd#L1:C1",
    options: { ...base, sourceFiles: ["src/../../etc/passwd"] },
    expected: { error: "Not an observed source location: src/../../etc/passwd#L1:C1" },
  },
  {
    name: "rejects a build without a source root",
    sourceId: "src/app/example.tsx#L1:C1",
    options: { sourceFiles: base.sourceFiles },
    expected: { error: "This build has no source root to open files from" },
  },
])("$name", ({ sourceId, options, expected }) => {
  expect(editorCommand(sourceId, options)).toEqual(expected);
});
