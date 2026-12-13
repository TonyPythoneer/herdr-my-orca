import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import type { NativeJsxDiagnostic } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import { checkNativeJsx } from "@/vite-plus/tasks/check/native-jsx";

const cases: {
  name: string;
  diagnostics: NativeJsxDiagnostic[];
  expectedErrors: string[];
}[] = [
  { name: "no diagnostics", diagnostics: [], expectedErrors: [] },
  {
    name: "reports R2 location",
    diagnostics: [
      {
        rule: "R2",
        file: "src/app/example.tsx",
        line: 4,
        column: 7,
        message: "empty wrapper",
      },
    ],
    expectedErrors: ["src/app/example.tsx:4:7 R2 empty wrapper"],
  },
  {
    name: "reports R3 location",
    diagnostics: [
      {
        rule: "R3",
        file: "src/app/example.tsx",
        line: 8,
        column: 3,
        message: "nested flex",
      },
    ],
    expectedErrors: ["src/app/example.tsx:8:3 R3 nested flex"],
  },
  {
    name: "reports R4 location",
    diagnostics: [
      {
        rule: "R4",
        file: "src/app/example.tsx",
        line: 6,
        column: 9,
        message: "w has a numeric literal",
      },
    ],
    expectedErrors: ["src/app/example.tsx:6:9 R4 w has a numeric literal"],
  },
  {
    name: "does not report compiler build failures",
    diagnostics: [
      {
        rule: "spread",
        file: "src/app/example.tsx",
        line: 2,
        column: 1,
        message: "spread props are unsupported",
      },
    ],
    expectedErrors: [],
  },
];

test.each(cases)("checkNativeJsx: $name", ({ diagnostics, expectedErrors }) => {
  assert.deepEqual(checkNativeJsx(diagnostics).errors, expectedErrors);
});
