import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseSync } from "vite-plus";
import { Rolldown } from "vite-plus/pack";
import { test } from "vite-plus/test";
import { compileNativeJsx } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import { createDevtoolsInstrumentationPlugin } from "@/vite-plus/config/instrumentation";

function transform(root: string, source: string): string {
  const id = join(root, "src/app/builders.ts");
  const { program, errors } = parseSync(id, source);
  assert.deepEqual(errors, []);
  const magicString = new Rolldown.RolldownMagicString(source);
  createDevtoolsInstrumentationPlugin(root, "debug").transform.handler.call(
    {
      parse: () => program,
      error: (message) => {
        throw new Error(message);
      },
    },
    source,
    id,
    { ast: program, magicString },
  );
  const output = magicString.toString();
  assert.deepEqual(parseSync(id, output).errors, []);
  return output;
}

test("does not inject builder observations into UI TypeScript", () => {
  const output = transform(
    "/repo",
    'import { div } from "gpui-kit";\ndiv().p(16).gap(10).child("content");',
  );
  assert.equal(output, 'import { div } from "gpui-kit";\ndiv().p(16).gap(10).child("content");');
});

test.each([
  [
    "a styled native builder",
    "div().p(16).gap(10).bg(theme.popover);",
    ".p(16).gap(10).bg(theme.popover)",
  ],
  ["a JSX builder", "const el = <div />;", undefined],
] as const)(
  "keeps fluent style capture scoped to source builders: %s",
  (_name, statement, expected) => {
    const { code: output } = compileNativeJsx(
      `import { div } from "gpui-kit";\n${statement}`,
      "src/app/builders.tsx",
      { profile: "debug", layout: false, arity: new Map() },
    );
    const match = output.match(
      /__orcaObserveNativeBuilder\(div\(\), "div", "[^"]+", ("(?:[^"\\]|\\.)*")\)/,
    );
    assert.equal(match?.[1] ? (JSON.parse(match[1]) as string) : undefined, expected);
  },
);

test("inserts configured logpoints before block statements only", async () => {
  const root = await mkdtemp(join(tmpdir(), "logpoints-"));
  try {
    await mkdir(join(root, ".vite"), { recursive: true });
    await writeFile(
      join(root, ".vite/logpoints.json"),
      JSON.stringify([
        { file: "src/app/builders.ts", line: 3, expression: "count + 1" },
        { file: "src/app/builders.ts", line: 5, expression: "never" },
        { file: "src/app/other.ts", line: 2, expression: "other" },
        { file: "src/app/builders.ts", line: 4, expression: " " },
      ]),
    );
    const output = transform(
      root,
      [
        'import { div } from "gpui-kit";',
        "function render(count) {",
        "  const box = div();",
        "  if (count)",
        "    box.p(count);",
        "  return box;",
        "}",
      ].join("\n"),
    );
    assert.match(
      output,
      /__orcaObserveNativeBuilderLogpoint\("src\/app\/builders\.ts#L3", \(\) => \(count \+ 1\)\);\nconst box/,
    );
    assert.equal(output.match(/__orcaObserveNativeBuilderLogpoint\(/g)?.length, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

function componentNames(output: string): string[] {
  return [...output.matchAll(/__orcaObserveNativeBuilderComponent\("([^"]+)"/g)].map(
    (match) => match[1] ?? "",
  );
}

test.for([
  ["a function declaration", "function header() { return div(); }", ["header"]],
  [
    "every return of a function",
    "function row(a) { if (a) return div(); return null; }",
    ["row", "row"],
  ],
  ["an arrow function constant", "const footer = () => div();", ["footer"]],
  ["an arrow returning an object literal", "const data = () => ({ a: 1 });", ["data"]],
  ["an arrow returning a sequence", "const pair = () => (first(), div());", ["pair"]],
  ["a class method", "class Tabs { render() { return div(); } }", ["Tabs.render"]],
  [
    "an inner named function only once",
    "function outer() { function inner() { return div(); } return inner(); }",
    ["inner", "outer"],
  ],
  ["anonymous callbacks", "list.map((item) => div());", []],
  ["async functions", "async function load() { return div(); }", []],
  ["generators", "function* rows() { return div(); }", []],
  ["getters", "class Box { get root() { return div(); } }", []],
  ["a function styling its parameter", "function box(el) { return el.border_1().p(2); }", []],
  ["a parameter returned as is", "const pass = (el) => el;", []],
  ["a default parameter", "function pad(el = div()) { return el.p(1); }", []],
  [
    "a new element built from a parameter",
    "function label(text) { return div().child(text); }",
    ["label"],
  ],
] as const)("marks the returns of %s", ([, statement, expected]) => {
  const output = transform("/repo", `import { div } from "gpui-kit";\n${statement}`);
  assert.deepEqual(componentNames(output), expected);
});

test.each([
  { file: "src/app/runtime/native-orca.ts", expected: [] },
  { file: "src/vite-plus/inject/devtools/pick-highlight.tsx", expected: ["box"] },
])("component markers for $file", ({ file, expected }) => {
  const id = join("/repo", file);
  const source = 'import { div } from "gpui-kit";\nexport function box() { return div(); }';
  const { program } = parseSync(id, source);
  const magicString = new Rolldown.RolldownMagicString(source);
  createDevtoolsInstrumentationPlugin("/repo", "debug").transform.handler.call(
    {
      parse: () => program,
      error: (message) => {
        throw new Error(message);
      },
    },
    source,
    id,
    { ast: program, magicString },
  );
  assert.deepEqual(componentNames(magicString.toString()), expected);
});

test("debug builds of a real DevTools file import the recorder and builder hooks", async () => {
  const file = "src/vite-plus/inject/devtools/native-devtools.tsx";
  const source = await readFile(file, "utf8");
  const { code } = compileNativeJsx(source, file, {
    profile: "debug",
    layout: false,
    arity: new Map(),
  });
  assert.ok(code.includes('from "@/vite-plus/inject/observability/recorder";'));
  assert.ok(code.includes('from "@/vite-plus/inject/entries/debug";'));
  assert.ok(code.includes(`observeComponentRender("${file}#L`));
  assert.ok(code.includes(`observeNativeBuilder(`));
});
