import { parseOxc } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import type { NativeTagSpec } from "@/vite-plus/config/native-tags";

type Node = { type: string; start?: number | null; end?: number | null } & Record<string, any>;

type Variant = { arity: number; type: string };

type Method = { name: string; variants: Variant[]; mask: number };

type PropsInterface = { extendsNames: string[]; lines: string[] };

type Interface = { module: string; node: Node; extendsNames: string[] };

type Host = {
  source: string;
  interfaces: Map<string, Interface>;
  modules: Map<string, Node[]>;
  methodsByInterface: Map<Interface, Method[]>;
  locatedByType: Map<string, Map<string, Located>>;
  declaredByModule: Map<string, Set<string>>;
  importedByModule: Map<string, Map<string, string>>;
};

const NON_PROP_METHODS = new Set(["child", "children", "when", "map"]);
const ROOT_ELEMENT = "NativeElement";
const CHILDREN_TYPE = "NativeChildren";

let cachedSource: string | undefined;
let cachedHost: Host | undefined;

function moduleName(node: Node): string {
  return node.id.value as string;
}

function exportedDeclaration(statement: Node): Node | undefined {
  return statement.type === "ExportNamedDeclaration" ? statement.declaration : undefined;
}

function parseHost(source: string): Host {
  const parsed = parseOxc(source, "ts");
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const ast = { program: parsed.program, comments: parsed.comments };
  const modules = new Map<string, Node[]>();
  const interfaces = new Map<string, Interface>();
  for (const node of ast.program.body as Node[]) {
    if (node.type !== "TSModuleDeclaration" || node.id.type !== "Literal") continue;
    const body = node.body.body as Node[];
    modules.set(moduleName(node), body);
    for (const statement of body) {
      const declaration = exportedDeclaration(statement);
      if (declaration?.type !== "TSInterfaceDeclaration") continue;
      const extendsNames = (declaration.extends ?? [])
        .map((heritage: Node) => heritage.expression?.name as string | undefined)
        .filter((name: string | undefined): name is string => typeof name === "string");
      interfaces.set(declaration.id.name, {
        module: moduleName(node),
        node: declaration,
        extendsNames,
      });
    }
  }
  return {
    source,
    interfaces,
    modules,
    methodsByInterface: new Map(),
    locatedByType: new Map(),
    declaredByModule: new Map(),
    importedByModule: new Map(),
  };
}

function parseHostCached(source: string): Host {
  if (cachedHost !== undefined && cachedSource === source) return cachedHost;
  const host = parseHost(source);
  cachedSource = source;
  cachedHost = host;
  return host;
}

function text(host: Host, node: Node): string {
  return host.source.slice(node.start ?? 0, node.end ?? 0);
}

function typeText(host: Host, node: Node): string {
  const value = text(host, node);
  return node.type === "TSFunctionType" && !value.startsWith("(") ? `(${value})` : value;
}

function parameterList(node: Node): Node[] {
  return (node.parameters ?? node.params ?? []).filter(
    (parameter: Node) => !(parameter.type === "Identifier" && parameter.name === "this"),
  );
}

function parameterType(host: Host, parameter: Node): string {
  if (parameter.type === "RestElement")
    throw new Error(`rest parameters are not supported: ${text(host, parameter)}`);
  return typeText(host, parameter.typeAnnotation.typeAnnotation);
}

function variantType(types: string[], tupleOnly: boolean): string {
  if (types.length === 0) return "boolean";
  if (types.length === 1 && !tupleOnly) return types[0] ?? "";
  return `[${types.join(", ")}]`;
}

function methodVariants(host: Host, signatures: Node[]): Method {
  const maxArity = Math.max(...signatures.map((signature) => parameterList(signature).length));
  const variants: Variant[] = [];
  let mask = 0;
  for (const signature of signatures) {
    const parameters = parameterList(signature);
    const required = parameters.filter((parameter) => !parameter.optional).length;
    for (let arity = required; arity <= parameters.length; arity += 1) {
      const types = parameters.slice(0, arity).map((parameter) => parameterType(host, parameter));
      variants.push({ arity, type: variantType(types, maxArity >= 2) });
      mask |= 1 << arity;
    }
  }
  const name = signatures[0]?.key.name as string;
  return { name, variants, mask };
}

function interfaceMethods(host: Host, entry: Interface): Method[] {
  const cached = host.methodsByInterface.get(entry);
  if (cached !== undefined) return cached;
  const grouped = new Map<string, Node[]>();
  for (const member of entry.node.body.body as Node[]) {
    if (member.type !== "TSMethodSignature") continue;
    const name = member.key.name as string;
    grouped.set(name, [...(grouped.get(name) ?? []), member]);
  }
  const methods = [...grouped.values()].map((signatures) => methodVariants(host, signatures));
  host.methodsByInterface.set(entry, methods);
  return methods;
}

function elementChain(host: Host, name: string): string[] {
  const entry = host.interfaces.get(name);
  if (!entry) throw new Error(`unknown element interface ${name}`);
  return [...entry.extendsNames.flatMap((base) => elementChain(host, base)), name];
}

function builderInterfaces(host: Host): string[] {
  return [...host.interfaces.keys()].filter((name) => {
    try {
      return elementChain(host, name).includes(ROOT_ELEMENT);
    } catch {
      return false;
    }
  });
}

export function methodArity(hostDts: string): ReadonlyMap<string, number> {
  const host = parseHostCached(hostDts);
  const arity = new Map<string, number>();
  for (const name of builderInterfaces(host)) {
    const entry = host.interfaces.get(name);
    if (!entry) continue;
    for (const method of interfaceMethods(host, entry)) {
      const known = arity.get(method.name);
      if (known !== undefined && known !== method.mask)
        throw new Error(`conflicting arity for ${method.name}`);
      arity.set(method.name, method.mask);
    }
  }
  return arity;
}

function referencedTypeNames(node: unknown, names: Set<string>): void {
  if (Array.isArray(node)) {
    for (const child of node) referencedTypeNames(child, names);
    return;
  }
  if (typeof node !== "object" || node === null) return;
  const current = node as Node;
  if (current.type === "TSTypeReference" && current.typeName.type === "Identifier")
    names.add(current.typeName.name as string);
  if (current.type === "TSImportType") return;
  for (const [key, child] of Object.entries(current)) {
    if (key !== "loc" && key !== "extra") referencedTypeNames(child, names);
  }
}

function declaredNames(body: Node[]): Set<string> {
  const names = new Set<string>();
  for (const statement of body) {
    const declaration = exportedDeclaration(statement);
    const id = declaration?.id;
    if (id?.type === "Identifier") names.add(id.name as string);
  }
  return names;
}

function importedNames(body: Node[]): Map<string, string> {
  const sources = new Map<string, string>();
  for (const statement of body) {
    if (statement.type !== "ImportDeclaration") continue;
    for (const specifier of statement.specifiers as Node[])
      sources.set(specifier.local.name as string, statement.source.value as string);
  }
  return sources;
}

type Located = { module: string; type: string; names: Set<string> };

function locateTypeNames(host: Host, module: string, typeSource: string): Located {
  let byType = host.locatedByType.get(module);
  if (byType === undefined) {
    byType = new Map();
    host.locatedByType.set(module, byType);
  }
  const cached = byType.get(typeSource);
  if (cached !== undefined) return cached;
  const names = new Set<string>();
  const parsed = parseOxc(`type T = ${typeSource};`, "ts");
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  referencedTypeNames(parsed.program.body, names);
  const located = { module, type: typeSource, names };
  byType.set(typeSource, located);
  return located;
}

function importSource(host: Host, module: string, name: string): string {
  const body = host.modules.get(module) ?? [];
  let declared = host.declaredByModule.get(module);
  if (declared === undefined) {
    declared = declaredNames(body);
    host.declaredByModule.set(module, declared);
  }
  if (declared.has(name)) return module;
  let imported = host.importedByModule.get(module);
  if (imported === undefined) {
    imported = importedNames(body);
    host.importedByModule.set(module, imported);
  }
  const source = imported.get(name);
  if (source) return source;
  throw new Error(`cannot resolve type ${name} referenced from ${module}`);
}

function ownMethods(host: Host, name: string): Method[] {
  const entry = host.interfaces.get(name);
  if (!entry) throw new Error(`unknown element interface ${name}`);
  return interfaceMethods(host, entry).filter((method) => !NON_PROP_METHODS.has(method.name));
}

function collectProps(
  host: Host,
  name: string,
  interfaces: Map<string, PropsInterface>,
  located: Located[],
): void {
  const propsName = `${name}Props`;
  if (interfaces.has(propsName)) return;
  const entry = host.interfaces.get(name);
  if (!entry) throw new Error(`unknown element interface ${name}`);
  for (const base of entry.extendsNames) collectProps(host, base, interfaces, located);
  const methods = ownMethods(host, name);
  for (const method of methods)
    for (const variant of method.variants)
      located.push(locateTypeNames(host, entry.module, variant.type));
  interfaces.set(propsName, {
    extendsNames: entry.extendsNames.map((base) => `${base}Props`),
    lines: name === ROOT_ELEMENT ? [...propLines(methods), "  style?: Style;"] : propLines(methods),
  });
}

type Factory = { returns: string; parameters: { name: string; type: string; module: string }[] };

function functionFactory(host: Host, body: Node[], module: string, name: string): Factory | null {
  for (const statement of body) {
    const declaration = exportedDeclaration(statement);
    if (declaration?.type !== "TSDeclareFunction" || declaration.id.name !== name) continue;
    return factoryFromSignature(host, module, declaration, declaration.returnType);
  }
  return null;
}

function factoryFromSignature(
  host: Host,
  module: string,
  signature: Node,
  returnType: Node | undefined,
): Factory {
  const returned = returnType?.typeAnnotation ?? returnType;
  return {
    returns: returned?.typeName?.name as string,
    parameters: parameterList(signature).map((parameter) => ({
      name: parameter.name as string,
      type: parameterType(host, parameter),
      module,
    })),
  };
}

function objectMembers(host: Host, declarator: Node): Node[] {
  const annotation = declarator.id.typeAnnotation.typeAnnotation as Node;
  if (annotation.type === "TSTypeLiteral") return annotation.members;
  return host.interfaces.get(annotation.typeName.name)?.node.body.body ?? [];
}

function signatureFactory(host: Host, module: string, member: Node): Factory {
  if (member.type === "TSMethodSignature")
    return factoryFromSignature(host, module, member, member.returnType);
  const fn = member.typeAnnotation.typeAnnotation as Node;
  return factoryFromSignature(host, module, fn, fn.typeAnnotation ?? fn.returnType);
}

function memberFactory(
  host: Host,
  body: Node[],
  module: string,
  object: string,
  member: string,
): Factory | null {
  for (const statement of body) {
    const declarator = exportedDeclaration(statement)?.declarations?.[0] as Node | undefined;
    if (declarator?.id.name !== object) continue;
    const found = objectMembers(host, declarator).find(
      (candidate) => candidate.key?.name === member,
    );
    if (found) return signatureFactory(host, module, found);
  }
  return null;
}

function resolveFactory(host: Host, spec: NativeTagSpec): Factory {
  const body = host.modules.get(spec.from) ?? [];
  const [object, member] = spec.factory.split(".");
  const factory =
    member === undefined
      ? functionFactory(host, body, spec.from, object ?? "")
      : memberFactory(host, body, spec.from, object ?? "", member);
  if (!factory) throw new Error(`cannot resolve factory ${spec.factory} in ${spec.from}`);
  return factory;
}

function propLines(methods: Method[]): string[] {
  return methods.map((method) => {
    const types = [...new Set(method.variants.map((variant) => variant.type))];
    return `  ${method.name}?: ${types.join(" | ")};`;
  });
}

function tagType(propsName: string, args: { name: string; type: string }[]): string {
  if (args.length === 0) return `${propsName} & ${CHILDREN_TYPE}`;
  const omitted = args.map((arg) => JSON.stringify(arg.name)).join(" | ");
  const required = args.map((arg) => `${arg.name}: ${arg.type}`).join("; ");
  return `Omit<${propsName}, ${omitted}> & ${CHILDREN_TYPE} & { ${required} }`;
}

function isComponentTag(tag: string): boolean {
  return /^[A-Z]/.test(tag);
}

export function generateNativeJsxTypes(
  hostDts: string,
  tags: Readonly<Record<string, NativeTagSpec>>,
): string {
  const host = parseHostCached(hostDts);
  const located: Located[] = [];
  const propsInterfaces = new Map<string, PropsInterface>();
  const tagTypes = new Map<string, string>();
  for (const [tag, spec] of Object.entries(tags)) {
    const factory = resolveFactory(host, spec);
    const args = spec.args.map((arg, index) => {
      const parameter = factory.parameters[index];
      if (!parameter) throw new Error(`factory ${spec.factory} has no parameter for ${arg}`);
      located.push(locateTypeNames(host, parameter.module, parameter.type));
      return { name: arg, type: parameter.type };
    });
    collectProps(host, factory.returns, propsInterfaces, located);
    tagTypes.set(tag, tagType(`${factory.returns}Props`, args));
  }
  const imports = new Map<string, Set<string>>();
  for (const entry of located) {
    for (const name of entry.names) {
      const source = importSource(host, entry.module, name);
      imports.set(source, (imports.get(source) ?? new Set()).add(name));
    }
  }
  imports.set("gpui-kit", (imports.get("gpui-kit") ?? new Set()).add(ROOT_ELEMENT).add("Entity"));
  imports.set("@/app/runtime/style-properties", new Set(["Style"]));
  return renderFile(withoutDuplicateNames(imports), propsInterfaces, tagTypes);
}

function withoutDuplicateNames(imports: Map<string, Set<string>>): Map<string, Set<string>> {
  const seen = new Set<string>();
  const sources = [...imports.keys()].sort((left, right) => left.localeCompare(right));
  return new Map(
    sources.map((source) => {
      const names = [...(imports.get(source) ?? [])].filter((name) => !seen.has(name));
      for (const name of names) seen.add(name);
      return [source, new Set(names)];
    }),
  );
}

function renderFile(
  imports: Map<string, Set<string>>,
  propsInterfaces: Map<string, PropsInterface>,
  tagTypes: Map<string, string>,
): string {
  const importLines = [...imports.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([source, names]) => `import type { ${[...names].sort().join(", ")} } from "${source}";`);
  const interfaces = [...propsInterfaces.entries()].flatMap(([name, entry]) => [
    `export interface ${name}${entry.extendsNames.length ? ` extends ${entry.extendsNames.join(", ")}` : ""} {`,
    ...entry.lines,
    "}",
    "",
  ]);
  const intrinsic = [...tagTypes.entries()]
    .filter(([tag]) => !isComponentTag(tag))
    .map(([tag, type]) => `    ${tag}: ${type};`);
  const components = [...tagTypes.entries()]
    .filter(([tag]) => isComponentTag(tag))
    .map(([tag, type]) => `  const ${tag}: (props: ${type}) => ${ROOT_ELEMENT};`);
  return [
    ...importLines,
    "",
    "export type NativeChild =",
    `  | ${ROOT_ELEMENT}`,
    "  | Entity",
    "  | string",
    "  | number",
    "  | boolean",
    "  | null",
    "  | undefined",
    "  | readonly NativeChild[];",
    "",
    `export interface ${CHILDREN_TYPE} {`,
    "  children?: NativeChild;",
    "}",
    "",
    ...interfaces,
    `export function jsx(tag: unknown, props: unknown, key?: unknown): ${ROOT_ELEMENT};`,
    "export declare const jsxs: typeof jsx;",
    "export declare const jsxDEV: typeof jsx;",
    "",
    "declare global {",
    ...components,
    "}",
    "",
    "export namespace JSX {",
    `  export type Element = ${ROOT_ELEMENT};`,
    "  export interface ElementChildrenAttribute {",
    "    children: {};",
    "  }",
    "  export interface IntrinsicElements {",
    ...intrinsic,
    "  }",
    "}",
    "",
  ].join("\n");
}
