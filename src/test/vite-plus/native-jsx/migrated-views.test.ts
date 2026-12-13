import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { methodArity } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/generate-types";
import { compileNativeJsx } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";

const ARITY = methodArity(readFileSync("src/types/herdr/host.d.ts", "utf8"));

const normalize = (code: string): string => code.replace(/\s+/g, " ").trim();

type MigratedViewCase = {
  file: string;
  chains: readonly string[];
};

const CASES: readonly MigratedViewCase[] = [
  {
    file: "src/app/components/left-sidebar/project-folder-review-view.tsx",
    chains: [
      "v_flex().gap(4).flex_1().min_h(0).overflow_y_scroll()",
      "h_flex().gap(8).items_center().justify_end()",
      'withProp(div().p(8).text_size(12), "text_color", theme.muted).role("paragraph").child("No Git repositories found. Open this folder as a folder project?")',
    ],
  },
  {
    file: "src/vite-plus/inject/devtools/devtools-view.tsx",
    chains: [
      "TabBar({ model: model, colors: colors, onModeChange: onModeChange, onClose: onClose })",
      "SourceSection({ details: details, colors: colors, onCopySource: onCopySource, onOpenInEditor: onOpenInEditor })",
    ],
  },
];

test.concurrent.each(CASES)("$file compiles into native builder calls", ({ file, chains }) => {
  const result = compileNativeJsx(readFileSync(file, "utf8"), file, {
    profile: "production",
    layout: false,
    arity: ARITY,
  });
  const code = normalize(result.code);
  expect(result.diagnostics).toEqual([]);
  for (const chain of chains) expect(code).toContain(normalize(chain));
  expect(code).not.toContain("style={{");
});
