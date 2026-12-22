import { isAbsolute, join, relative, sep } from "node:path";
import {
  includesDevtools,
  includesInstrumentation,
  type BuildProfile,
} from "@/vite-plus/config/build-profile";
import {
  COMPONENT_MARKED_PREFIXES,
  DEBUG_RUNTIME,
  closeComponents,
  debugUiSites,
  hasDebugUiInstrumentation,
  insertLogpoints,
  openComponents,
  planDebugUiInstrumentation,
  readLogpoints,
  type DebugUiOptions,
} from "@/vite-plus/config/instrumentation-debug-ui";
export {
  COMPONENT_EXCLUDED_PREFIXES,
  COMPONENT_MARKED_PREFIXES,
  DEBUG_RUNTIME,
  RECORDER_RUNTIME,
  componentTreeBuildOptions,
  planNativeBuilderInstrumentation,
} from "@/vite-plus/config/instrumentation-debug-ui";
import { TELEMETRY_POINTS, type TelemetryPoint } from "@/vite-plus/config/telemetry-points";

const STATE_WRITES_RUNTIME = "@/devtools/services/state-writes";

export type AstRecord = Record<string, unknown> & {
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
  imported: "exec" | "run" | "setShared";
  importedName: string;
  shorthand: boolean;
  local: IdentifierNode;
};

export type MagicStringLike = {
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

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isAstRecord(value: unknown): value is AstRecord {
  return (
    isRecord(value) &&
    typeof value.type === "string" &&
    typeof value.start === "number" &&
    typeof value.end === "number"
  );
}

export function isIdentifier(value: unknown): value is IdentifierNode {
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

export function importedName(value: unknown): string | undefined {
  if (isIdentifier(value)) return value.name;
  if (isAstRecord(value) && value.type === "Literal" && typeof value.value === "string")
    return value.value;
}

function apiImportBinding(value: unknown): ApiImportBinding | undefined {
  if (!isAstRecord(value) || value.type !== "ImportSpecifier") return;
  if (value.importKind === "type" || !isIdentifier(value.local)) return;
  const importedNode = value.imported;
  const imported = importedName(importedNode);
  if (imported !== "exec" && imported !== "run" && imported !== "setShared") return;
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

export function visitAst(
  value: unknown,
  visitor: (node: AstRecord) => void,
  seen: WeakSet<object>,
): void {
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

function uniqueAlias(base: string, identifiers: ReadonlySet<string>): string {
  if (!identifiers.has(base)) return base;
  let suffix = 1;
  while (identifiers.has(`${base}$${suffix}`)) suffix++;
  return `${base}$${suffix}`;
}

export function productionImportSource(node: AstRecord): string | null {
  if (node.type !== "ImportDeclaration" || !isAstRecord(node.source)) return null;
  return typeof node.source.value === "string" ? node.source.value : null;
}

export function sourcePath(id: string): string {
  const query = id.search(/[?#]/);
  return query === -1 ? id : id.slice(0, query);
}

function relativeSourcePath(root: string, id: string): string | null {
  const absolutePath = isAbsolute(sourcePath(id)) ? sourcePath(id) : join(root, sourcePath(id));
  const path = relative(root, absolutePath).split(sep).join("/");
  if (path === "" || path === ".." || path.startsWith("../")) return null;
  if (!path.startsWith("src/") || path.startsWith("src/test/")) return null;
  if (path === "src/devtools/services/recorder.ts") return null;
  if (path === "src/app/apis/agents/pi-model-provider-injection.ts") return null;
  return path;
}

export function sourceId(path: string, offset: number, starts: readonly number[]): string {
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

function importText(
  source: string,
  index: number,
  bindings: readonly [string, string][],
  module = "@/devtools/services/recorder",
): string {
  if (bindings.length === 0) return "";
  const names = bindings.map(([name, alias]) => `${name} as ${alias}`).join(", ");
  const statement = `import { ${names} } from ${JSON.stringify(module)};\n`;
  return index === 0 || source[index - 1] === "\n" ? statement : `\n${statement}`;
}

type WrappedApiImport = ApiImportBinding & { rawName: string; observeApiAlias: string };
type InstrumentationPlan = {
  importBindings: [string, string][];
  stateWriteBindings: [string, string][];
  invalidationAlias?: string;
  taskSpawnAlias?: string;
  taskCallbackAlias?: string;
  taskIdParameter?: string;
  traceIdParameter?: string;
  taskCancellationAlias?: string;
  apiBindings: WrappedApiImport[];
};

type TelemetrySite = { point: TelemetryPoint; body: AstRecord };

function identifierName(value: unknown): string | undefined {
  return isIdentifier(value) ? value.name : undefined;
}

function bodyOf(value: unknown): AstRecord | undefined {
  return isAstRecord(value) && value.type === "BlockStatement" ? value : undefined;
}

function variableExportBody(declaration: AstRecord, name: string): AstRecord | undefined {
  if (declaration.type !== "VariableDeclaration" || !Array.isArray(declaration.declarations))
    return undefined;
  for (const item of declaration.declarations) {
    if (!isAstRecord(item) || identifierName(item.id) !== name || !isAstRecord(item.init)) continue;
    const init = item.init;
    if (init.type === "ArrowFunctionExpression" || init.type === "FunctionExpression")
      return bodyOf(init.body);
  }
  return undefined;
}

function exportedFunctionBody(program: AstRecord, name: string): AstRecord | undefined {
  for (const statement of Array.isArray(program.body) ? program.body : []) {
    if (!isAstRecord(statement) || statement.type !== "ExportNamedDeclaration") continue;
    const declaration = statement.declaration;
    if (!isAstRecord(declaration)) continue;
    if (declaration.type === "FunctionDeclaration" && identifierName(declaration.id) === name)
      return bodyOf(declaration.body);
    const body = variableExportBody(declaration, name);
    if (body) return body;
  }
  return undefined;
}

function classDeclaration(statement: AstRecord): AstRecord | undefined {
  if (statement.type === "ExportDefaultDeclaration" || statement.type === "ExportNamedDeclaration")
    return isAstRecord(statement.declaration) ? statement.declaration : undefined;
  return statement;
}

function classMethodIn(declaration: AstRecord, methodName: string): AstRecord | undefined {
  if (!isAstRecord(declaration.body)) return undefined;
  const methods = Array.isArray(declaration.body.body) ? declaration.body.body : [];
  for (const method of methods) {
    if (!isAstRecord(method) || method.type !== "MethodDefinition") continue;
    if (identifierName(method.key) !== methodName || !isAstRecord(method.value)) continue;
    return bodyOf(method.value.body);
  }
  return undefined;
}

function classMethodBody(
  program: AstRecord,
  className: string,
  methodName: string,
): AstRecord | undefined {
  for (const statement of Array.isArray(program.body) ? program.body : []) {
    if (!isAstRecord(statement)) continue;
    const declaration = classDeclaration(statement);
    if (!isAstRecord(declaration) || declaration.type !== "ClassDeclaration") continue;
    if (identifierName(declaration.id) !== className) continue;
    const body = classMethodIn(declaration, methodName);
    if (body) return body;
  }
  return undefined;
}

function objectMethodBody(object: AstRecord, methodName: string): AstRecord | undefined {
  if (object.type !== "ObjectExpression" || !Array.isArray(object.properties)) return undefined;
  for (const property of object.properties) {
    if (!isAstRecord(property) || property.type !== "Property") continue;
    if (identifierName(property.key) !== methodName || !isAstRecord(property.value)) continue;
    const body = bodyOf(property.value.body);
    if (body) return body;
  }
  return undefined;
}

function viewObjectMethodBody(
  declaration: AstRecord,
  viewName: string,
  methodName: string,
): AstRecord | undefined {
  if (declaration.type !== "VariableDeclaration" || !Array.isArray(declaration.declarations))
    return undefined;
  for (const item of declaration.declarations) {
    if (!isAstRecord(item) || identifierName(item.id) !== viewName || !isAstRecord(item.init))
      continue;
    const direct = objectMethodBody(item.init, methodName);
    if (direct) return direct;
    if (
      (item.init.type !== "FunctionExpression" && item.init.type !== "ArrowFunctionExpression") ||
      !isAstRecord(item.init.body)
    )
      continue;
    let found: AstRecord | undefined;
    visitAst(
      item.init.body,
      (node) => {
        if (found || node.type !== "VariableDeclarator" || identifierName(node.id) !== "__view")
          return;
        if (isAstRecord(node.init)) found = objectMethodBody(node.init, methodName);
      },
      new WeakSet(),
    );
    if (found) return found;
  }
  return undefined;
}

function viewMethodBody(
  program: AstRecord,
  className: string,
  methodName: string,
): AstRecord | undefined {
  for (const statement of Array.isArray(program.body) ? program.body : []) {
    if (!isAstRecord(statement)) continue;
    const declaration =
      statement.type === "ExportNamedDeclaration" && isAstRecord(statement.declaration)
        ? statement.declaration
        : statement;
    const body = viewObjectMethodBody(declaration, className, methodName);
    if (body) return body;
  }
  return undefined;
}

function telemetryBody(program: AstRecord, point: TelemetryPoint): AstRecord | undefined {
  if (point.kind === "user.action") {
    const [className, methodName] = point.method.split("#");
    return (
      classMethodBody(program, className ?? "", methodName ?? "") ??
      viewMethodBody(program, className ?? "", methodName ?? "")
    );
  }
  return exportedFunctionBody(program, point.export);
}

function telemetrySites(program: AstRecord, path: string): TelemetrySite[] {
  const sites: TelemetrySite[] = [];
  for (const point of TELEMETRY_POINTS) {
    if (point.module !== path) continue;
    const body = telemetryBody(program, point);
    if (body) sites.push({ point, body });
  }
  return sites;
}

function missingTelemetryPoint(
  sites: readonly TelemetrySite[],
  path: string,
): TelemetryPoint | undefined {
  return TELEMETRY_POINTS.find(
    (point) => point.module === path && !sites.some((site) => site.point === point),
  );
}

export function addAlias(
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
  const plan: InstrumentationPlan = { importBindings, stateWriteBindings: [], apiBindings: [] };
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
    const observeApiAlias =
      binding.imported === "setShared"
        ? addAlias(
            "observeSharedWrite",
            "__orcaObserveSharedWrite",
            identifiers,
            plan.stateWriteBindings,
          )
        : addAlias("observeApiCall", "__orcaObserveApiCall", identifiers, importBindings);
    plan.apiBindings.push({ ...binding, rawName, observeApiAlias });
  }
  return plan;
}

function preferredObserverAlias(name: string): string {
  return `__orca${name[0]?.toUpperCase()}${name.slice(1)}`;
}

function planTelemetryInstrumentation(
  points: readonly TelemetrySite[],
  scan: ReturnType<typeof scanAst>,
  plan: InstrumentationPlan,
  profile: Exclude<BuildProfile, "production">,
): {
  sites: (TelemetrySite & { alias: string })[];
  awaitExpressions: AstRecord[];
  awaitAlias?: string;
} {
  const sites = points.map((site) => {
    const observer = telemetryObserver(site.point);
    return {
      ...site,
      alias: addAlias(
        observer,
        preferredObserverAlias(observer),
        scan.identifiers,
        plan.importBindings,
      ),
    };
  });
  const awaitExpressions = profile === "debug" ? telemetryAwaitExpressions(points) : [];
  const awaitAlias =
    awaitExpressions.length > 0
      ? addAlias("observeAwait", "__orcaObserveAwait", scan.identifiers, plan.importBindings)
      : undefined;
  return { sites, awaitExpressions, awaitAlias };
}

function telemetryObserver(point: TelemetryPoint): string {
  switch (point.kind) {
    case "store.action":
      return "observeStoreAction";
    case "storage.read":
    case "storage.write":
      return "observeStorageOperation";
    case "user.action":
      return "observeUserAction";
  }
}

function telemetryTarget(point: TelemetryPoint): string {
  if (point.kind === "user.action") return `${point.module}#${point.method.split("#")[1]}`;
  return `${point.module}#${point.export}`;
}

function telemetryInvocation(point: TelemetryPoint, alias: string): string {
  const target = JSON.stringify(telemetryTarget(point));
  switch (point.kind) {
    case "store.action":
      return `${alias}(${target}, () => {`;
    case "storage.read":
    case "storage.write":
      return `${alias}(${JSON.stringify(point.kind)}, ${target}, () => {`;
    case "user.action":
      return `${alias}(${target}, this, () => {`;
  }
}

function wrapTelemetry(
  magicString: MagicStringLike,
  sites: readonly (TelemetrySite & { alias: string })[],
): void {
  for (const { point, body, alias } of sites) {
    const invocation = telemetryInvocation(point, alias);
    magicString.appendLeft(body.start + 1, `return ${invocation}`);
    magicString.appendRight(body.end - 1, "});");
  }
}

function telemetryAwaitExpressions(sites: readonly TelemetrySite[]): AstRecord[] {
  const expressions: AstRecord[] = [];
  for (const site of sites) {
    if (site.point.kind !== "user.action") continue;
    visitAst(
      site.body,
      (node) => {
        if (node.type === "AwaitExpression" && isAstRecord(node.argument))
          expressions.push(node.argument);
      },
      new WeakSet(),
    );
  }
  return expressions;
}

function wrapAwaitNodes(
  magicString: MagicStringLike,
  expressions: readonly AstRecord[],
  alias?: string,
): void {
  if (!alias) return;
  for (const expression of expressions) {
    magicString.appendLeft(expression.start, `${alias}(`);
    magicString.appendRight(expression.end, ")");
  }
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
        if (imported === "setShared")
          return `const ${local.name} = (...args) => ${observeApiAlias}(${JSON.stringify(path)}, ${rawName}, ...args);`;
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

type DevelopmentTransformOptions = Readonly<{
  path: string;
  code: string;
  meta: TransformMeta;
  context: TransformContext;
  profile: Exclude<BuildProfile, "production">;
  debugUi?: DebugUiOptions;
}>;

function transformDevelopment(options: DevelopmentTransformOptions): TransformResult | null {
  const { path, code, meta, context, profile, debugUi } = options;
  const parsed = meta.ast ?? context.parse(code);
  if (!isAstRecord(parsed) || parsed.type !== "Program")
    return context.error(`invalid Oxc AST for ${path}`);
  if (debugUi && hasDebugUiInstrumentation(parsed)) return null;
  const scanned = scanAst(parsed);
  const scan = {
    ...scanned,
    apiBindings: scanned.apiBindings.filter(
      ({ imported }) => imported !== "setShared" || profile === "debug",
    ),
  };
  const points = telemetrySites(parsed, path);
  const missingPoint = missingTelemetryPoint(points, path);
  if (missingPoint)
    return context.error(
      `telemetry point ${telemetryTarget(missingPoint)} is missing from ${path}`,
    );
  const starts = lineStarts(code);
  const { logpointSites, components } = debugUiSites(parsed, path, starts, debugUi);
  const sites = [
    logpointSites,
    components,
    scan.invalidations,
    scan.tasks,
    scan.cancellations,
    scan.apiBindings,
    points,
  ];
  if (!sites.some((entries) => entries.length > 0)) return null;
  const magicString = meta.magicString;
  if (!magicString) return context.error(`Vite+ did not provide MagicString for ${path}`);
  const plan = instrumentationPlan(scan);
  const telemetry = planTelemetryInstrumentation(points, scan, plan, profile);
  const debug = planDebugUiInstrumentation(scan.identifiers, logpointSites, components);
  const importIndex = importOffset(code, parsed);
  const declarations = addApiWrappers(magicString, path, plan.apiBindings);
  const observerImports = importText(code, importIndex, plan.importBindings);
  const debugImports = importText(code, importIndex, debug.bindings, DEBUG_RUNTIME);
  const stateWriteImports = importText(
    code,
    importIndex,
    plan.stateWriteBindings,
    STATE_WRITES_RUNTIME,
  );
  const generated = `${observerImports}${debugImports}${stateWriteImports}${declarations ? `${declarations}\n` : ""}`;
  if (generated) magicString.appendLeft(importIndex, generated);
  insertLogpoints(magicString, logpointSites, debug.logpointAlias);
  openComponents(magicString, components, debug.componentAlias);
  wrapInvalidations(magicString, path, starts, scan.invalidations, plan.invalidationAlias);
  wrapTasks(magicString, path, starts, scan.tasks, plan);
  wrapTaskCancellations(magicString, path, starts, scan.cancellations, plan.taskCancellationAlias);
  wrapTelemetry(magicString, telemetry.sites);
  wrapAwaitNodes(magicString, telemetry.awaitExpressions, telemetry.awaitAlias);
  closeComponents(magicString, components);
  return { code: magicString };
}

export function createDevtoolsInstrumentationPlugin(
  root: string,
  profile: BuildProfile = "debug",
): InvalidationInstrumentationPlugin {
  const logpoints = profile === "debug" ? readLogpoints(root) : [];
  return {
    name: "orca:devtools-instrumentation",
    transform: {
      filter: { id: /\.(?:[cm]?[jt]s|[tj]sx|herdr)(?:[?#].*)?$/, moduleType: ["ts", "tsx", "js"] },
      handler(this: TransformContext, code: string, id: string, meta: TransformMeta) {
        const path = relativeSourcePath(root, id);
        if (!path) return null;
        if (!includesInstrumentation(profile)) return null;
        return transformDevelopment({
          path,
          code,
          meta,
          context: this,
          profile,
          debugUi:
            includesDevtools(profile) &&
            COMPONENT_MARKED_PREFIXES.some((prefix) => path.startsWith(prefix))
              ? {
                  logpoints: logpoints.filter((logpoint) => logpoint.file === path),
                  components: true,
                }
              : undefined,
        });
      },
    },
  };
}
