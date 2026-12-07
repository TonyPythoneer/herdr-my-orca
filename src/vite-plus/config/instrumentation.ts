import { isAbsolute, join, relative, sep } from "node:path";

type AstRecord = Record<string, unknown> & {
  type: string;
  start: number;
  end: number;
};

type IdentifierNode = AstRecord & { type: "Identifier"; name: string };

type CallSite = {
  start: number;
  end: number;
  receiver: string;
  optional: boolean;
};

type TaskCallSite = CallSite & { callback: AstRecord };

type ApiImportBinding = {
  imported: "exec" | "run";
  importedName: string;
  shorthand: boolean;
  local: IdentifierNode;
};

type MagicStringLike = {
  appendLeft(index: number, content: string): MagicStringLike;
  appendRight(index: number, content: string): MagicStringLike;
  overwrite(start: number, end: number, content: string): MagicStringLike;
  remove(start: number, end: number): MagicStringLike;
  toString(): string;
};

type TransformMeta = {
  ast?: unknown;
  magicString?: MagicStringLike;
};

type TransformContext = {
  parse(source: string): unknown;
  error(message: string): never;
};

type TransformResult = { code: MagicStringLike };

export type InvalidationInstrumentationPlugin = {
  name: string;
  transform: {
    filter: { id: RegExp; moduleType: string[] };
    handler: (
      this: TransformContext,
      code: string,
      id: string,
      meta: TransformMeta,
    ) => TransformResult | null;
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAstRecord(value: unknown): value is AstRecord {
  return (
    isRecord(value) &&
    typeof value.type === "string" &&
    typeof value.start === "number" &&
    typeof value.end === "number"
  );
}

function isIdentifier(value: unknown): value is IdentifierNode {
  return isAstRecord(value) && value.type === "Identifier" && typeof value.name === "string";
}

function isContextReceiver(name: string): boolean {
  return name === "cx" || name.endsWith("Cx");
}

function isContextCall(node: AstRecord, method: "notify" | "spawn"): CallSite | null {
  if (node.type !== "CallExpression") return null;
  const callee = node.callee;
  if (!isAstRecord(callee) || callee.type !== "MemberExpression") return null;
  if (callee.computed !== false) return null;
  if (!isIdentifier(callee.object) || !isContextReceiver(callee.object.name)) return null;
  if (!isIdentifier(callee.property) || callee.property.name !== method) return null;
  return {
    start: node.start,
    end: node.end,
    receiver: callee.object.name,
    optional: callee.optional === true || node.optional === true,
  };
}

function isTaskCall(node: AstRecord): TaskCallSite | null {
  const call = isContextCall(node, "spawn");
  const args = node.arguments;
  const callback = Array.isArray(args) ? args[0] : undefined;
  if (!call || !isAstRecord(callback) || callback.type === "SpreadElement") return null;
  return { ...call, callback };
}

function isTaskCancellationCall(node: AstRecord): CallSite | null {
  if (node.type !== "CallExpression") return null;
  const callee = node.callee;
  if (!isAstRecord(callee) || callee.type !== "MemberExpression" || callee.computed !== false)
    return null;
  if (!isIdentifier(callee.object) || !isIdentifier(callee.property)) return null;
  if (callee.property.name !== "cancel") return null;
  return {
    start: node.start,
    end: node.end,
    receiver: callee.object.name,
    optional: callee.optional === true,
  };
}

function importedName(value: unknown): string | undefined {
  if (isIdentifier(value)) return value.name;
  if (isAstRecord(value) && value.type === "Literal" && typeof value.value === "string")
    return value.value;
}

function apiImportBinding(value: unknown): ApiImportBinding | undefined {
  if (!isAstRecord(value) || value.type !== "ImportSpecifier") return;
  if (value.importKind === "type" || !isIdentifier(value.local)) return;
  const importedNode = value.imported;
  const imported = importedName(importedNode);
  if (imported !== "exec" && imported !== "run") return;
  return {
    imported,
    importedName: imported,
    shorthand:
      isIdentifier(importedNode) &&
      importedNode.start === value.local.start &&
      importedNode.end === value.local.end,
    local: value.local,
  };
}

function apiImports(node: AstRecord): ApiImportBinding[] {
  if (node.type !== "ImportDeclaration" || node.importKind === "type") return [];
  if (!isAstRecord(node.source) || node.source.value !== "herdr" || !Array.isArray(node.specifiers))
    return [];
  return node.specifiers.flatMap((specifier) => {
    const binding = apiImportBinding(specifier);
    return binding ? [binding] : [];
  });
}

function visitAst(value: unknown, visitor: (node: AstRecord) => void, seen: WeakSet<object>): void {
  if (typeof value !== "object" || value === null || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const child of value) visitAst(child, visitor, seen);
    return;
  }
  if (isAstRecord(value)) visitor(value);
  for (const [key, child] of Object.entries(value))
    if (key !== "parent") visitAst(child, visitor, seen);
}

function scanAst(program: AstRecord): {
  invalidations: CallSite[];
  tasks: TaskCallSite[];
  cancellations: CallSite[];
  apiBindings: ApiImportBinding[];
  identifiers: Set<string>;
} {
  const invalidations: CallSite[] = [];
  const tasks: TaskCallSite[] = [];
  const cancellations: CallSite[] = [];
  const apiBindings: ApiImportBinding[] = [];
  const identifiers = new Set<string>();
  visitAst(
    program,
    (node) => {
      if (isIdentifier(node)) identifiers.add(node.name);
      const invalidation = isContextCall(node, "notify");
      if (invalidation) invalidations.push(invalidation);
      const task = isTaskCall(node);
      if (task) tasks.push(task);
      const cancellation = isTaskCancellationCall(node);
      if (cancellation) cancellations.push(cancellation);
      apiBindings.push(...apiImports(node));
    },
    new WeakSet(),
  );
  return { invalidations, tasks, cancellations, apiBindings, identifiers };
}

function isLiteral(value: unknown, expected: string): boolean {
  return isAstRecord(value) && value.type === "Literal" && value.value === expected;
}

function isProductionTest(value: unknown): boolean {
  if (!isAstRecord(value) || value.type !== "BinaryExpression" || value.operator !== "===")
    return false;
  return (
    (isIdentifier(value.left) &&
      value.left.name === "BUILD_PROFILE" &&
      isLiteral(value.right, "production")) ||
    (isLiteral(value.left, "production") &&
      isIdentifier(value.right) &&
      value.right.name === "BUILD_PROFILE")
  );
}

function productionImportSource(node: AstRecord): string | null {
  if (node.type !== "ImportDeclaration" || !isAstRecord(node.source)) return null;
  return typeof node.source.value === "string" ? node.source.value : null;
}

function scanProductionAst(program: AstRecord): {
  conditionals: AstRecord[];
  branches: AstRecord[];
  imports: AstRecord[];
} {
  const conditionals: AstRecord[] = [];
  const branches: AstRecord[] = [];
  const imports: AstRecord[] = [];
  visitAst(
    program,
    (node) => {
      if (node.type === "ConditionalExpression" && isProductionTest(node.test))
        conditionals.push(node);
      if (node.type === "IfStatement" && isProductionTest(node.test)) branches.push(node);
      const source = productionImportSource(node);
      if (source === "@/observability/profile" || source === "@/observability/recorder")
        imports.push(node);
    },
    new WeakSet(),
  );
  return { conditionals, branches, imports };
}

function uniqueAlias(base: string, identifiers: ReadonlySet<string>): string {
  if (!identifiers.has(base)) return base;
  let suffix = 1;
  while (identifiers.has(`${base}$${suffix}`)) suffix++;
  return `${base}$${suffix}`;
}

function sourcePath(id: string): string {
  const query = id.search(/[?#]/);
  return query === -1 ? id : id.slice(0, query);
}

function relativeSourcePath(root: string, id: string): string | null {
  const absolutePath = isAbsolute(sourcePath(id)) ? sourcePath(id) : join(root, sourcePath(id));
  const path = relative(root, absolutePath).split(sep).join("/");
  if (path === "" || path === ".." || path.startsWith("../")) return null;
  if (!path.startsWith("src/") || path.startsWith("src/test/")) return null;
  if (path === "src/observability/recorder.ts") return null;
  return path;
}

function sourceId(path: string, offset: number, starts: readonly number[]): string {
  let lineIndex = 0;
  for (let index = 0; index < starts.length; index++) {
    if (starts[index]! > offset) break;
    lineIndex = index;
  }
  const line = lineIndex + 1;
  const lineStart = starts[lineIndex] ?? 0;
  return `${path}#L${line}:C${offset - lineStart + 1}`;
}

function lineStarts(source: string): number[] {
  const starts = [0];
  for (let index = 0; index < source.length; index++)
    if (source.charCodeAt(index) === 10) starts.push(index + 1);
  return starts;
}

function importOffset(source: string, program: AstRecord): number {
  let lastDirectiveEnd = isAstRecord(program.hashbang) ? program.hashbang.end : 0;
  if (Array.isArray(program.body))
    for (const statement of program.body)
      if (isAstRecord(statement)) {
        if (typeof statement.directive === "string" || statement.type === "ImportDeclaration")
          lastDirectiveEnd = Math.max(lastDirectiveEnd, statement.end);
      }
  if (lastDirectiveEnd === 0) return 0;
  const newline = source.indexOf("\n", lastDirectiveEnd);
  return newline === -1 ? source.length : newline + 1;
}

function importText(source: string, index: number, bindings: readonly [string, string][]): string {
  if (bindings.length === 0) return "";
  const names = bindings.map(([name, alias]) => `${name} as ${alias}`).join(", ");
  const statement = `import { ${names} } from "@/observability/recorder";\n`;
  return index === 0 || source[index - 1] === "\n" ? statement : `\n${statement}`;
}

type WrappedApiImport = ApiImportBinding & { rawName: string; observeApiAlias: string };
type InstrumentationPlan = {
  importBindings: [string, string][];
  invalidationAlias?: string;
  taskSpawnAlias?: string;
  taskCallbackAlias?: string;
  taskIdParameter?: string;
  traceIdParameter?: string;
  taskCancellationAlias?: string;
  apiBindings: WrappedApiImport[];
};

function addAlias(
  exportedName: string,
  preferredName: string,
  identifiers: Set<string>,
  importBindings: [string, string][],
): string {
  const alias = uniqueAlias(preferredName, identifiers);
  identifiers.add(alias);
  importBindings.push([exportedName, alias]);
  return alias;
}

function instrumentationPlan(scan: ReturnType<typeof scanAst>): InstrumentationPlan {
  const importBindings: [string, string][] = [];
  const { identifiers } = scan;
  const plan: InstrumentationPlan = { importBindings, apiBindings: [] };
  if (scan.invalidations.length)
    plan.invalidationAlias = addAlias(
      "observeInvalidationRequest",
      "__orcaObserveInvalidationRequest",
      identifiers,
      importBindings,
    );
  if (scan.tasks.length) {
    plan.taskSpawnAlias = addAlias(
      "observeTaskSpawn",
      "__orcaObserveTaskSpawn",
      identifiers,
      importBindings,
    );
    plan.taskCallbackAlias = addAlias(
      "observeTaskCallback",
      "__orcaObserveTaskCallback",
      identifiers,
      importBindings,
    );
    plan.taskIdParameter = uniqueAlias("__orcaTaskId", identifiers);
    identifiers.add(plan.taskIdParameter);
    plan.traceIdParameter = uniqueAlias("__orcaTraceId", identifiers);
    identifiers.add(plan.traceIdParameter);
  }
  if (scan.cancellations.length)
    plan.taskCancellationAlias = addAlias(
      "observeTaskCancellation",
      "__orcaObserveTaskCancellation",
      identifiers,
      importBindings,
    );
  for (const binding of scan.apiBindings) {
    const rawName = uniqueAlias(`__orcaRaw_${binding.imported}`, identifiers);
    identifiers.add(rawName);
    const observeApiAlias = addAlias(
      "observeApiCall",
      "__orcaObserveApiCall",
      identifiers,
      importBindings,
    );
    plan.apiBindings.push({ ...binding, rawName, observeApiAlias });
  }
  return plan;
}

function addApiWrappers(
  magicString: MagicStringLike,
  path: string,
  bindings: readonly WrappedApiImport[],
): string {
  return bindings
    .map(
      ({
        imported,
        importedName: importedSourceName,
        shorthand,
        local,
        rawName,
        observeApiAlias,
      }) => {
        if (shorthand) magicString.appendLeft(local.start, `${importedSourceName} as `);
        magicString.overwrite(local.start, local.end, rawName);
        const apiId = `herdr.${imported}` as const;
        const moduleId = `${path}#${apiId}`;
        return `const ${local.name} = (...args) => ${observeApiAlias}(${JSON.stringify(apiId)}, ${JSON.stringify(moduleId)}, () => ${rawName}(...args));`;
      },
    )
    .join("\n");
}

function wrapInvalidations(
  magicString: MagicStringLike,
  path: string,
  starts: readonly number[],
  calls: readonly CallSite[],
  alias?: string,
): void {
  if (!alias) return;
  for (const call of calls) {
    const callsite = sourceId(path, call.start, starts);
    magicString.appendLeft(
      call.start,
      `${alias}(${JSON.stringify(callsite)}, ${call.receiver}, () => `,
    );
    magicString.appendRight(call.end, call.optional ? ", true)" : ")");
  }
}

function wrapTasks(
  magicString: MagicStringLike,
  path: string,
  starts: readonly number[],
  calls: readonly TaskCallSite[],
  aliases: Pick<
    InstrumentationPlan,
    "taskSpawnAlias" | "taskCallbackAlias" | "taskIdParameter" | "traceIdParameter"
  >,
): void {
  const {
    taskSpawnAlias: spawnAlias,
    taskCallbackAlias: callbackAlias,
    taskIdParameter,
    traceIdParameter,
  } = aliases;
  if (!spawnAlias || !callbackAlias || !taskIdParameter || !traceIdParameter) return;
  for (const call of calls) {
    const callsite = sourceId(path, call.start, starts);
    magicString.appendLeft(
      call.start,
      `${spawnAlias}(${JSON.stringify(callsite)}, ${call.receiver}, (${taskIdParameter}, ${traceIdParameter}) => `,
    );
    magicString.appendLeft(
      call.callback.start,
      `${callbackAlias}(${JSON.stringify(callsite)}, ${taskIdParameter}, ${traceIdParameter}, (`,
    );
    magicString.appendRight(call.callback.end, "))");
    magicString.appendRight(call.end, call.optional ? ", true)" : ")");
  }
}

function wrapTaskCancellations(
  magicString: MagicStringLike,
  path: string,
  starts: readonly number[],
  calls: readonly CallSite[],
  alias?: string,
): void {
  if (!alias) return;
  for (const call of calls) {
    const callsite = sourceId(path, call.start, starts);
    magicString.appendLeft(
      call.start,
      `${alias}(${JSON.stringify(callsite)}, ${call.receiver}, () => `,
    );
    magicString.appendRight(call.end, ")");
  }
}

function transformDevelopment(
  root: string,
  code: string,
  id: string,
  meta: TransformMeta,
  context: TransformContext,
): TransformResult | null {
  const path = relativeSourcePath(root, id);
  if (!path) return null;
  const parsed = meta.ast ?? context.parse(code);
  if (!isAstRecord(parsed) || parsed.type !== "Program")
    return context.error(`invalid Oxc AST for ${id}`);
  const scan = scanAst(parsed);
  if (
    !scan.invalidations.length &&
    !scan.tasks.length &&
    !scan.cancellations.length &&
    !scan.apiBindings.length
  )
    return null;
  const magicString = meta.magicString;
  if (!magicString) return context.error(`Vite+ did not provide MagicString for ${id}`);
  const plan = instrumentationPlan(scan);
  const starts = lineStarts(code);
  const importIndex = importOffset(code, parsed);
  const declarations = addApiWrappers(magicString, path, plan.apiBindings);
  const generated = `${importText(code, importIndex, plan.importBindings)}${declarations ? `${declarations}\n` : ""}`;
  if (generated) magicString.appendLeft(importIndex, generated);
  wrapInvalidations(magicString, path, starts, scan.invalidations, plan.invalidationAlias);
  wrapTasks(magicString, path, starts, scan.tasks, plan);
  wrapTaskCancellations(magicString, path, starts, scan.cancellations, plan.taskCancellationAlias);
  return { code: magicString };
}

const PRODUCTION_PRUNE_PATHS = new Set([
  "src/stores/workspace/options.ts",
  "src/storage/disk/agent-settings.ts",
  "src/ui/pages/agent-settings/native-agent-settings.ts",
]);

function replaceProductionExpressions(
  code: string,
  id: string,
  magicString: MagicStringLike,
  conditionals: readonly AstRecord[],
  context: TransformContext,
): void {
  for (const conditional of conditionals) {
    const consequent = conditional.consequent;
    if (!isAstRecord(consequent)) return context.error(`invalid production branch for ${id}`);
    magicString.overwrite(
      conditional.start,
      conditional.end,
      code.slice(consequent.start, consequent.end),
    );
  }
}

function replaceProductionStatements(
  code: string,
  id: string,
  magicString: MagicStringLike,
  branches: readonly AstRecord[],
  context: TransformContext,
): void {
  for (const branch of branches) {
    const consequent = branch.consequent;
    if (!isAstRecord(consequent)) return context.error(`invalid production branch for ${id}`);
    magicString.overwrite(branch.start, branch.end, code.slice(consequent.start, consequent.end));
  }
}

function transformProduction(
  code: string,
  id: string,
  path: string,
  meta: TransformMeta,
  context: TransformContext,
): TransformResult | null {
  if (!PRODUCTION_PRUNE_PATHS.has(path)) return null;
  const parsed = meta.ast ?? context.parse(code);
  if (!isAstRecord(parsed) || parsed.type !== "Program")
    return context.error(`invalid Oxc AST for ${id}`);
  const { conditionals, branches, imports } = scanProductionAst(parsed);
  if (conditionals.length === 0 && branches.length === 0) return null;
  const magicString = meta.magicString;
  if (!magicString) return context.error(`Vite+ did not provide MagicString for ${id}`);
  replaceProductionExpressions(code, id, magicString, conditionals, context);
  replaceProductionStatements(code, id, magicString, branches, context);
  for (const importNode of imports) magicString.remove(importNode.start, importNode.end);
  return { code: magicString };
}

export function createDevtoolsInstrumentationPlugin(
  root: string,
  profile: "production" | "profiling" | "debug" = "debug",
): InvalidationInstrumentationPlugin {
  return {
    name: "orca:devtools-instrumentation",
    transform: {
      filter: { id: /\.[cm]?[jt]sx?(?:[?#].*)?$/, moduleType: ["ts", "tsx"] },
      handler(this: TransformContext, code: string, id: string, meta: TransformMeta) {
        const path = relativeSourcePath(root, id);
        if (!path) return null;
        return profile === "production"
          ? transformProduction(code, id, path, meta, this)
          : transformDevelopment(root, code, id, meta, this);
      },
    },
  };
}
