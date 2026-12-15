import { readFileSync, readdirSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { parseSync } from "vite-plus";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import { TELEMETRY_POINTS, type TelemetryPoint } from "@/vite-plus/config/telemetry-points";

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

function uniqueAlias(base: string, identifiers: ReadonlySet<string>): string {
  if (!identifiers.has(base)) return base;
  let suffix = 1;
  while (identifiers.has(`${base}$${suffix}`)) suffix++;
  return `${base}$${suffix}`;
}

function productionImportSource(node: AstRecord): string | null {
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
  if (path === "src/vite-plus/inject/observability/recorder.ts") return null;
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

function importText(
  source: string,
  index: number,
  bindings: readonly [string, string][],
  module = "@/vite-plus/inject/observability/recorder",
): string {
  if (bindings.length === 0) return "";
  const names = bindings.map(([name, alias]) => `${name} as ${alias}`).join(", ");
  const statement = `import { ${names} } from ${JSON.stringify(module)};\n`;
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
  const scan = scanAst(parsed);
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
  const generated = `${observerImports}${debugImports}${declarations ? `${declarations}\n` : ""}`;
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
        if (profile === "production") return null;
        return transformDevelopment({
          path,
          code,
          meta,
          context: this,
          profile,
          debugUi:
            profile === "debug" &&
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

export const DEBUG_RUNTIME = "@/vite-plus/inject/entries/debug";
export const RECORDER_RUNTIME = "@/vite-plus/inject/observability/recorder";
const KIT_FACTORIES = new Set(["div", "svg", "image", "list", "uniform_list"]);
const BASE_FACTORIES = new Set(["h_flex", "v_flex", "v_virtual_list"]);
const BASE_COMPONENTS = new Set([
  "Button",
  "Checkbox",
  "HoverCard",
  "Input",
  "Link",
  "Popover",
  "Switch",
  "Textarea",
  "TextView",
]);
type Scope = {
  parent?: Scope;
  names: Set<string>;
  varScope?: Scope;
};

type ScopedCall = { call: AstRecord; scope: Scope };
type HostFactory = { kind: string; member: boolean };

type FactoryCall = { kind: string; call: AstRecord; style?: string };
type Logpoint = Readonly<{ file: string; line: number; expression: string }>;
type LogpointSite = Readonly<{ offset: number; id: string; expression: string }>;
type DebugUiOptions = Readonly<{ logpoints: readonly Logpoint[]; components: boolean }>;
type ComponentSite = Readonly<{ start: number; end: number; name: string; sourceId: string }>;

export const COMPONENT_MARKED_PREFIXES = ["src/app/", "src/vite-plus/inject/devtools/"];
export const COMPONENT_EXCLUDED_PREFIXES = ["src/app/runtime/"];
const NESTED_FUNCTIONS = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "ClassDeclaration",
  "ClassExpression",
]);

function isPlainFunction(node: unknown): node is AstRecord {
  return (
    isAstRecord(node) &&
    (node.type === "FunctionDeclaration" ||
      node.type === "FunctionExpression" ||
      node.type === "ArrowFunctionExpression") &&
    node.async !== true &&
    node.generator !== true
  );
}

function returnArguments(node: unknown, found: AstRecord[]): void {
  if (!isAstRecord(node) || NESTED_FUNCTIONS.has(node.type)) return;
  if (node.type === "ReturnStatement" && isAstRecord(node.argument)) found.push(node.argument);
  for (const child of astChildren(node)) returnArguments(child, found);
}

function chainRoot(node: AstRecord): AstRecord {
  let current = node;
  for (;;) {
    if (current.type !== "CallExpression") return current;
    const member = directMember(current.callee);
    if (!member) return current;
    current = member.receiver;
  }
}

function functionReturns(fn: AstRecord): AstRecord[] {
  if (!isAstRecord(fn.body)) return [];
  if (fn.body.type !== "BlockStatement") return [fn.body];
  const found: AstRecord[] = [];
  for (const child of astChildren(fn.body)) returnArguments(child, found);
  return found;
}

function parameterNames(fn: AstRecord): Set<string> {
  const names = new Set<string>();
  for (const param of Array.isArray(fn.params) ? fn.params : []) {
    if (!isAstRecord(param)) continue;
    const target = param.type === "AssignmentPattern" ? param.left : param;
    if (isIdentifier(target)) names.add(target.name);
  }
  return names;
}

function decoratesParameter(value: AstRecord, params: ReadonlySet<string>): boolean {
  const root = chainRoot(value);
  return isIdentifier(root) && params.has(root.name);
}

function namedFunction(node: AstRecord, className: string | undefined) {
  if (node.type === "FunctionDeclaration" && isIdentifier(node.id) && isPlainFunction(node))
    return { fn: node, name: node.id.name };
  if (node.type === "VariableDeclarator" && isIdentifier(node.id) && isPlainFunction(node.init))
    return { fn: node.init, name: node.id.name };
  if (
    node.type === "MethodDefinition" &&
    node.kind === "method" &&
    isIdentifier(node.key) &&
    isPlainFunction(node.value)
  )
    return { fn: node.value, name: className ? `${className}.${node.key.name}` : node.key.name };
}

function collectComponents(
  node: AstRecord,
  className: string | undefined,
  context: { path: string; starts: readonly number[]; sites: ComponentSite[] },
): void {
  const named = namedFunction(node, className);
  if (named) {
    const location = sourceId(context.path, named.fn.start, context.starts);
    const params = parameterNames(named.fn);
    for (const value of functionReturns(named.fn)) {
      if (decoratesParameter(value, params)) continue;
      context.sites.push({
        start: value.start,
        end: value.end,
        name: named.name,
        sourceId: location,
      });
    }
  }
  const nextClass =
    (node.type === "ClassDeclaration" || node.type === "ClassExpression") && isIdentifier(node.id)
      ? node.id.name
      : className;
  for (const child of astChildren(node)) collectComponents(child, nextClass, context);
}

function componentSites(program: AstRecord, path: string, starts: readonly number[]) {
  if (COMPONENT_EXCLUDED_PREFIXES.some((prefix) => path.startsWith(prefix))) return [];
  const sites: ComponentSite[] = [];
  collectComponents(program, undefined, { path, starts, sites });
  return sites;
}

function openComponents(
  magicString: MagicStringLike,
  sites: readonly ComponentSite[],
  alias: string,
) {
  for (const site of sites)
    magicString.appendLeft(
      site.start,
      `${alias}(${JSON.stringify(site.name)}, ${JSON.stringify(site.sourceId)}, (`,
    );
}

function closeComponents(magicString: MagicStringLike, sites: readonly ComponentSite[]) {
  for (const { end } of sites) magicString.appendRight(end, "))");
}

function debugUiSites(
  program: AstRecord,
  path: string,
  starts: readonly number[],
  debugUi: DebugUiOptions | undefined,
): { logpointSites: LogpointSite[]; components: ComponentSite[] } {
  if (!debugUi) return { logpointSites: [], components: [] };
  return {
    logpointSites: logpointStatements(program, debugUi.logpoints, path, starts),
    components: debugUi.components ? componentSites(program, path, starts) : [],
  };
}

function planDebugUiInstrumentation(
  identifiers: Set<string>,
  logpointSites: readonly LogpointSite[],
  components: readonly ComponentSite[],
) {
  const bindings: [string, string][] = [];
  const logpointAlias = logpointSites.length
    ? addAlias("observeLogpoint", "__orcaObserveNativeBuilderLogpoint", identifiers, bindings)
    : "";
  const componentAlias = components.length
    ? addAlias("observeComponent", "__orcaObserveNativeBuilderComponent", identifiers, bindings)
    : "";
  return { bindings, logpointAlias, componentAlias };
}

function readLogpoints(root: string): Logpoint[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(root, ".vite/logpoints.json"), "utf8"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Logpoint =>
        isRecord(item) &&
        typeof item.file === "string" &&
        Number.isInteger(item.line) &&
        typeof item.expression === "string" &&
        item.expression.trim() !== "",
    );
  } catch {
    return [];
  }
}

function lineNumber(offset: number, starts: readonly number[]): number {
  let line = 1;
  while (line < starts.length && starts[line]! <= offset) line++;
  return line;
}

function statementLists(node: AstRecord): unknown[] {
  if (Array.isArray(node.body)) return node.body;
  if (node.type === "SwitchCase" && Array.isArray(node.consequent)) return node.consequent;
  return [];
}

function logpointStatements(
  program: AstRecord,
  logpoints: readonly Logpoint[],
  path: string,
  starts: readonly number[],
): LogpointSite[] {
  const pending = new Map(logpoints.map(({ line, expression }) => [line, expression]));
  const sites: LogpointSite[] = [];
  if (pending.size === 0) return sites;
  visitAst(
    program,
    (node) => {
      for (const statement of statementLists(node)) {
        if (!isAstRecord(statement)) continue;
        const line = lineNumber(statement.start, starts);
        const expression = pending.get(line);
        if (expression === undefined) continue;
        pending.delete(line);
        sites.push({ offset: statement.start, id: `${path}#L${line}`, expression });
      }
    },
    new WeakSet(),
  );
  return sites;
}

function insertLogpoints(
  magicString: MagicStringLike,
  sites: readonly LogpointSite[],
  alias: string,
): void {
  for (const { offset, id, expression } of sites)
    magicString.appendLeft(offset, `${alias}(${JSON.stringify(id)}, () => (${expression}));\n`);
}

const STYLE_SKIPPED_METHODS = new Set(["child", "children", "trigger"]);
const STYLE_HIDDEN_ARGUMENT_METHODS = new Set(["when", "map"]);
const STYLE_ARGUMENT_LIMIT = 40;
const STYLE_LIMIT = 600;

type AttachmentCall = { receiver: AstRecord; method: "child" | "children" | "trigger" | "id" };
type BuilderCall = FactoryCall | AttachmentCall;

function astChildren(node: AstRecord): AstRecord[] {
  return Object.entries(node).flatMap(([key, value]) => {
    if (key === "parent") return [];
    if (Array.isArray(value)) return value.filter(isAstRecord);
    return isAstRecord(value) ? [value] : [];
  });
}

const BINDING_FIELDS: Readonly<Record<string, string>> = {
  AssignmentPattern: "left",
  Property: "value",
  RestElement: "argument",
  TSParameterProperty: "parameter",
};

function addPattern(scope: Scope, pattern: unknown): void {
  if (isIdentifier(pattern)) scope.names.add(pattern.name);
  else if (isAstRecord(pattern)) {
    if (pattern.type === "ArrayPattern" || pattern.type === "ObjectPattern")
      for (const part of astChildren(pattern)) addPattern(scope, part);
    else {
      const field = BINDING_FIELDS[pattern.type];
      if (field) addPattern(scope, pattern[field]);
    }
  }
}

const FUNCTION_SCOPES = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
]);
const LEXICAL_SCOPES = new Set([
  "BlockStatement",
  "CatchClause",
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "SwitchStatement",
  "ClassDeclaration",
  "ClassExpression",
  "StaticBlock",
]);
const INNER_NAMES = new Set(["ClassDeclaration", "ClassExpression", "FunctionExpression"]);
const NAMED_DECLARATIONS = new Set([
  "FunctionDeclaration",
  "ClassDeclaration",
  "TSEnumDeclaration",
  "TSImportEqualsDeclaration",
]);

function collectDirectBindings(node: AstRecord, scope: Scope): void {
  if (NAMED_DECLARATIONS.has(node.type)) addPattern(scope, node.id);
  if (node.type !== "VariableDeclaration" || !Array.isArray(node.declarations)) return;
  const bindingScope = node.kind === "var" ? (scope.varScope ?? scope) : scope;
  for (const declaration of node.declarations)
    if (isAstRecord(declaration)) addPattern(bindingScope, declaration.id);
}

function nestedScope(node: AstRecord, outer: Scope): Scope {
  collectDirectBindings(node, outer);
  const functionScope = FUNCTION_SCOPES.has(node.type);
  if (!functionScope && !LEXICAL_SCOPES.has(node.type)) return outer;

  const scope: Scope = { parent: outer, names: new Set(), varScope: outer.varScope ?? outer };
  if (functionScope || node.type === "StaticBlock") scope.varScope = scope;
  if (node.type === "CatchClause") addPattern(scope, node.param);
  if (INNER_NAMES.has(node.type)) addPattern(scope, node.id);
  if (functionScope && Array.isArray(node.params))
    for (const parameter of node.params) addPattern(scope, parameter);
  return scope;
}

function collectScopedCalls(node: AstRecord, scope: Scope, calls: ScopedCall[]): void {
  if (node.type === "TSModuleDeclaration") {
    addPattern(scope, node.id);
    return;
  }
  const inner = nestedScope(node, scope);
  if (node.type === "CallExpression" && node.optional !== true)
    calls.push({ call: node, scope: inner });
  for (const child of astChildren(node)) collectScopedCalls(child, inner, calls);
}

function hostFactoryImport(value: unknown): { local: string; kind: string } | undefined {
  if (
    !isAstRecord(value) ||
    value.type !== "ImportSpecifier" ||
    value.importKind === "type" ||
    !isIdentifier(value.local)
  )
    return;
  const kind = importedName(value.imported);
  if (kind) return { local: value.local.name, kind };
}

function importedFactories(program: AstRecord): Map<string, HostFactory> {
  const factories = new Map<string, HostFactory>();
  for (const node of astChildren(program)) {
    const module = productionImportSource(node);
    if (module !== "gpui-kit" && module !== "gpui-base") continue;
    if (node.importKind === "type" || !Array.isArray(node.specifiers)) continue;
    const functions = module === "gpui-kit" ? KIT_FACTORIES : BASE_FACTORIES;
    const components = module === "gpui-base" ? BASE_COMPONENTS : new Set<string>();
    for (const specifier of node.specifiers) {
      const binding = hostFactoryImport(specifier);
      if (!binding) continue;
      const { local, kind } = binding;
      if (functions.has(kind)) factories.set(local, { kind, member: false });
      if (components.has(kind)) factories.set(local, { kind, member: true });
    }
  }
  return factories;
}

function factoryName(
  factories: ReadonlyMap<string, HostFactory>,
  scope: Scope,
  identifier: unknown,
  member: boolean,
): string | undefined {
  if (!isIdentifier(identifier)) return;
  for (let current: Scope | undefined = scope; current; current = current.parent)
    if (current.names.has(identifier.name)) return;
  const factory = factories.get(identifier.name);
  if (factory?.member === member) return factory.kind;
}

function directMember(node: unknown): { receiver: AstRecord; name: string } | undefined {
  if (
    !isAstRecord(node) ||
    node.type !== "MemberExpression" ||
    node.computed !== false ||
    node.optional === true ||
    !isAstRecord(node.object) ||
    !isIdentifier(node.property)
  )
    return;
  return { receiver: node.object, name: node.property.name };
}

function styleStep(call: AstRecord, name: string, code: string): string | undefined {
  if (STYLE_SKIPPED_METHODS.has(name)) return;
  const args = Array.isArray(call.arguments) ? call.arguments.filter(isAstRecord) : [];
  const first = args[0];
  const last = args.at(-1);
  if (!first || !last) return `.${name}()`;
  if (name.startsWith("on_") || STYLE_HIDDEN_ARGUMENT_METHODS.has(name)) return `.${name}(…)`;
  const text = code.slice(first.start, last.end).replace(/\s+/g, " ");
  return `.${name}(${text.length > STYLE_ARGUMENT_LIMIT ? `${text.slice(0, STYLE_ARGUMENT_LIMIT)}…` : text})`;
}

function chainStyles(
  calls: readonly ScopedCall[],
  factories: ReadonlyMap<AstRecord, FactoryCall>,
  code: string,
): void {
  const steps = new Map<FactoryCall, { end: number; text: string }[]>();
  for (const { call } of calls) {
    const member = directMember(call.callee);
    if (!member) continue;
    const factory = factories.get(chainRoot(member.receiver));
    const text = factory ? styleStep(call, member.name, code) : undefined;
    if (!factory || !text) continue;
    const list = steps.get(factory) ?? [];
    list.push({ end: call.end, text });
    steps.set(factory, list);
  }
  for (const [factory, list] of steps) {
    const style = list
      .sort((left, right) => left.end - right.end)
      .map(({ text }) => text)
      .join("");
    factory.style = style.length > STYLE_LIMIT ? `${style.slice(0, STYLE_LIMIT)}…` : style;
  }
}

function singleArgument(call: AstRecord): AstRecord | undefined {
  if (!Array.isArray(call.arguments) || call.arguments.length !== 1) return;
  const [argument] = call.arguments;
  if (isAstRecord(argument) && argument.type !== "SpreadElement") return argument;
}

const UNWRAPPABLE_RECEIVERS = new Set(["Super", "SequenceExpression"]);

function hasOptionalLink(node: unknown): boolean {
  if (!isAstRecord(node)) return false;
  if (node.type !== "MemberExpression" && node.type !== "CallExpression") return false;
  return node.optional === true || hasOptionalLink(node.object ?? node.callee);
}

function attachmentCall(call: AstRecord): AttachmentCall | undefined {
  const member = directMember(call.callee);
  if (!member || UNWRAPPABLE_RECEIVERS.has(member.receiver.type) || !singleArgument(call)) return;
  if (hasOptionalLink(member.receiver)) return;
  const { receiver, name } = member;
  if (name === "child" || name === "children" || name === "trigger" || name === "id")
    return { receiver, method: name };
}

function factoryCall(
  factories: ReadonlyMap<string, HostFactory>,
  { call, scope }: ScopedCall,
): FactoryCall | undefined {
  const member = directMember(call.callee);
  const kind =
    member?.name === "new"
      ? factoryName(factories, scope, member.receiver, true)
      : factoryName(factories, scope, call.callee, false);
  if (kind) return { kind, call };
}

function hasDebugUiInstrumentation(program: AstRecord): boolean {
  return astChildren(program).some(
    (node) =>
      productionImportSource(node) === DEBUG_RUNTIME &&
      Array.isArray(node.specifiers) &&
      node.specifiers.some(
        (specifier) =>
          isAstRecord(specifier) &&
          isIdentifier(specifier.local) &&
          (specifier.local.name.startsWith("__orcaObserveNativeBuilderLogpoint") ||
            specifier.local.name.startsWith("__orcaObserveNativeBuilderComponent")),
      ),
  );
}

function hasNativeBuilderInstrumentation(program: AstRecord): boolean {
  return astChildren(program).some(
    (node) =>
      productionImportSource(node) === DEBUG_RUNTIME &&
      Array.isArray(node.specifiers) &&
      node.specifiers.some(
        (specifier) =>
          isAstRecord(specifier) &&
          isIdentifier(specifier.local) &&
          specifier.local.name.startsWith("__orcaObserveNativeBuilder") &&
          OBSERVED_BUILDERS.has(importedName(specifier.imported) ?? ""),
      ),
  );
}

const OBSERVED_BUILDERS = new Set([
  "observeNativeBuilder",
  "observeNativeBuilderId",
  "observeNativeBuilderMethod",
]);

function scanBuilderCalls(program: AstRecord, code: string): BuilderCall[] {
  if (hasNativeBuilderInstrumentation(program)) return [];
  const factories = importedFactories(program);
  if (factories.size === 0) return [];

  const calls: ScopedCall[] = [];
  collectScopedCalls(program, { names: new Set() }, calls);
  const factoryCalls = new Map<AstRecord, FactoryCall>();
  for (const scoped of calls) {
    const factory = factoryCall(factories, scoped);
    if (factory) factoryCalls.set(scoped.call, factory);
  }
  chainStyles(calls, factoryCalls, code);
  return calls
    .reverse()
    .flatMap((scoped) => factoryCalls.get(scoped.call) ?? attachmentCall(scoped.call) ?? []);
}

type BuilderWrapper = { prefix: string; suffix: string };

function builderObservation(builder: BuilderCall, locationOf: (offset: number) => string) {
  if ("kind" in builder) {
    const args = [builder.kind, locationOf(builder.call.start)];
    if (builder.style) args.push(builder.style);
    return { node: builder.call, helper: "observeNativeBuilder", args };
  }
  if (builder.method === "id")
    return { node: builder.receiver, helper: "observeNativeBuilderId", args: [] };
  return { node: builder.receiver, helper: "observeNativeBuilderMethod", args: [builder.method] };
}

export function planNativeBuilderInstrumentation(
  program: AstRecord,
  code: string,
  locationOf: (offset: number) => string,
) {
  const wrappers = new Map<AstRecord, BuilderWrapper>();
  const bindings: [string, string][] = [];
  const builders = scanBuilderCalls(program, code);
  if (builders.length === 0) return { wrappers, bindings };

  const identifiers = new Set<string>();
  visitAst(
    program,
    (node) => {
      if (isIdentifier(node)) identifiers.add(node.name);
    },
    new WeakSet(),
  );
  const aliases = new Map<string, string>();
  for (const builder of builders) {
    const { node, helper, args } = builderObservation(builder, locationOf);
    const alias =
      aliases.get(helper) ??
      addAlias(helper, helper.replace("observe", "__orcaObserve"), identifiers, bindings);
    aliases.set(helper, alias);
    const inner = wrappers.get(node);
    const argumentsText = args.map((argument) => `, ${JSON.stringify(argument)}`).join("");
    wrappers.set(node, {
      prefix: `${alias}(${inner?.prefix ?? ""}`,
      suffix: `${inner?.suffix ?? ""}${argumentsText})`,
    });
  }
  return { wrappers, bindings };
}

function exportedIdLiterals(path: string): [string, string][] {
  const parsed = parseSync(path, readFileSync(path, "utf8"));
  const literals: [string, string][] = [];
  for (const declaration of parsed.program.body) {
    if (
      declaration.type !== "ExportNamedDeclaration" ||
      declaration.declaration?.type !== "VariableDeclaration"
    )
      continue;
    for (const binding of declaration.declaration.declarations) {
      if (
        binding.id.type === "Identifier" &&
        binding.init?.type === "Literal" &&
        typeof binding.init.value === "string"
      )
        literals.push([binding.id.name, binding.init.value]);
    }
  }
  return literals;
}

export function componentTreeBuildOptions(root: string): {
  root: string;
  editor: string;
  sourceFiles: string[];
  staticIds: string[];
  idPrefixes: string[];
} {
  const sourceFiles = ["src/app", "src/vite-plus/inject/devtools"]
    .flatMap((directory) =>
      readdirSync(join(root, directory), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && /(?:\.[cm]?tsx?|\.herdr)$/.test(entry.name))
        .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join("/")),
    )
    .sort();
  const directory = join(root, "src/settings/definitions/ui-ids");
  const ids = readdirSync(directory)
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .flatMap((file) => exportedIdLiterals(join(directory, file)));
  return {
    root,
    editor: process.env.ORCA_DEVTOOLS_EDITOR ?? "code",
    sourceFiles,
    staticIds: ids.filter(([name]) => name.endsWith("_ID")).map(([, value]) => value),
    idPrefixes: ids.filter(([name]) => name.endsWith("_ID_PREFIX")).map(([, value]) => value),
  };
}
