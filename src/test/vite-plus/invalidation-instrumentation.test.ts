import assert from "node:assert/strict";
import { parseSync } from "vite-plus";
import { Rolldown } from "vite-plus/pack";
import { test } from "vite-plus/test";
import { createDevtoolsInstrumentationPlugin } from "@/vite-plus/config/instrumentation";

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

function productionProgramFor(source: string, observer: string): Record<string, unknown> {
  const profileImportEnd = source.indexOf("\n");
  const recorderImportStart = profileImportEnd + 1;
  const recorderImportEnd = source.indexOf("\n", recorderImportStart);
  const testStart = source.indexOf("BUILD_PROFILE", recorderImportEnd);
  const productionStart = source.indexOf('"production"', testStart);
  const productionEnd = productionStart + '"production"'.length;
  const conditionalEnd = source.indexOf(";", testStart);
  const consequentStart = source.indexOf("write()", testStart);
  const alternateStart = source.indexOf(`${observer}("id", write)`, testStart);
  const alternateEnd = alternateStart + `${observer}("id", write)`.length;
  const identifier = (name: string, start: number): Record<string, unknown> => ({
    type: "Identifier",
    name,
    start,
    end: start + name.length,
  });
  const call = (callee: string, start: number, end: number): Record<string, unknown> => ({
    type: "CallExpression",
    callee: identifier(callee, start),
    arguments: [],
    start,
    end,
  });
  return {
    type: "Program",
    start: 0,
    end: source.length,
    body: [
      {
        type: "ImportDeclaration",
        start: 0,
        end: profileImportEnd,
        source: { type: "Literal", value: "@/observability/profile", start: 0, end: 0 },
      },
      {
        type: "ImportDeclaration",
        start: recorderImportStart,
        end: recorderImportEnd,
        source: { type: "Literal", value: "@/observability/recorder", start: 0, end: 0 },
      },
      {
        type: "ConditionalExpression",
        start: testStart,
        end: conditionalEnd,
        test: {
          type: "BinaryExpression",
          left: identifier("BUILD_PROFILE", testStart),
          operator: "===",
          right: {
            type: "Literal",
            value: "production",
            start: productionStart,
            end: productionEnd,
          },
          start: testStart,
          end: productionEnd,
        },
        consequent: call("write", consequentStart, consequentStart + "write()".length),
        alternate: call(observer, alternateStart, alternateEnd),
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

function transformProduction(source: string, id: string, observer: string): string {
  const plugin = createDevtoolsInstrumentationPlugin("/repo", "production");
  const original = new FakeMagicString(source);
  const program = productionProgramFor(source, observer);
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
  return original.toString();
}

test("rewrites only direct context notify calls with collision-safe source ids", () => {
  const source = [
    "const __orcaObserveInvalidationRequest = true;",
    "cx.notify();",
    "eventCx?.notify();",
    "thing.notify();",
    "this.notify();",
  ].join("\n");
  const { output } = transform(source, "/repo/src/ui/sample.ts");

  assert.match(output, /observeInvalidationRequest as __orcaObserveInvalidationRequest\$1/);
  assert.match(
    output,
    /__orcaObserveInvalidationRequest\$1\("src\/ui\/sample\.ts#L2:C1", cx, \(\) => cx\.notify\(\)\)/,
  );
  assert.match(
    output,
    /__orcaObserveInvalidationRequest\$1\("src\/ui\/sample\.ts#L3:C1", eventCx, \(\) => eventCx\?\.notify\(\), true\)/,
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
  for (const id of ["/repo/src/test/example.test.ts", "/repo/src/observability/recorder.ts"]) {
    const magicString = new FakeMagicString(source);
    const result = plugin.transform.handler.call(context, source, id, {
      ast: program,
      magicString,
    });
    assert.equal(result, null);
    assert.equal(magicString.toString(), source);
  }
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
    "/repo/src/ui/sample.ts",
    { ast: program, magicString: original },
  );
  assert.ok(result);
  const output = original.toString();

  assert.match(output, /import \{ exec as __orcaRaw_exec \} from "herdr"/);
  assert.match(output, /const exec = \(\.\.\.args\) => __orcaObserveApiCall\("herdr\.exec"/);
  assert.match(output, /__orcaObserveTaskSpawn\("src\/ui\/sample\.ts#L2:C1", cx/);
  assert.match(
    output,
    /__orcaObserveTaskCallback\("src\/ui\/sample\.ts#L2:C1", __orcaTaskId, __orcaTraceId/,
  );
  assert.match(output, /__orcaObserveInvalidationRequest\("src\/ui\/sample\.ts#L2:C/);
  assert.match(output, /__orcaObserveTaskCancellation\("src\/ui\/sample\.ts#L3:C1", task/);
});

test.for([
  { file: "src/stores/workspace/options.ts", observer: "observeStoreAction" },
  { file: "src/storage/disk/agent-settings.ts", observer: "observeStorageOperation" },
])("prunes production observability branches for $file", ({ file, observer }) => {
  const source = [
    'import { BUILD_PROFILE } from "@/observability/profile";',
    `import { ${observer} } from "@/observability/recorder";`,
    `const result = BUILD_PROFILE === "production" ? write() : ${observer}("id", write);`,
  ].join("\n");
  const output = transformProduction(source, `/repo/${file}`, observer);

  assert.match(output, /const result = write\(\);/);
  assert.equal(output.includes("BUILD_PROFILE"), false);
  assert.equal(output.includes(observer), false);
  assert.equal(output.includes("@/observability/"), false);
});

test("prunes the debug action trace branch from production output", () => {
  const source = [
    'import { BUILD_PROFILE } from "@/observability/profile";',
    'import { startUserAction, withObservationTrace } from "@/observability/recorder";',
    'if (BUILD_PROFILE === "production") { save(); } else { withObservationTrace(startUserAction("action", this), save); }',
  ].join("\n");
  const firstImportEnd = source.indexOf("\n");
  const secondImportStart = firstImportEnd + 1;
  const secondImportEnd = source.indexOf("\n", secondImportStart);
  const ifStart = source.indexOf("if (");
  const testStart = source.indexOf("BUILD_PROFILE", ifStart);
  const productionStart = source.indexOf('"production"', testStart);
  const productionEnd = productionStart + '"production"'.length;
  const consequentStart = source.indexOf("{", testStart);
  const consequentEnd = source.indexOf("}", consequentStart) + 1;
  const alternateStart = source.indexOf("{", source.indexOf("else", consequentEnd));
  const alternateEnd = source.indexOf("}", alternateStart) + 1;
  const program = {
    type: "Program",
    start: 0,
    end: source.length,
    body: [
      {
        type: "ImportDeclaration",
        start: 0,
        end: firstImportEnd,
        source: { type: "Literal", value: "@/observability/profile", start: 0, end: 0 },
      },
      {
        type: "ImportDeclaration",
        start: secondImportStart,
        end: secondImportEnd,
        source: { type: "Literal", value: "@/observability/recorder", start: 0, end: 0 },
      },
      {
        type: "IfStatement",
        start: ifStart,
        end: alternateEnd,
        test: {
          type: "BinaryExpression",
          start: testStart,
          end: productionEnd,
          operator: "===",
          left: {
            type: "Identifier",
            name: "BUILD_PROFILE",
            start: testStart,
            end: testStart + 12,
          },
          right: {
            type: "Literal",
            value: "production",
            start: productionStart,
            end: productionEnd,
          },
        },
        consequent: { type: "BlockStatement", start: consequentStart, end: consequentEnd },
        alternate: { type: "BlockStatement", start: alternateStart, end: alternateEnd },
      },
    ],
  };
  const original = new FakeMagicString(source);
  const plugin = createDevtoolsInstrumentationPlugin("/repo", "production");
  const result = plugin.transform.handler.call(
    {
      parse: () => program,
      error: (message: string): never => {
        throw new Error(message);
      },
    },
    source,
    "/repo/src/ui/pages/agent-settings/native-agent-settings.ts",
    { ast: program, magicString: original },
  );

  assert.ok(result);
  assert.match(original.toString(), /\{ save\(\); \}/);
  assert.equal(original.toString().includes("startUserAction"), false);
  assert.equal(original.toString().includes("@/observability/"), false);
});

const builderFixture = "/repo/src/ui/builders.ts";

function transformBuilders(
  source: string,
  profile: "production" | "profiling" | "debug" = "debug",
  preserveParens = true,
) {
  const { program, errors } = parseSync(builderFixture, source, { preserveParens });
  assert.deepEqual(errors, []);
  const magicString = new Rolldown.RolldownMagicString(source);
  const result = createDevtoolsInstrumentationPlugin("/repo", profile).transform.handler.call(
    {
      parse: () => program,
      error: (message) => {
        throw new Error(message);
      },
    },
    source,
    builderFixture,
    { ast: program, magicString },
  );
  return { result, output: magicString.toString(), magicString };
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
    ...output.matchAll(/, "(?:div|Button|h_flex)", "(src\/ui\/builders\.ts#L\d+:C\d+)"/g),
  ].map((match) => match[1]);
  assert.deepEqual(factoryLocations, [
    "src/ui/builders.ts#L4:C1",
    "src/ui/builders.ts#L4:C8",
    "src/ui/builders.ts#L4:C30",
    "src/ui/builders.ts#L7:C59",
  ]);
});

test("keeps nested attachment spans mapped to their original receiver, method, and argument", () => {
  const source = [
    'import { div as box } from "gpui-kit";',
    "box().child(box()).children([box(), box()]);",
  ].join("\n");
  const { output, magicString } = transformBuilders(source);
  assert.match(output, /src\/ui\/builders\.ts#L2:C37/);
  const generated = output.split("\n").findIndex((line) => line.includes(".child("));
  const line = output.split("\n")[generated] ?? "";
  const mappings = magicString.generateDecodedMap({ source: builderFixture, hires: true }).mappings[
    generated
  ];
  for (const [text, originalColumn] of [
    ["box()", 0],
    [".child", 5],
    [".children", 18],
    ["box()", 36],
  ] as const) {
    const generatedColumn = originalColumn === 36 ? line.lastIndexOf(text) : line.indexOf(text);
    assert.notEqual(generatedColumn, -1);
    assert.deepEqual(
      mappings?.find(([column]) => column === generatedColumn),
      [generatedColumn, 0, 1, originalColumn],
    );
  }
});

test.for([
  ["an unknown call receiver", "custom().child(div());", true, 1],
  [
    "a variable receiver",
    "const element = div(); element.children(nativeChildren(children));",
    true,
    1,
  ],
  ["a callback receiver", "div().when(flag, (el) => el.child(div()));", true, 1],
  ["a styling chain", "div().relative().mt(4).pt(7).child(div());", true, 1],
  ["a mapped children argument", "div().children(items.map(render));", true, 1],
  ["a semantic ID on an unknown receiver", 'custom().id("header--root");', true, 1],
  ["a sequence receiver", "(first, div()).child(div());", true, 1],
  ["a sequence receiver", "(first, div()).child(div());", false, 0],
  ["an optional member", "div()?.child(div());", true, 0],
  ["an optional call", "div().child?.(div());", true, 0],
  ["an earlier optional link", "maybe?.el.child(div());", true, 0],
  ["a receiver after an optional call", "maybe?.child(div()).child(div());", true, 0],
  ["a super receiver", "class Row extends Base { m() { return super.child(div()); } }", true, 0],
  ["a spread argument", "div().children(...rows);", true, 0],
  ["two arguments", "div().child(div(), extra);", true, 0],
  ["a computed member", 'div()["child"](div());', true, 0],
] as const)(
  "%s `%s` (preserved parentheses: %s) wraps %i receivers",
  ([, statement, preserveParens, wrapped]) => {
    const source = `import { div } from "gpui-kit";\n${statement}`;
    const { output } = transformBuilders(source, "debug", preserveParens);
    assert.equal(output.match(/__orcaObserveNativeBuilder(?:Method|Id)\(/g)?.length ?? 0, wrapped);
    assert.equal(transformBuilders(output, "debug", preserveParens).result, null);
  },
);

test.for(["production", "profiling"] as const)("leaves builder code alone in %s", (profile) => {
  const source = 'import { div } from "gpui-kit";\ndiv().child(div());';
  assert.equal(transformBuilders(source, profile).output, source);
});

test("preserves receiver, argument order, method return, and thrown value in transformed code", () => {
  const source = [
    'import { div as box } from "gpui-kit";',
    "const result = box().child(arg()).children([arg(), arg()]);",
  ].join("\n");
  const { output } = transformBuilders(source);
  const from = output.match(/import \{ ([^}]+) \} from "@\/ui\/runtime\/native-orca-debug";/);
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
    /__orcaObserveNativeBuilderId\(__orcaObserveNativeBuilder\(div\(\), "div", "src\/ui\/builders\.ts#L2:C14", "\.id\(\\"header--root\\"\)\.track_focus\(focus\)\.size_full\(\)\.on_key_down\(…\)\.when\(…\)"\)\)\.id\("header--root"\)/,
  );
  assert.match(output, /__orcaObserveNativeBuilderMethod\([^\n]+, "child"\)\.child\(/);

  const importLine = output
    .split("\n")
    .find((line) => line.includes("@/ui/runtime/native-orca-debug"));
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
  const { output } = transformBuilders(source);
  assert.match(
    output,
    /__orcaObserveTaskCallback\([^\n]+\(__orcaObserveNativeBuilder\(div\(\), "div", "src\/ui\/builders\.ts#L2:C10"\)\)\)/,
  );
  assert.equal(transformBuilders(output).result, null);
});
