import { parseSync } from "vite-plus";
import { STYLE_PROPERTIES, type Style } from "@/app/runtime/style-properties";
import { resolveStyles, type Styles } from "@/app/runtime/styles";

type Node = { type: string; start: number; end: number } & Record<string, any>;

export type StyleModule = { file: string; code: string };

export type StyleReader = (specifier: string, fromFile: string) => StyleModule | undefined;

export type StyleSource = {
  file: string;
  code: string;
  read: StyleReader;
  element?: string;
  themeAlias?: string;
  applyStyleName?: string;
  resolveStylesName?: string;
};

export type StyleApplicator = {
  name: string;
  code: string;
  params: string[];
  ui?: string;
  runtime?: string;
};

export type LoweredStyle =
  | { chain: string }
  | { applicator: StyleApplicator }
  | { runtime: string }
  | { diagnostic: string; offset: number };

type Import = { source: string; imported: string };

type ParsedModule = {
  file: string;
  code: string;
  program: Node;
  imports: Map<string, Import>;
  consts: Map<string, Node>;
  declarators: Map<string, Node>;
  exports: Map<string, Node>;
};

type LowerContext = {
  module: ParsedModule;
  source: StyleSource;
  element: string;
  themeAlias: string;
  applyStyle: string;
  resolveStyles: string;
};

const PARSED = new Map<string, ParsedModule>();
const CONSTANT = /^[A-Z][A-Z0-9_]*$/;
const constantAssignment = (name: string): RegExp =>
  new RegExp(`^export const\\s+${name}\\s*=\\s*(.+?);?\\s*$`, "m");

class StaticError extends Error {}

function nodes(value: unknown): Node[] {
  return Array.isArray(value) ? value.filter(isNode) : [];
}

function isNode(value: unknown): value is Node {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Node).type === "string" &&
    typeof (value as Node).start === "number" &&
    typeof (value as Node).end === "number"
  );
}

function propertyName(node: unknown): string | undefined {
  if (!isNode(node)) return undefined;
  if (node.type === "Identifier") return node.name as string;
  if (node.type === "Literal") return String(node.value);
  return undefined;
}

function collectImports(program: Node): Map<string, Import> {
  const imports = new Map<string, Import>();
  for (const statement of nodes(program.body)) {
    if (statement.type !== "ImportDeclaration") continue;
    const source = statement.source?.value;
    if (typeof source !== "string") continue;
    for (const specifier of nodes(statement.specifiers)) {
      if (specifier.type !== "ImportSpecifier" || !specifier.local?.name) continue;
      imports.set(specifier.local.name, {
        source,
        imported: specifier.imported?.name ?? specifier.local.name,
      });
    }
  }
  return imports;
}

function collectVariables(
  statement: Node,
  declaration: Node,
  consts: Map<string, Node>,
  exports: Map<string, Node>,
): void {
  if (declaration.type !== "VariableDeclaration") return;
  for (const declarator of nodes(declaration.declarations)) {
    const name = declarator.id?.name;
    if (typeof name !== "string") continue;
    consts.set(name, declarator.init);
    if (statement.type === "ExportNamedDeclaration") exports.set(name, declarator.init);
  }
}

function collectReExports(
  program: Node,
  consts: Map<string, Node>,
  exports: Map<string, Node>,
): void {
  for (const statement of nodes(program.body)) {
    if (statement.type !== "ExportNamedDeclaration" || statement.declaration) continue;
    for (const specifier of nodes(statement.specifiers)) {
      if (!specifier.exported?.name || !specifier.local?.name) continue;
      const init = consts.get(specifier.local.name);
      if (init) exports.set(specifier.exported.name, init);
    }
  }
}

function collectDeclarations(program: Node): {
  consts: Map<string, Node>;
  exports: Map<string, Node>;
} {
  const consts = new Map<string, Node>();
  const exports = new Map<string, Node>();
  for (const statement of nodes(program.body)) {
    const declaration =
      statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
    if (!declaration) continue;
    collectVariables(statement, declaration, consts, exports);
    if (declaration.type === "FunctionDeclaration" && declaration.id?.name)
      exports.set(declaration.id.name, declaration);
  }
  collectReExports(program, consts, exports);
  return { consts, exports };
}

function collectDeclarators(program: Node): Map<string, Node> {
  const declarators = new Map<string, Node>();
  const collect = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) collect(item);
      return;
    }
    if (!isNode(value)) return;
    if (value.type === "VariableDeclarator" && typeof value.id?.name === "string" && value.init)
      declarators.set(value.id.name, value.init);
    for (const [key, child] of Object.entries(value)) {
      if (key === "loc" || key === "start" || key === "end") continue;
      collect(child);
    }
  };
  collect(program);
  return declarators;
}

function parseModule(file: string, code: string): ParsedModule {
  const key = `${file}\u0000${code.length}\u0000${code}`;
  const cached = PARSED.get(key);
  if (cached) return cached;
  const parsed = parseSync(file, code, { lang: "tsx", sourceType: "module" });
  const program = parsed.program as unknown as Node;
  const { consts, exports } = collectDeclarations(program);
  const module = {
    file,
    code,
    program,
    imports: collectImports(program),
    consts,
    declarators: collectDeclarators(program),
    exports,
  };
  PARSED.set(key, module);
  return module;
}

function resolvePath(specifier: string, fromFile: string): string {
  if (specifier.startsWith("@/")) return `src/${specifier.slice(2)}`;
  if (!specifier.startsWith(".")) return specifier;
  const base = fromFile.split("/").slice(0, -1);
  for (const part of specifier.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") base.pop();
    else base.push(part);
  }
  return base.join("/");
}

function moduleFor(source: StyleSource, specifier: string): ParsedModule {
  for (const candidate of [specifier, `${specifier}.ts`, `${specifier}.tsx`]) {
    const file = resolvePath(candidate, source.file);
    const loaded = source.read(file, source.file);
    if (loaded) return parseModule(loaded.file, loaded.code);
  }
  throw new StaticError(`cannot read style module "${specifier}"`);
}

function evaluateTemplate(node: Node): string {
  if (nodes(node.expressions).length > 0)
    throw new StaticError("template literals in styles must be static");
  return node.quasis.map((quasi: Node) => quasi.value.cooked).join("");
}

function evaluateUnary(node: Node, module: ParsedModule, source: StyleSource): number {
  if (node.operator !== "-") throw new StaticError("unsupported unary expression in styles");
  return -(evaluate(node.argument, module, source) as number);
}

function evaluateObject(node: Node, module: ParsedModule, source: StyleSource): unknown {
  const result: Record<string, unknown> = {};
  for (const property of nodes(node.properties)) {
    if (property.type === "SpreadElement")
      throw new StaticError("spreads are not supported in styles");
    if (property.computed) throw new StaticError("computed keys are not supported in styles");
    const key = propertyName(property.key);
    if (key === undefined) throw new StaticError("unsupported object key in styles");
    result[key] = evaluate(property.value, module, source);
  }
  return result;
}

function evaluateMember(node: Node, module: ParsedModule, source: StyleSource): unknown {
  if (node.computed) throw new StaticError("computed access is not supported in styles");
  const object = evaluate(node.object, module, source) as Record<string, unknown> | undefined;
  const key = propertyName(node.property);
  if (!object || key === undefined) throw new StaticError("unsupported member access in styles");
  return object[key];
}

function evaluateCall(node: Node, module: ParsedModule, source: StyleSource): unknown {
  const callee = propertyName(node.callee) ?? node.callee?.name;
  if (callee !== "defineStyles")
    throw new StaticError("only defineStyles calls are supported in styles");
  const args = nodes(node.arguments);
  const name = evaluate(args[0], module, source);
  const config = evaluate(args[1], module, source) as Record<string, unknown>;
  return { name, ...config };
}

const WRAPPED = new Set(["TSAsExpression", "TSNonNullExpression", "ParenthesizedExpression"]);

function evaluateScalar(node: Node, module: ParsedModule, source: StyleSource): unknown {
  switch (node.type) {
    case "Literal":
      return node.value;
    case "TemplateLiteral":
      return evaluateTemplate(node);
    case "UnaryExpression":
      return evaluateUnary(node, module, source);
    case "ArrayExpression":
      return nodes(node.elements).map((element) => evaluate(element, module, source));
    case "Identifier":
      return evaluateIdentifier(node.name as string, module, source);
    case "MemberExpression":
      return evaluateMember(node, module, source);
    default:
      throw new StaticError(`unsupported expression "${node.type}" in styles`);
  }
}

function evaluate(node: unknown, module: ParsedModule, source: StyleSource): unknown {
  if (!isNode(node)) throw new StaticError("expected an expression");
  if (node.type === "ObjectExpression") return evaluateObject(node, module, source);
  if (node.type === "CallExpression") return evaluateCall(node, module, source);
  if (WRAPPED.has(node.type)) return evaluate(node.expression, module, source);
  return evaluateScalar(node, module, source);
}

function evaluateIdentifier(name: string, module: ParsedModule, source: StyleSource): unknown {
  const local = module.consts.get(name);
  if (local) return evaluate(local, module, source);
  const imported = module.imports.get(name);
  if (!imported) throw new StaticError(`unknown identifier "${name}" in styles`);
  const external = moduleFor(source, imported.source);
  const exported = external.exports.get(imported.imported);
  if (!exported)
    throw new StaticError(`"${imported.imported}" is not exported by ${imported.source}`);
  if (!/^@\/config\/ui-settings\//.test(imported.source))
    return evaluate(exported, external, source);
  const match = CONSTANT.test(imported.imported)
    ? external.code.match(constantAssignment(imported.imported))
    : null;
  if (!match)
    throw new StaticError(`ui-settings constant "${imported.imported}" must be a literal`);
  return evaluate(parseExpression(match[1], external.file), external, source);
}

function parseExpression(code: string, file: string): Node {
  const parsed = parseSync(file, `const __value = ${code};`, {
    lang: "tsx",
    sourceType: "module",
  });
  const program = parsed.program as unknown as Node;
  const statement = nodes(program.body)[0];
  const declarator = nodes(statement?.declarations)[0];
  if (!declarator?.init) throw new StaticError("ui-settings constant must be a literal");
  return declarator.init;
}

function isThemeToken(value: string): boolean {
  return !value.startsWith("#") && /^[a-z_][\w]*$/.test(value);
}

function serializeArgument(value: unknown, themeAlias: string): string {
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value !== "string") throw new StaticError(`unsupported style value ${String(value)}`);
  if (value.startsWith(`${themeAlias}.`)) return value;
  if (isThemeToken(value)) return `${themeAlias}.${value}`;
  return JSON.stringify(value);
}

function chainFor(style: Style, themeAlias: string): string {
  const theme = new Proxy(
    {},
    {
      get: (_target, key) => `${themeAlias}.${String(key)}`,
    },
  ) as Readonly<Record<string, string>>;
  let chain = "";
  for (const property of STYLE_PROPERTIES) {
    const value = style[property.name];
    if (value === undefined) continue;
    if (property.name === "hover") {
      chain += `.hover((el) => el${chainFor(value as Style, themeAlias)})`;
      continue;
    }
    for (const [method, args] of property.lower(value as never, theme)) {
      const values = args.map((argument) => serializeArgument(argument, themeAlias));
      chain += `.${method}(${values.join(", ")})`;
    }
  }
  return chain;
}

function evaluateStyles(
  node: unknown,
  module: ParsedModule,
  source: StyleSource,
): Styles<string, Record<string, Record<string, unknown>>> {
  const value = evaluate(node, module, source) as Styles<
    string,
    Record<string, Record<string, unknown>>
  >;
  if (!value || typeof value !== "object" || !("slots" in value))
    throw new StaticError("style value is not a defineStyles result");
  return value;
}

type SelectionEntry = { name: string; value?: string; expression: string; dynamic: boolean };

function selectionEntry(property: Node, module: ParsedModule, source: StyleSource): SelectionEntry {
  if (property.type === "SpreadElement")
    throw new StaticError("selection spreads are not supported");
  const key = propertyName(property.key);
  if (key === undefined || property.computed)
    throw new StaticError("selection keys must be static");
  const value = property.value;
  if (isNode(value) && value.type === "Literal" && typeof value.value === "string")
    return {
      name: key,
      value: value.value,
      expression: JSON.stringify(value.value),
      dynamic: false,
    };
  if (isNode(value) && value.type === "Identifier")
    return { name: key, expression: value.name as string, dynamic: true };
  throw new StaticError("selection values must be literals or identifiers");
}

function selectionOf(node: unknown, module: ParsedModule, source: StyleSource): SelectionEntry[] {
  if (!isNode(node) || node.type !== "ObjectExpression")
    throw new StaticError("resolveStyles selection must be an object literal");
  return nodes(node.properties).map((property) => selectionEntry(property, module, source));
}

function variantValues(
  styles: Styles<string, Record<string, Record<string, unknown>>>,
  group: string,
): string[] {
  const table = styles.variants?.[group];
  if (!table) throw new StaticError(`no variant table for "${group}"`);
  return Object.keys(table);
}

function applicatorFor(
  styles: Styles<string, Record<string, Record<string, unknown>>>,
  slot: string,
  selection: SelectionEntry[],
  name: string,
  themeAlias: string,
): StyleApplicator {
  const groups = selection.filter((entry) => entry.dynamic);
  const params = groups.map((entry) => entry.expression);
  const defaults = (styles.defaultVariants ?? {}) as Record<string, string>;
  const lines: string[] = [`function ${name}(el, ${params.join(", ")}, ${themeAlias}) {`];
  const emit = (index: number, chosen: Record<string, string>, indent: string): void => {
    if (index >= params.length) {
      lines.push(
        `${indent}return el${chainFor(resolveStyles(styles, { ...defaults, ...chosen })[slot], themeAlias)};`,
      );
      return;
    }
    const entry = groups[index];
    for (const value of variantValues(styles, entry.name)) {
      const keyword = index === 0 ? "if" : "else if";
      lines.push(`${indent}${keyword} (${entry.expression} === ${JSON.stringify(value)}) {`);
      emit(index + 1, { ...chosen, [entry.name]: value }, `${indent}  `);
      lines.push(`${indent}}`);
    }
  };
  emit(0, {}, "  ");
  lines.push("  return el;", "}");
  return { name, code: lines.join("\n"), params };
}

function slice(code: string, node: unknown): string {
  const value = node as Node;
  return code.slice(value.start, value.end);
}

function stylesheetAt(
  context: LowerContext,
  identifier: string,
): {
  module: ParsedModule;
  expression: Node;
} {
  const local = context.module.consts.get(identifier) ?? context.module.declarators.get(identifier);
  if (local) return { module: context.module, expression: local };
  const imported = context.module.imports.get(identifier);
  if (!imported) throw new StaticError(`"${identifier}" is not a stylesheet`);
  const external = moduleFor(context.source, imported.source);
  const expression = external.exports.get(imported.imported);
  if (!expression) throw new StaticError(`"${imported.imported}" is not exported`);
  return { module: external, expression };
}

function stylesheetOf(
  context: LowerContext,
  identifier: string,
): Styles<string, Record<string, Record<string, unknown>>> {
  const { module, expression } = stylesheetAt(context, identifier);
  return evaluateStyles(expression, module, context.source);
}

function lowerResolvedCall(context: LowerContext, call: Node, slot: string): LoweredStyle {
  const args = nodes(call.arguments);
  const stylesNode = args[0];
  if (!isNode(stylesNode) || stylesNode.type !== "Identifier")
    throw new StaticError("resolveStyles must receive a stylesheet identifier");
  const identifier = stylesNode.name as string;
  const styles = stylesheetOf(context, identifier);
  if (!(slot in styles.slots)) throw new StaticError(`unknown slot "${slot}"`);
  const selection = selectionOf(args[1], context.module, context.source);
  const staticSelection = Object.fromEntries(
    selection.filter((entry) => !entry.dynamic).map((entry) => [entry.name, entry.value]),
  );
  const chain = selection.every((entry) => !entry.dynamic)
    ? `el${chainFor(resolveStyles(styles, staticSelection)[slot], context.themeAlias)}`
    : undefined;
  const uiArg = args[2];
  if (!uiArg) {
    if (chain) return { chain: chain.slice(2) };
    const applicator = applicatorFor(
      styles,
      slot,
      selection,
      applicatorName(call, slot),
      context.themeAlias,
    );
    return { applicator };
  }
  const uiText = slice(context.module.code, uiArg);
  const selectionText = slice(context.module.code, args[1]);
  const runtime = `${context.applyStyle}(${context.element}, ${context.resolveStyles}(${identifier}, ${selectionText}, ${uiText}).${slot}, ${context.themeAlias})`;
  if (chain)
    return {
      runtime: `${uiText} === undefined ? ${context.element}${chain.slice(2)} : ${runtime}`,
    };
  const applicator = applicatorFor(
    styles,
    slot,
    selection,
    applicatorName(call, slot),
    context.themeAlias,
  );
  return { applicator: { ...applicator, ui: uiText, runtime } };
}

function lowerStylesheetSlot(
  context: LowerContext,
  object: Node,
  slot: string,
): LoweredStyle | undefined {
  if (
    object.type !== "MemberExpression" ||
    object.computed ||
    propertyName(object.property) !== "slots" ||
    !isNode(object.object) ||
    object.object.type !== "Identifier"
  )
    return undefined;
  const identifier = object.object.name as string;
  const styles = stylesheetOf(context, identifier);
  if (!(slot in styles.slots)) throw new StaticError(`unknown slot "${slot}"`);
  return { chain: chainFor(styles.slots[slot], context.themeAlias) };
}

function lowerLocalSlot(context: LowerContext, object: Node, slot: string): LoweredStyle {
  const identifier = object.name as string;
  const declaration =
    context.module.consts.get(identifier) ?? context.module.declarators.get(identifier);
  if (
    declaration?.type === "CallExpression" &&
    propertyName(declaration.callee) === context.resolveStyles
  )
    return lowerResolvedCall(context, declaration, slot);
  const imported = context.module.imports.get(identifier);
  if (!imported) throw new StaticError(`"${identifier}" is not a stylesheet`);
  const styles = stylesheetOf(context, identifier);
  if (!(slot in styles.slots)) throw new StaticError(`unknown slot "${slot}"`);
  return { chain: chainFor(styles.slots[slot], context.themeAlias) };
}

function lowerMember(context: LowerContext, node: Node): LoweredStyle {
  if (node.computed) throw new StaticError("computed slot access is not supported");
  const slot = propertyName(node.property);
  const object = node.object;
  if (!isNode(object) || slot === undefined)
    throw new StaticError("style must select a named slot");
  if (object.type === "MemberExpression") {
    const member = lowerStylesheetSlot(context, object, slot);
    if (member) return member;
  }
  if (object.type === "Identifier") return lowerLocalSlot(context, object, slot);
  if (object.type === "CallExpression" && propertyName(object.callee) === context.resolveStyles)
    return lowerResolvedCall(context, object, slot);
  throw new StaticError("unsupported style value");
}

function lowerCall(context: LowerContext, node: Node): LoweredStyle {
  const callee = propertyName(node.callee);
  if (callee !== "dynamic") throw new StaticError("unsupported call in a style value");
  const inner = nodes(node.arguments)[0];
  if (!inner) throw new StaticError("dynamic() requires a style expression");
  const style = slice(context.module.code, inner);
  return { runtime: `${context.applyStyle}(${context.element}, ${style}, ${context.themeAlias})` };
}

function lowerExpression(context: LowerContext, node: Node): LoweredStyle {
  if (node.type === "CallExpression") return lowerCall(context, node);
  if (node.type !== "MemberExpression") throw new StaticError("unsupported style value");
  return lowerMember(context, node);
}

export function lowerStyle(source: StyleSource, expression: unknown): LoweredStyle {
  try {
    const context: LowerContext = {
      module: parseModule(source.file, source.code),
      source,
      element: source.element ?? "el",
      themeAlias: source.themeAlias ?? "__theme",
      applyStyle: source.applyStyleName ?? "applyStyle",
      resolveStyles: source.resolveStylesName ?? "resolveStyles",
    };
    if (!isNode(expression)) throw new StaticError("style value is missing");
    return lowerExpression(context, expression);
  } catch (error) {
    if (!(error instanceof StaticError)) throw error;
    return {
      diagnostic: `style-static: ${error.message}; use dynamic(...) for runtime styles`,
      offset: isNode(expression) ? expression.start : 0,
    };
  }
}

function applicatorName(call: Node, slot: string): string {
  return `__style_${slot}_${call.start}`;
}
