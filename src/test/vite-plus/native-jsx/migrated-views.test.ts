import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { methodArity } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/generate-types";
import { compileNativeJsx } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import { compileComponent } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/component";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";

const ARITY = methodArity(readFileSync("src/types/herdr/host.d.ts", "utf8"));

const normalize = (code: string): string => code.replace(/\s+/g, " ").trim();

type MigratedViewCase = {
  file: string;
  chains: readonly string[];
};

const CASES: readonly MigratedViewCase[] = [
  {
    file: "src/app/components/left-sidebar/ProjectFolderReviewRepositoryList.herdr",
    chains: [
      "v_flex().gap(4).flex_1().min_h(0).overflow_y_scroll()",
      'withProp(div().p(8).text_size(12), "text_color", props.theme.muted).role("paragraph")',
    ],
  },
  {
    file: "src/app/components/left-sidebar/ProjectFolderReviewActions.herdr",
    chains: ["h_flex().gap(8).items_center().justify_end()"],
  },
  {
    file: "src/vite-plus/inject/devtools/DevtoolsView.herdr",
    chains: [
      "TabBar({ model: model, colors: colors, onModeChange: onModeChange, onRequestClose: onClose })",
      "SourceSection({ details: details, colors: colors, onCopySource: onCopySource, onOpenInEditor: onOpenInEditor })",
    ],
  },
];

function compiledCode(file: string): string {
  const source = readFileSync(file, "utf8");
  if (file.endsWith(".herdr")) {
    return compileComponent(parseHerdr(source, file), {
      kind: "function",
      profile: "production",
      arity: ARITY,
    }).code;
  }
  const result = compileNativeJsx(source, file, {
    profile: "production",
    layout: false,
    arity: ARITY,
  });
  expect(result.diagnostics).toEqual([]);
  return result.code;
}

test.concurrent.each(CASES)("$file compiles into native builder calls", ({ file, chains }) => {
  const code = normalize(compiledCode(file));
  for (const chain of chains) expect(code).toContain(normalize(chain));
  expect(code).not.toContain("style={{");
});
