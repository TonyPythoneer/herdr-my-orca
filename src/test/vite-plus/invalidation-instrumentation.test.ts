import assert from "node:assert/strict";
import { SourceMap } from "node:module";
import { parseSync } from "vite-plus";
import { Rolldown } from "vite-plus/pack";
import { test } from "vite-plus/test";
import { compileSfc } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/compile";
import {
  createDevtoolsInstrumentationPlugin,
  planNativeBuilderInstrumentation,
} from "@/vite-plus/config/instrumentation";

type Edit = { start: number; end: number; text: string; order: number };

class FakeMagicString {
  private readonly edits: Edit[] = [];
  private order = 0;

  constructor(private readonly source: string) {}

  appendLeft(index: number, text: string): this {
    this.edits.push({ start: index, end: index, text, order: this.order++ });
    return this;
  }

  appendRight(index: number, text: string): this {
    this.edits.push({ start: index, end: index, text, order: this.order++ });
    return this;
  }

  overwrite(start: number, end: number, text: string): this {
    this.edits.push({ start, end, text, order: this.order++ });
    return this;
  }

  remove(start: number, end: number): this {
    return this.overwrite(start, end, "");
  }

  toString(): string {
    const edits = [...this.edits].sort((left, right) =>
      left.start === right.start ? left.order - right.order : left.start - right.start,
    );
    let output = "";
    let sourceIndex = 0;
    for (const edit of edits) {
      output += this.source.slice(sourceIndex, edit.start);
      output += edit.text;
      sourceIndex = Math.max(sourceIndex, edit.end);
    }
    return output + this.source.slice(sourceIndex);
  }
}

function callNode(
  source: string,
  receiver: string,
  optional: boolean,
  objectType: "Identifier" | "ThisExpression" = "Identifier",
): Record<string, unknown> {
  const text = `${receiver}${optional ? "?." : "."}notify()`;
  const start = source.indexOf(text);
  assert.notEqual(start, -1);
  const propertyStart = start + receiver.length + (optional ? 2 : 1);
  return {
    type: "CallExpression",
    start,
    end: start + text.length,
    callee: {
      type: "MemberExpression",
      start,
      end: start + text.length - 2,
      computed: false,
      optional,
      object:
        objectType === "Identifier"
          ? { type: "Identifier", name: receiver, start, end: start + receiver.length }
          : { type: "ThisExpression", start, end: start + receiver.length },
      property: {
        type: "Identifier",
        name: "notify",
        start: propertyStart,
        end: propertyStart + 6,
      },
    },
    arguments: [],
  };
}

function programFor(source: string): Record<string, unknown> {
  const alias = "__orcaObserveInvalidationRequest";
  const body: Record<string, unknown>[] = [
    { type: "Identifier", name: alias, start: 6, end: 6 + alias.length },
  ];
  if (source.includes("cx.notify()")) body.push(callNode(source, "cx", false));
  if (source.includes("eventCx?.notify()")) body.push(callNode(source, "eventCx", true));
  if (source.includes("thing.notify()")) body.push(callNode(source, "thing", false));
  if (source.includes("this.notify()"))
    body.push(callNode(source, "this", false, "ThisExpression"));
  return {
    type: "Program",
    start: 0,
    end: source.length,
    body,
  };
}

function devtoolsProgramFor(source: string): Record<string, unknown> {
  const identifier = (name: string, start: number): Record<string, unknown> => ({
    type: "Identifier",
    name,
    start,
    end: start + name.length,
  });
  const memberCall = (receiver: string, method: string, start: number, end: number) => ({
    type: "CallExpression",
    start,
    end,
    callee: {
      type: "MemberExpression",
      start,
      end: end - 2,
      computed: false,
      optional: false,
      object: identifier(receiver, start),
      property: identifier(method, start + receiver.length + 1),
    },
    arguments: [],
  });
  const importStart = source.indexOf("exec");
  const sourceStart = source.indexOf('"herdr"');
  const spawnStart = source.indexOf("cx.spawn");
  const callbackStart = source.indexOf("(taskCx)");
  const spawnEnd = source.indexOf(");", spawnStart) + 1;
  const callbackEnd = spawnEnd - 1;
  const notifyStart = source.indexOf("taskCx.notify");
  const notifyEnd = notifyStart + "taskCx.notify()".length;
  const notify = memberCall("taskCx", "notify", notifyStart, notifyEnd);
  const callback = {
    type: "ArrowFunctionExpression",
    start: callbackStart,
    end: callbackEnd,
    body: notify,
  };
  const spawnCallee = {
    type: "MemberExpression",
    start: spawnStart,
    end: spawnStart + "cx.spawn".length,
    computed: false,
    optional: false,
    object: identifier("cx", spawnStart),
    property: identifier("spawn", spawnStart + 3),
  };
  const spawn = {
    type: "CallExpression",
    start: spawnStart,
    end: spawnEnd,
    callee: spawnCallee,
    arguments: [callback],
  };
  const cancellationStart = source.indexOf("task.cancel");
  const cancellationEnd = cancellationStart + "task.cancel()".length;
  const cancellation = memberCall("task", "cancel", cancellationStart, cancellationEnd);
  const execCallStart = source.lastIndexOf("exec(");
  const execCallEnd = source.indexOf(")", execCallStart) + 1;
  return {
    type: "Program",
    start: 0,
    end: source.length,
    body: [
      {
        type: "ImportDeclaration",
        start: 0,
        end: source.indexOf("\n"),
        importKind: "value",
        source: { type: "Literal", value: "herdr", start: sourceStart, end: sourceStart + 7 },
        specifiers: [
          {
            type: "ImportSpecifier",
            imported: identifier("exec", importStart),
            local: identifier("exec", importStart),
            start: importStart,
            end: importStart + 4,
          },
        ],
      },
      spawn,
      cancellation,
      {
        type: "CallExpression",
        start: execCallStart,
        end: execCallEnd,
        callee: identifier("exec", execCallStart),
        arguments: [],
      },
    ],
  };
}

function transform(source: string, id: string): { output: string; original: FakeMagicString } {
  const plugin = createDevtoolsInstrumentationPlugin("/repo");
  const original = new FakeMagicString(source);
  const program = programFor(source);
  const result = plugin.transform.handler.call(
    {
      parse: () => program,
      error: (message: string): never => {
        throw new Error(message);
      },
    },
    source,
    id,
    { ast: program, magicString: original },
  );
  assert.ok(result);
  assert.equal(result.code, original);
  return { output: original.toString(), original };
}

test("rewrites only direct context notify calls with collision-safe source ids", () => {
  const source = [
    "const __orcaObserveInvalidationRequest = true;",
    "cx.notify();",
    "eventCx?.notify();",
    "thing.notify();",
    "this.notify();",
  ].join("\n");
  const { output } = transform(source, "/repo/src/app/sample.ts");

  assert.match(output, /observeInvalidationRequest as __orcaObserveInvalidationRequest\$1/);
  assert.match(
    output,
    /__orcaObserveInvalidationRequest\$1\("src\/app\/sample\.ts#L2:C1", cx, \(\) => cx\.notify\(\)\)/,
  );
  assert.match(
    output,
    /__orcaObserveInvalidationRequest\$1\("src\/app\/sample\.ts#L3:C1", eventCx, \(\) => eventCx\?\.notify\(\), true\)/,
  );
  assert.match(output, /thing\.notify\(\);/);
  assert.match(output, /this\.notify\(\);/);
});

test("does not instrument tests or the recorder module", () => {
  const source = "cx.notify();";
  const plugin = createDevtoolsInstrumentationPlugin("/repo");
  const program = programFor(source);
  const context = {
    parse: () => program,
    error: (message: string): never => {
      throw new Error(message);
    },
  };
  for (const id of [
    "/repo/src/test/example.test.ts",
    "/repo/src/devtools/observability/recorder.ts",
  ]) {
    const magicString = new FakeMagicString(source);
    const result = plugin.transform.handler.call(context, source, id, {
      ast: program,
      magicString,
    });
    assert.equal(result, null);
    assert.equal(magicString.toString(), source);
  }
});

test("type-only and unrelated host imports stay untouched", () => {
  const source = [
    'import type { exec } from "herdr";',
    'import { other } from "herdr";',
    "cx.notify();",
    'const x = exec("git", ["status"]);',
    "other();",
  ].join("\n");
  const { output } = transform(source, "/repo/src/app/sample.ts");
  assert.match(output, /exec\("git", \["status"\]\);/);
  assert.match(output, /other\(\);/);
  assert.match(output, /observeInvalidationRequest/);
});

test("a hashbang keeps its own line above the instrumentation", () => {
  const source = ["#!/usr/bin/env node", "cx.notify();"].join("\n");
  const { output } = transform(source, "/repo/src/app/sample.ts");
  assert.match(output, /\n#!\/usr\/bin\/env node\n/);
  assert.match(output, /#L2:C1/);
});

test("a computed notify member stays untouched beside a real one", () => {
  const source = ['cx["notify"]();', "cx.notify();"].join("\n");
  const { output } = transform(source, "/repo/src/app/sample.ts");
  assert.match(output, /cx\["notify"\]\(\);/);
  assert.match(output, /#L2:C1/);
});

test("instruments task lifecycles and imported Herdr command APIs", () => {
  const source = [
    'import { exec } from "herdr";',
    "cx.spawn((taskCx) => taskCx.notify());",
    "task.cancel();",
    'exec("git");',
  ].join("\n");
  const plugin = createDevtoolsInstrumentationPlugin("/repo");
  const program = devtoolsProgramFor(source);
  const original = new FakeMagicString(source);
  const result = plugin.transform.handler.call(
    {
      parse: () => program,
      error: (message: string): never => {
        throw new Error(message);
      },
    },
    source,
    "/repo/src/app/sample.ts",
    { ast: program, magicString: original },
  );
  assert.ok(result);
  const output = original.toString();

  assert.match(output, /import \{ exec as __orcaRaw_exec \} from "herdr"/);
  assert.match(output, /const exec = \(\.\.\.args\) => __orcaObserveApiCall\("herdr\.exec"/);
  assert.match(output, /__orcaObserveTaskSpawn\("src\/app\/sample\.ts#L2:C1", cx/);
  assert.match(
    output,
    /__orcaObserveTaskCallback\("src\/app\/sample\.ts#L2:C1", __orcaTaskId, __orcaTraceId/,
  );
  assert.match(output, /__orcaObserveInvalidationRequest\("src\/app\/sample\.ts#L2:C/);
  assert.match(output, /__orcaObserveTaskCancellation\("src\/app\/sample\.ts#L3:C1", task/);
});

const builderFixture = "src/app/builders.tsx";

function transformBuilders(
  source: string,
  profile: "production" | "profiling" | "debug" = "debug",
) {
  const { code: output, map } = compileSfc(source, builderFixture, {
    profile,
    layout: false,
    arity: new Map(),
  });
  assert.deepEqual(parseSync(builderFixture, output).errors, []);
  return { output, map };
}

test("resolves aliased host factories across functions and excludes shadowed bindings", () => {
  const source = [
    'import { div as box } from "gpui-kit";',
    'import { Button as Action, h_flex as row } from "gpui-base";',
    'import { div as other } from "other";',
    "box(); Action.new(actionId); row(); other();",
    "function parameter({ box }) { return box(); }",
    "function hoisted() { box(); if (condition) { var box = local; } }",
    "function lexical() { { box(); const box = local; } return box(); }",
    "try {} catch (box) { box(); }",
  ].join("\n");

  const { output } = transformBuilders(source);
  const factoryLocations = [
    ...output.matchAll(/, "(?:div|GpuiBaseButton|h_flex)", "(src\/app\/builders\.tsx#L\d+:C\d+)"/g),
  ].map((match) => match[1]);
  assert.deepEqual(factoryLocations, [
    "src/app/builders.tsx#L4:C1",
    "src/app/builders.tsx#L4:C8",
    "src/app/builders.tsx#L4:C30",
    "src/app/builders.tsx#L7:C59",
  ]);
});

test("keeps nested attachment spans mapped to their original receiver, method, and argument", () => {
  const source = [
    'import { div as box } from "gpui-kit";',
    "box().child(box()).children([box(), box()]);",
  ].join("\n");
  const { output, map } = transformBuilders(source);
  assert.match(output, /src\/app\/builders\.tsx#L2:C37/);
  const generated = output.split("\n").findIndex((line) => line.includes(".child("));
  const line = output.split("\n")[generated] ?? "";
  const sourceMap = new SourceMap(JSON.parse(map.toString()));
  for (const [text, originalColumn] of [
    ["box()", 0],
    [".child", 5],
    [".children", 18],
    ["box()", 36],
  ] as const) {
    const generatedColumn = originalColumn === 36 ? line.lastIndexOf(text) : line.indexOf(text);
    assert.notEqual(generatedColumn, -1);
    assert.deepEqual(sourceMap.findEntry(generated, generatedColumn), {
      name: undefined,
      generatedLine: generated,
      generatedColumn,
      originalLine: 1,
      originalColumn,
      originalSource: builderFixture,
    });
  }
});

test.for([
  ["an unknown call receiver", "custom().child(div());", 1],
  ["a variable receiver", "const element = div(); element.children(nativeChildren(children));", 1],
  ["a callback receiver", "div().when(flag, (el) => el.child(div()));", 1],
  ["a styling chain", "div().relative().mt(4).pt(7).child(div());", 1],
  ["a mapped children argument", "div().children(items.map(render));", 1],
  ["a semantic ID on an unknown receiver", 'custom().id("header--root");', 1],
  ["a sequence receiver", "(first, div()).child(div());", 1],
  ["an optional member", "div()?.child(div());", 0],
  ["an optional call", "div().child?.(div());", 0],
  ["an earlier optional link", "maybe?.el.child(div());", 0],
  ["a receiver after an optional call", "maybe?.child(div()).child(div());", 0],
  ["a super receiver", "class Row extends Base { m() { return super.child(div()); } }", 0],
  ["a spread argument", "div().children(...rows);", 0],
  ["two arguments", "div().child(div(), extra);", 0],
  ["a computed member", 'div()["child"](div());', 0],
] as const)("%s `%s` wraps %i receivers", ([, statement, wrapped]) => {
  const source = `import { div } from "gpui-kit";\n${statement}`;
  const { output } = transformBuilders(source);
  assert.equal(output.match(/__orcaObserveNativeBuilder(?:Method|Id)\(/g)?.length ?? 0, wrapped);
  assert.equal(transformBuilders(output).output, output);
});

test("leaves an unparenthesized sequence receiver unwrapped", () => {
  const source = 'import { div } from "gpui-kit";\n(first, div()).child(div());';
  const { program } = parseSync(builderFixture, source, { preserveParens: false });
  const { bindings } = planNativeBuilderInstrumentation(program, source, String);
  assert.deepEqual(bindings, [["observeNativeBuilder", "__orcaObserveNativeBuilder"]]);
});

test.for(["production", "profiling"] as const)("leaves builder code alone in %s", (profile) => {
  const source = 'import { div } from "gpui-kit";\ndiv().child(div());';
  assert.equal(transformBuilders(source, profile).output, source);
});

test("leaves native builder chains in TypeScript for the JSX compiler", () => {
  const source = 'import { div } from "gpui-kit";\ndiv().child(div());';
  const { program } = parseSync("/repo/src/app/builders.ts", source);
  const magicString = new Rolldown.RolldownMagicString(source);
  const result = createDevtoolsInstrumentationPlugin("/repo").transform.handler.call(
    {
      parse: () => program,
      error: (message) => {
        throw new Error(message);
      },
    },
    source,
    "/repo/src/app/builders.ts",
    { ast: program, magicString },
  );

  assert.equal(result, null);
  assert.equal(magicString.toString(), source);
});

test("preserves receiver, argument order, method return, and thrown value in transformed code", () => {
  const source = [
    'import { div as box } from "gpui-kit";',
    "const result = box().child(arg()).children([arg(), arg()]);",
  ].join("\n");
  const { output } = transformBuilders(source);
  const from = output.match(/import \{ ([^}]+) \} from "@\/devtools\/entries\/debug";/);
  assert.ok(from);
  const helpers = Object.fromEntries(
    (from[1] ?? "").split(", ").map((binding) => binding.split(" as ").reverse()),
  );
  const execute = new Function(
    "box",
    "arg",
    ...Object.keys(helpers),
    output.replace(/^import[^\n]+\n/gm, "") + "\nreturn result;",
  );
  const trace: string[] = [];
  const exception = new Error("from the native call");
  const result = {};
  let fail = false;
  const parent = {
    get child() {
      trace.push("get child");
      return function (this: unknown, argument: unknown) {
        assert.equal(this, parent);
        assert.equal(argument, result);
        trace.push("call child");
        if (fail) throw exception;
        return parent;
      };
    },
    get children() {
      trace.push("get children");
      return function (this: unknown, arguments_: unknown) {
        assert.equal(this, parent);
        assert.deepEqual(arguments_, [result, result]);
        trace.push("call children");
        return result;
      };
    },
  };
  const observers = {
    observeNativeBuilder(value: unknown) {
      trace.push("mark");
      return value;
    },
    observeNativeBuilderMethod(receiver: typeof parent, method: "child" | "children") {
      const invoke = receiver[method];
      return { [method]: (argument: unknown) => Reflect.apply(invoke, receiver, [argument]) };
    },
  };
  const run = () =>
    execute(
      () => {
        trace.push("factory");
        return parent;
      },
      () => {
        trace.push("argument");
        return result;
      },
      ...Object.values(helpers).map((name) => observers[name as keyof typeof observers]),
    );
  assert.equal(run(), result);
  assert.deepEqual(trace.splice(0), [
    "factory",
    "mark",
    "get child",
    "argument",
    "call child",
    "get children",
    "argument",
    "argument",
    "call children",
  ]);
  fail = true;
  assert.throws(run, (thrown) => thrown === exception);
  assert.deepEqual(trace, ["factory", "mark", "get child", "argument", "call child"]);
});

test("instruments the named trigger before it is passed to the native surface", () => {
  const { output } = transformBuilders(
    [
      'import { HoverCard } from "gpui-base";',
      'const root = HoverCard.new("hover").trigger(makeTrigger()).content(makeContent());',
    ].join("\n"),
  );
  assert.match(
    output,
    /__orcaObserveNativeBuilderMethod\([^\n]+, "trigger"\)\.trigger\(makeTrigger\(\)\)\.content\(makeContent\(\)\)/,
  );
});

test("tracks a root through the app's fluent chain and keeps semantic ID wrapping metadata-free", () => {
  const source = [
    'import { div } from "gpui-kit";',
    'const root = div().id("header--root").track_focus(focus).size_full().on_key_down(handler).when(true, (element) => element).child(div());',
  ].join("\n");
  const { output } = transformBuilders(source);
  assert.match(
    output,
    /__orcaObserveNativeBuilderId\(__orcaObserveNativeBuilder\(div\(\), "div", "src\/app\/builders\.tsx#L2:C14", "\.id\(\\"header--root\\"\)\.track_focus\(focus\)\.size_full\(\)\.on_key_down\(…\)\.when\(…\)"\)\)\.id\("header--root"\)/,
  );
  assert.match(output, /__orcaObserveNativeBuilderMethod\([^\n]+, "child"\)\.child\(/);

  const importLine = output.split("\n").find((line) => line.includes("@/devtools/entries/debug"));
  assert.ok(importLine);
  const helpers = Object.fromEntries(
    (importLine?.match(/\{ (.+) \}/)?.[1] ?? "")
      .split(", ")
      .map((binding) => binding.split(" as ").reverse()),
  );
  const child = { name: "child" };
  let attached: unknown;
  const root = {
    id(_value: unknown) {
      return this;
    },
    track_focus(_value: unknown) {
      return this;
    },
    size_full() {
      return this;
    },
    on_key_down(_value: unknown) {
      return this;
    },
    when(_condition: boolean, callback: (element: object) => object) {
      return callback(this);
    },
    child(value: unknown) {
      attached = value;
      return this;
    },
  };
  const builders: unknown[] = [root, child];
  const observers = {
    observeNativeBuilder(value: unknown) {
      return value;
    },
    observeNativeBuilderId(value: { id: (semanticId: unknown) => object }) {
      return { id: (semanticId: unknown) => value.id(semanticId) };
    },
    observeNativeBuilderMethod(receiver: object, method: "child" | "children") {
      const invoke = Reflect.get(receiver, method);
      return { [method]: (argument: unknown) => Reflect.apply(invoke, receiver, [argument]) };
    },
  };
  const runtimeObservers: Record<string, unknown> = observers;
  const execute = new Function(
    "div",
    "focus",
    "handler",
    ...Object.keys(helpers),
    output.replace(/^import[^\n]+\n/gm, "") + "\nreturn root;",
  );
  const result = execute(
    () => builders.shift(),
    {},
    () => undefined,
    ...Object.values(helpers).map((name) => runtimeObservers[name]),
  );
  assert.equal(result, root);
  assert.equal(attached, child);
});

test("keeps debug builder wrapping nested inside existing profiling instrumentation", () => {
  const source = 'import { div } from "gpui-kit";\ncx.spawn(div());';
  const { output: compiled } = transformBuilders(source);
  const { program } = parseSync(builderFixture, compiled);
  const magicString = new Rolldown.RolldownMagicString(compiled);
  createDevtoolsInstrumentationPlugin("/repo", "debug").transform.handler.call(
    {
      parse: () => program,
      error: (message) => {
        throw new Error(message);
      },
    },
    compiled,
    `/repo/${builderFixture}`,
    { ast: program, magicString },
  );
  const output = magicString.toString();
  assert.match(
    output,
    /__orcaObserveTaskCallback\([^\n]+\(__orcaObserveNativeBuilder\(div\(\), "div", "src\/app\/builders\.tsx#L2:C10"\)\)\)/,
  );
  assert.equal(transformBuilders(output).output, output);
});

function transformForProfile(source: string, profile: "debug" | "profiling"): string | null {
  const path = "src/app/stores/demo.ts";
  const { program } = parseSync(path, source);
  const magicString = new FakeMagicString(source);
  const result = createDevtoolsInstrumentationPlugin("/repo", profile).transform.handler.call(
    {
      parse: () => program,
      error: (message: string): never => {
        throw new Error(message);
      },
    },
    source,
    `/repo/${path}`,
    { ast: program, magicString },
  );
  if (!result) return null;
  const output = magicString.toString();
  assert.deepEqual(parseSync(path, output).errors, []);
  return output;
}

const sharedWriteSource = [
  'import { setShared, shared } from "herdr";',
  'export const save = (value) => setShared("demo.key", value);',
  'export const read = () => shared("demo.key");',
].join("\n");

test("records shared-state writes through the state-writes runtime in debug builds", () => {
  const output = transformForProfile(sharedWriteSource, "debug");
  assert.ok(output);
  assert.match(output, /import \{ setShared as __orcaRaw_setShared, shared \} from "herdr"/);
  assert.match(
    output,
    /import \{ observeSharedWrite as __orcaObserveSharedWrite \} from "@\/devtools\/observability\/state-writes";/,
  );
  assert.match(
    output,
    /const setShared = \(\.\.\.args\) => __orcaObserveSharedWrite\("src\/app\/stores\/demo\.ts", __orcaRaw_setShared, \.\.\.args\);/,
  );
  assert.match(output, /setShared\("demo\.key", value\)/);
  assert.doesNotMatch(output, /observeApiCall/);
});

test("leaves shared-state writes unwrapped in profiling builds", () => {
  assert.equal(transformForProfile(sharedWriteSource, "profiling"), null);
});

test("wraps exec and setShared from one import with their own observers", () => {
  const output = transformForProfile(
    ['import { exec, setShared } from "herdr";', 'exec("git");', 'setShared("k", 1);'].join("\n"),
    "debug",
  );
  assert.ok(output);
  assert.match(output, /const exec = \(\.\.\.args\) => __orcaObserveApiCall\("herdr\.exec"/);
  assert.match(output, /const setShared = \(\.\.\.args\) => __orcaObserveSharedWrite\(/);
});
