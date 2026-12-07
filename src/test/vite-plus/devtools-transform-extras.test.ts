import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseSync } from "vite-plus";
import { Rolldown } from "vite-plus/pack";
import { test } from "vite-plus/test";
import { createDevtoolsInstrumentationPlugin } from "@/vite-plus/config/instrumentation";

function transform(root: string, source: string): string {
  const id = join(root, "src/ui/builders.ts");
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

function styleOf(output: string): string | undefined {
  const match = output.match(
    /__orcaObserveNativeBuilder\(div\(\), "div", "[^"]+", ("(?:[^"\\]|\\.)*")\)/,
  );
  return match?.[1] ? (JSON.parse(match[1]) as string) : undefined;
}

test.for([
  ["no chained methods", "div().child(x);", undefined],
  ["style methods", "div().p(16).gap(10).bg(theme.popover);", ".p(16).gap(10).bg(theme.popover)"],
  ["zero-argument methods", "div().relative().flex_1();", ".relative().flex_1()"],
  ["skipped attachments", "div().child(x).p(4).children([y]);", ".p(4)"],
  [
    "hidden handler arguments",
    "div().on_click(go).when(open, (el) => el);",
    ".on_click(…).when(…)",
  ],
  [
    "a long argument",
    `div().id(${JSON.stringify("x".repeat(50))});`,
    `.id(${JSON.stringify("x".repeat(50)).slice(0, 40)}…)`,
  ],
] as const)("records the style chain for %s", ([, statement, expected]) => {
  const output = transform("/repo", `import { div } from "gpui-kit";\n${statement}`);
  assert.equal(styleOf(output), expected);
});

test("inserts configured logpoints before block statements only", async () => {
  const root = await mkdtemp(join(tmpdir(), "logpoints-"));
  try {
    await mkdir(join(root, ".vite"), { recursive: true });
    await writeFile(
      join(root, ".vite/logpoints.json"),
      JSON.stringify([
        { file: "src/ui/builders.ts", line: 3, expression: "count + 1" },
        { file: "src/ui/builders.ts", line: 5, expression: "never" },
        { file: "src/ui/other.ts", line: 2, expression: "other" },
        { file: "src/ui/builders.ts", line: 4, expression: " " },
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
      /__orcaObserveNativeBuilderLogpoint\("src\/ui\/builders\.ts#L3", \(\) => \(count \+ 1\)\);\nconst box/,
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

test("keeps runtime and DevTools files free of component markers", () => {
  for (const file of [
    "src/ui/runtime/native-orca.ts",
    "src/vite-plus/inject/devtools/pick-highlight.ts",
  ]) {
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
    assert.deepEqual(componentNames(magicString.toString()), []);
  }
});
