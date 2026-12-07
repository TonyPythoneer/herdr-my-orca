import assert from "node:assert/strict";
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
