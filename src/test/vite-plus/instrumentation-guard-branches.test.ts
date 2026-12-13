import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseSync } from "vite-plus";
import { Rolldown } from "vite-plus/pack";
import { test } from "vite-plus/test";
import { compileNativeJsx } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import {
  createDevtoolsInstrumentationPlugin,
  planNativeBuilderInstrumentation,
} from "@/vite-plus/config/instrumentation";

type Node = Record<string, unknown> & { type: string };

const ident = (name: string, start = 0): Node => ({
  type: "Identifier",
  name,
  start,
  end: start + name.length,
});

function parse(source: string, id = "/repo/src/app/sample.ts"): Node {
  const { program, errors } = parseSync(id, source);
  assert.deepEqual(errors, []);
  return program as unknown as Node;
}

type RunOptions = {
  root?: string;
  profile?: "debug" | "profiling";
  id?: string;
  mutate?: (program: Node) => void;
  ast?: unknown;
  magicString?: boolean;
};

function run(source: string, options: RunOptions = {}): { output: string; result: unknown } {
  const id = options.id ?? "/repo/src/app/sample.ts";
  const program = options.ast ? undefined : parse(source, id);
  if (program && options.mutate) options.mutate(program);
  const magicString = new Rolldown.RolldownMagicString(source);
  const plugin = createDevtoolsInstrumentationPlugin(options.root ?? "/repo", options.profile);
  const meta = {
    ast: options.ast ?? program,
    ...(options.magicString === false ? {} : { magicString }),
  };
  const result = plugin.transform.handler.call(
    {
      parse: () => program,
      error: (message: string): never => {
        throw new Error(message);
      },
    },
    source,
    id,
    meta,
  );
  return { output: magicString.toString(), result };
}

function runExpectingError(source: string, options: RunOptions = {}): void {
  const id = options.id ?? "/repo/src/app/sample.ts";
  const program = (options.ast ?? parse(source, id)) as Node;
  if (options.mutate) options.mutate(program);
  const plugin = createDevtoolsInstrumentationPlugin(options.root ?? "/repo", options.profile);
  const meta = {
    ast: program,
    ...(options.magicString === false
      ? {}
      : { magicString: new Rolldown.RolldownMagicString(source) }),
  };
  assert.throws(
    () =>
      plugin.transform.handler.call(
        {
          parse: () => program,
          error: (message: string): never => {
            throw new Error(message);
          },
        },
        source,
        id,
        meta,
      ),
    (error: Error) => {
      assert.match(error.message, options.expect ?? /./);
      return true;
    },
  );
}

test("host API imports wrap value imports only, including literal names", () => {
  const source = [
    'import herdrDefault from "herdr";',
    'import type { exec as typeExec } from "herdr";',
    'import { open, exec as renamedExec, type helper as typeHelper, "run" as literalRun } from "herdr";',
    "cx.notify();",
    'renamedExec("git");',
    "herdrDefault();",
  ].join("\n");
  const { output } = run(source, {
    mutate(program) {
      const declaration = program.body[2] as Node;
      (declaration.specifiers as Node[]).push({
        type: "ImportSpecifier",
        importKind: "value",
        start: 0,
        end: 0,
        imported: { type: "Literal", value: 7, start: 0, end: 0 },
        local: ident("weirdImport"),
      });
    },
  });
  assert.match(
    output,
    /import \{ open, exec as __orcaRaw_exec, type helper as typeHelper, "run" as __orcaRaw_run \} from "herdr";/,
  );
  assert.match(
    output,
    /const renamedExec = \(\.\.\.args\) => __orcaObserveApiCall\("herdr\.exec", "[^"]+", \(\) => __orcaRaw_exec\(\.\.\.args\)\);/,
  );
  assert.match(
    output,
    /const literalRun = \(\.\.\.args\) => __orcaObserveApiCall\$1\("herdr\.run", "[^"]+", \(\) => __orcaRaw_run\(\.\.\.args\)\);/,
  );
  assert.doesNotMatch(output, /const typeExec =/);
});

test("a single-line source places the observer import at the end", () => {
  const source = 'import { run } from "herdr";run()';
  const { output } = run(source);
  assert.match(output, /import \{ run as __orcaRaw_run \} from "herdr";run\(\)/);
  assert.match(
    output,
    /run\(\)\nimport \{ observeApiCall as __orcaObserveApiCall \} from "@\/vite-plus\/inject\/observability\/recorder";/,
  );
});

test("alias suffixes skip names already taken in the source", () => {
  const source = [
    "const __orcaObserveInvalidationRequest = 1;",
    "const __orcaObserveInvalidationRequest$1 = 2;",
    "cx.notify();",
    "eventCx?.notify();",
    'cx["notify"]();',
  ].join("\n");
  const { output } = run(source);
  assert.match(
    output,
    /__orcaObserveInvalidationRequest\$2\("src\/app\/sample\.ts#L3:C1", cx, \(\) => cx\.notify\(\)\)/,
  );
});

test.for([
  { name: "an id outside the root", id: "/elsewhere/src/app/sample.ts", expected: false },
  { name: "the root itself", id: "/repo", expected: false },
  { name: "a docs file", id: "/repo/docs/guide.md", expected: false },
  { name: "an id with a query", id: "/repo/src/app/sample.ts?raw=v1", expected: true },
])("maps $name to $expected", ({ id, expected }) => {
  const { result } = run("cx.notify();", { id });
  assert.equal(result !== null, expected);
});

test("a profiling build instruments without debug UI options", () => {
  const { result } = run("cx.notify();", { profile: "profiling" });
  assert.ok(result);
});

test("an invalid AST is reported as an error", () => {
  runExpectingError("cx.notify();", {
    ast: { type: "File" },
    expect: /invalid Oxc AST for src\/app\/sample\.ts/,
  });
});

test("a missing MagicString is reported as an error", () => {
  runExpectingError("cx.notify();", { magicString: false, expect: /did not provide MagicString/ });
});

test("a telemetry module without its exported function is an error", () => {
  runExpectingError("const other = 1;", {
    id: "/repo/src/app/stores/workspace/options.ts",
    expect: /telemetry point src\/app\/stores\/workspace\/options\.ts#writeOptions is missing/,
    mutate(program) {
      program.body.push(
        "junk",
        { type: "ExportNamedDeclaration", start: 0, end: 0, declaration: null },
        {
          type: "ExportNamedDeclaration",
          start: 0,
          end: 0,
          declaration: { type: "VariableDeclaration", start: 0, end: 0, declarations: "junk" },
        },
        {
          type: "ExportNamedDeclaration",
          start: 0,
          end: 0,
          declaration: {
            type: "VariableDeclaration",
            start: 0,
            end: 0,
            declarations: [
              { id: "junk", init: { type: "CallExpression", start: 0, end: 0 } },
              {
                id: ident("writeOptions"),
                init: { type: "CallExpression", start: 0, end: 0 },
              },
            ],
          },
        },
      );
    },
  });
});

test("a program without a statement list is an error", () => {
  runExpectingError("const other = 1;", {
    id: "/repo/src/app/stores/workspace/options.ts",
    expect: /telemetry point .*writeOptions is missing/,
    mutate(program) {
      program.body = "junk";
    },
  });
});

test("a hashbang keeps the instrumentation below it", () => {
  const source = ["#!/usr/bin/env node", "cx.notify();"].join("\n");
  const { output } = run(source, {
    mutate(program) {
      program.hashbang = { type: "Hashbang", start: 0, end: 19, value: "#!/usr/bin/env node" };
    },
  });
  assert.match(output, /#!\/usr\/bin\/env node\nimport/);
  assert.match(output, /#L2:C1/);
});

test("a store action wraps its exported function body", () => {
  const { output } = run("export function writeOptions(next) { return next; }", {
    id: "/repo/src/app/stores/workspace/options.ts",
  });
  assert.match(
    output,
    /return __orcaObserveStoreAction\("src\/app\/stores\/workspace\/options\.ts#writeOptions", \(\) => \{ return next; \}\);\}$/,
  );
});

test("storage telemetry wraps function and variable exports", () => {
  const source = [
    'export function readSettingsText() { return "text"; }',
    "export const writeSettingsText = (text) => { text.trim(); };",
    "export const helper = compute();",
  ].join("\n");
  const { output } = run(source, { id: "/repo/src/app/storage/disk/agent-settings.ts" });
  assert.match(
    output,
    /__orcaObserveStorageOperation\("storage\.read", "src\/app\/storage\/disk\/agent-settings\.ts#readSettingsText", \(\) => \{/,
  );
  assert.match(
    output,
    /__orcaObserveStorageOperation\$1\("storage\.write", "src\/app\/storage\/disk\/agent-settings\.ts#writeSettingsText", \(\) => \{/,
  );
  assert.match(output, /const helper = compute\(\);/);
});

test("a user action wraps the class method body", () => {
  const source = ["class AgentSettings {", "  toggleEnabled(next) { return next; }", "}"].join(
    "\n",
  );
  const { output } = run(source, {
    id: "/repo/src/app/pages/agent-settings/AgentSettings.herdr",
    mutate(program) {
      const body = (program.body[0] as Node).body as Node;
      (body.body as Node[]).unshift(
        "junk",
        { type: "MethodDefinition", start: 0, end: 0, key: "junk", value: ident("toggleEnabled") },
        {
          type: "MethodDefinition",
          start: 0,
          end: 0,
          key: ident("toggleEnabled"),
          value: null,
        },
      );
      program.body.unshift(
        "junk",
        { type: "ExportDefaultDeclaration", start: 0, end: 0, declaration: "junk" },
        { type: "ExportNamedDeclaration", start: 0, end: 0, declaration: null },
        { type: "ClassDeclaration", start: 0, end: 0, id: ident("AgentSettings"), body: "junk" },
        {
          type: "ClassDeclaration",
          start: 0,
          end: 0,
          id: null,
          body: { type: "ClassBody", start: 0, end: 0, body: "junk" },
        },
        {
          type: "ClassDeclaration",
          start: 0,
          end: 0,
          id: ident("SomeoneElse"),
          body: { type: "ClassBody", start: 0, end: 0, body: "junk" },
        },
      );
    },
  });
  assert.match(
    output,
    /return __orcaObserveUserAction\("src\/app\/pages\/agent-settings\/AgentSettings.herdr#toggleEnabled", this, \(\) => \{/,
  );
});

test("a class method with an unreadable body reports the point as missing", () => {
  runExpectingError("class AgentSettings {\n  toggleEnabled() { return 1; }\n}\n", {
    id: "/repo/src/app/pages/agent-settings/AgentSettings.herdr",
    expect: /telemetry point .*#toggleEnabled is missing/,
    mutate(program) {
      const body = (program.body[0] as Node).body as Node;
      (body.body as Node[]).unshift({
        type: "MethodDefinition",
        start: 0,
        end: 0,
        key: ident("toggleEnabled"),
        value: { type: "FunctionExpression", start: 0, end: 0, body: null },
      });
    },
  });
});

test("an exported class is found by the user action lookup", () => {
  const source = "export class AgentSettings {\n  toggleEnabled() { return 1; }\n}\n";
  const { output } = run(source, {
    id: "/repo/src/app/pages/agent-settings/AgentSettings.herdr",
  });
  assert.match(output, /__orcaObserveUserAction\(/);
});

test("component marking survives malformed functions and scopes", () => {
  const source = [
    'import { div } from "gpui-kit";',
    "function view() { return div(); }",
    "function patterns(a = 1, { b }, ...rest) { return b; }",
    "const anon = class { render() { return div(); } };",
  ].join("\n");
  const { output } = run(source, {
    mutate(program) {
      program.body.push(
        "junk",
        {
          type: "FunctionDeclaration",
          start: 0,
          end: 0,
          id: ident("hollow"),
          params: [],
          body: null,
        },
        {
          type: "FunctionDeclaration",
          start: 0,
          end: 0,
          id: ident("paramsJunk"),
          params: "junk",
          body: { type: "BlockStatement", start: 0, end: 0, body: [] },
        },
        {
          type: "FunctionDeclaration",
          start: 0,
          end: 0,
          id: ident("patternsGuard"),
          params: [
            "junk",
            { type: "AssignmentPattern", start: 0, end: 0, left: ident("a") },
            {
              type: "ObjectPattern",
              start: 0,
              end: 0,
              properties: [{ type: "Property", start: 0, end: 0, value: ident("b") }],
            },
            { type: "RestElement", start: 0, end: 0, argument: ident("rest") },
          ],
          body: {
            type: "BlockStatement",
            start: 0,
            end: 0,
            body: [
              {
                type: "ReturnStatement",
                start: 0,
                end: 0,
                argument: ident("jsx"),
              },
            ],
          },
        },
      );
      (program.body[1] as Node).parent = { deep: {} };
      program.custom = { plain: {} };
    },
  });
  assert.match(output, /__orcaObserveNativeBuilderComponent\("view",/);
  assert.match(output, /__orcaObserveNativeBuilderComponent\("patternsGuard",/);
  assert.match(output, /__orcaObserveNativeBuilderComponent\("render",/);
  assert.match(
    output,
    /__orcaObserveNativeBuilderComponent\("anon\.render",|__orcaObserveNativeBuilderComponent\("render",/,
  );
});

test("builder scans survive malformed specifiers, modules and declarations", () => {
  const source = [
    'import { div } from "gpui-kit";',
    "function scoped() { var held = 1; return div(); }",
    "function patterns(a = 1, { b }, ...rest) { return b; }",
  ].join("\n");
  const program = parse(source);
  const declarations = program.body[0] as Node;
  (declarations.specifiers as Node[]).push(
    "junk",
    {
      type: "ImportSpecifier",
      start: 0,
      end: 0,
      importKind: "value",
      imported: ident("div"),
      local: null,
    },
    {
      type: "ImportSpecifier",
      start: 0,
      end: 0,
      importKind: "type",
      imported: ident("Button"),
      local: ident("TB"),
    },
    {
      type: "ImportSpecifier",
      start: 0,
      end: 0,
      importKind: "value",
      imported: ident("notAFactory"),
      local: ident("nf"),
    },
    {
      type: "ImportSpecifier",
      start: 0,
      end: 0,
      importKind: "value",
      imported: null,
      local: ident("unnamed"),
    },
  );
  program.body.push(
    "junk",
    { type: "TSModuleDeclaration", start: 0, end: 0, id: ident("feature") },
    { type: "VariableDeclaration", start: 0, end: 0, kind: "let", declarations: "junk" },
    { type: "VariableDeclaration", start: 0, end: 0, kind: "let", declarations: ["junk"] },
    {
      type: "FunctionDeclaration",
      start: 0,
      end: 0,
      id: ident("mystery"),
      params: [{ type: "UnknownPattern", start: 0, end: 0 }],
      body: { type: "BlockStatement", start: 0, end: 0, body: [] },
    },
  );
  program.parent = { deep: {} };
  program.custom = { plain: {} };
  const { wrappers, bindings } = planNativeBuilderInstrumentation(
    program as never,
    source,
    (offset) => `#${offset}`,
  );
  assert.equal(wrappers.size, 1);
  assert.deepEqual(bindings, [["observeNativeBuilder", "__orcaObserveNativeBuilder"]]);
});

async function withTempRoot(body: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "instrumentation-"));
  try {
    await body(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("logpoints attach to switch case statements and skip malformed ones", async () => {
  await withTempRoot(async (root) => {
    await mkdir(join(root, ".vite"), { recursive: true });
    await writeFile(
      join(root, ".vite/logpoints.json"),
      JSON.stringify([
        { file: "src/app/logged.ts", line: 3, expression: "mark()" },
        { file: "src/app/logged.ts", line: 9, expression: "never" },
      ]),
    );
    const source = ["switch (value) {", "  case 1:", "    mark();", "}"].join("\n");
    const { output } = run(source, {
      root,
      id: join(root, "src/app/logged.ts"),
      mutate(program) {
        const statement = program.body[0] as Node;
        const caseNode = (statement.cases as Node[])[0] as Node;
        (caseNode.consequent as Node[]).push("junk");
      },
    });
    assert.match(
      output,
      /__orcaObserveNativeBuilderLogpoint\(".*src\/app\/logged\.ts#L3", \(\) => \(mark\(\)\)\);\nmark\(\);/,
    );
  });
});

test("a non-array logpoints file is ignored", async () => {
  await withTempRoot(async (root) => {
    await mkdir(join(root, ".vite"), { recursive: true });
    await writeFile(join(root, ".vite/logpoints.json"), JSON.stringify({ entries: [] }));
    const { result } = run("const x = 1;", { root, id: join(root, "src/app/logged.ts") });
    assert.equal(result, null);
  });
});

test("long style chains and long arguments are truncated", () => {
  const chain = Array.from(
    { length: 15 },
    () => '.bg("0123456789012345678901234567890123456789")',
  ).join("");
  const source = `import { div } from "gpui-kit";\ndiv()${chain};`;
  const { code } = compileNativeJsx(source, "src/app/builders.tsx", {
    profile: "debug",
    layout: false,
    arity: new Map(),
  });
  const style = code.match(
    /__orcaObserveNativeBuilder\(div\(\), "div", "[^"]+", ("(?:[^"\\]|\\.)*")\)/,
  )?.[1];
  assert.ok(style);
  const parsed = JSON.parse(style) as string;
  assert.ok(parsed.endsWith("…"));
  assert.ok(parsed.length <= 601);
});

test("sources that already import the builder observer are skipped", () => {
  const source = [
    'import { observeNativeBuilder as __orcaObserveNativeBuilder } from "@/vite-plus/inject/entries/debug";',
    'import { div } from "gpui-kit";',
    "div();",
  ].join("\n");
  const program = parse(source);
  const { wrappers, bindings } = planNativeBuilderInstrumentation(
    program as never,
    source,
    (offset) => `#${offset}`,
  );
  assert.equal(wrappers.size, 0);
  assert.deepEqual(bindings, []);
});

test("a literal observer import also skips the builder scan", () => {
  const source = [
    'import { observeNativeBuilderId as __orcaObserveNativeBuilderId } from "@/vite-plus/inject/entries/debug";',
    'import { div } from "gpui-kit";',
    "div();",
  ].join("\n");
  const program = parse(source);
  const declaration = program.body[0] as Node;
  const specifier = (declaration.specifiers as Node[])[0] as Node;
  specifier.imported = { type: "Literal", value: "observeNativeBuilderId", start: 0, end: 0 };
  (declaration.specifiers as Node[]).unshift({
    type: "ImportSpecifier",
    importKind: "value",
    start: 0,
    end: 0,
    imported: null,
    local: ident("__orcaObserveNativeBuilderOther"),
  });
  const { wrappers } = planNativeBuilderInstrumentation(
    program as never,
    source,
    (offset) => `#${offset}`,
  );
  assert.equal(wrappers.size, 0);
});

test("attachment chains stop where the optional receiver link is unreadable", () => {
  const code = 'import { div } from "gpui-kit";\nfoo().child(x);';
  const innerStart = code.indexOf("foo()");
  const program: Node = {
    type: "Program",
    start: 0,
    end: code.length,
    body: [
      {
        type: "ImportDeclaration",
        importKind: "value",
        start: 0,
        end: code.indexOf("\n"),
        source: { type: "Literal", value: "gpui-kit", start: 8, end: 19 },
        specifiers: [
          {
            type: "ImportSpecifier",
            importKind: "value",
            start: code.indexOf("div"),
            end: code.indexOf("div") + 3,
            imported: ident("div", code.indexOf("div")),
            local: ident("div", code.indexOf("div")),
          },
        ],
      },
      {
        type: "ExpressionStatement",
        start: innerStart,
        end: code.indexOf(";"),
        expression: {
          type: "CallExpression",
          start: innerStart,
          end: code.indexOf(";"),
          optional: false,
          callee: {
            type: "MemberExpression",
            start: innerStart,
            end: code.indexOf(".child"),
            computed: false,
            optional: false,
            object: {
              type: "CallExpression",
              start: innerStart,
              end: innerStart + 5,
              optional: false,
              callee: null,
              arguments: [],
            },
            property: ident("child", code.indexOf(".child") + 1),
          },
          arguments: [ident("x", code.lastIndexOf("x"))],
        },
      },
    ],
  };
  const { wrappers } = planNativeBuilderInstrumentation(
    program as never,
    code,
    (offset) => `#${offset}`,
  );
  assert.equal(wrappers.size, 1);
  const [wrapper] = [...wrappers.values()];
  assert.ok(wrapper?.prefix.startsWith("__orcaObserveNativeBuilderMethod("));
});
test("a non-string import source registers no factories", () => {
  const source = 'import { div } from "gpui-kit";\ndiv();';
  const program = parse(source);
  const declaration = program.body[0] as Node;
  (declaration.source as Node).value = 42;
  const { wrappers, bindings } = planNativeBuilderInstrumentation(
    program as never,
    source,
    (offset) => `#${offset}`,
  );
  assert.equal(wrappers.size, 0);
  assert.deepEqual(bindings, []);
});

test("a style chain tolerates a call without an argument list", () => {
  const code = 'import { div } from "gpui-kit";\nroot().child();';
  const rootStart = code.indexOf("root()");
  const program: Node = {
    type: "Program",
    start: 0,
    end: code.length,
    body: [
      {
        type: "ImportDeclaration",
        importKind: "value",
        start: 0,
        end: code.indexOf("\n"),
        source: { type: "Literal", value: "gpui-kit", start: 8, end: 19 },
        specifiers: [
          {
            type: "ImportSpecifier",
            importKind: "value",
            start: code.indexOf("div"),
            end: code.indexOf("div") + 3,
            imported: ident("div", code.indexOf("div")),
            local: ident("div", code.indexOf("div")),
          },
        ],
      },
      {
        type: "ExpressionStatement",
        start: rootStart,
        end: code.indexOf(";"),
        expression: {
          type: "CallExpression",
          start: rootStart,
          end: code.indexOf(";"),
          optional: false,
          callee: {
            type: "MemberExpression",
            start: rootStart,
            end: code.indexOf(".child"),
            computed: false,
            optional: false,
            object: {
              type: "CallExpression",
              start: rootStart,
              end: rootStart + 6,
              optional: false,
              callee: ident("div", rootStart),
              arguments: [],
            },
            property: ident("child", code.indexOf(".child") + 1),
          },
          arguments: "junk",
        },
      },
    ],
  };
  const { wrappers } = planNativeBuilderInstrumentation(
    program as never,
    code,
    (offset) => `#${offset}`,
  );
  assert.equal(wrappers.size, 1);
});
