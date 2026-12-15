import MagicString from "magic-string";
import { STAGE_MAP_SOURCE } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/source-map";
import { parseOxc, type OxcNode } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";

const HELPER = /^withProp(?:\$\d+)?$/;
const METHOD = /^[A-Za-z_$][\w$]*$/;
const CHAINABLE = new Set([
  "CallExpression",
  "MemberExpression",
  "Identifier",
  "ThisExpression",
  "ParenthesizedExpression",
]);

const NAME_PARENTS = new Set([
  "MemberExpression",
  "Property",
  "MethodDefinition",
  "PropertyDefinition",
]);

type Visit = (node: OxcNode, parent: OxcNode | undefined, key: string) => void;

function walk(node: OxcNode, visit: Visit, parent?: OxcNode, key = ""): void {
  visit(node, parent, key);
  for (const [childKey, value] of Object.entries(node)) {
    const children = Array.isArray(value) ? value : [value];
    for (const child of children) {
      if (child && typeof child === "object" && typeof (child as OxcNode).type === "string") {
        walk(child as OxcNode, visit, node, childKey);
      }
    }
  }
}

function helperName(program: OxcNode): string | undefined {
  const body = (program.body ?? []) as OxcNode[];
  const names = body
    .filter((statement) => statement.type === "FunctionDeclaration")
    .map((statement) => (statement.id as OxcNode | undefined)?.name)
    .filter((name): name is string => typeof name === "string" && HELPER.test(name));
  return names.length === 1 ? names[0] : undefined;
}

function isLiteralValue(node: OxcNode): boolean {
  if (node.type === "Literal") {
    return ["string", "number", "boolean"].includes(typeof node.value);
  }
  return node.type === "TemplateLiteral" && (node.expressions as OxcNode[]).length === 0;
}

function helperArgs(node: OxcNode | undefined, helper: string): OxcNode[] | undefined {
  const callee = node?.callee as OxcNode | undefined;
  const args = (node?.arguments ?? []) as OxcNode[];
  const isHelper = node?.type === "CallExpression" && callee?.type === "Identifier";
  return isHelper && callee.name === helper && args.length === 3 ? args : undefined;
}

function literalMethod(
  node: OxcNode,
  helper: string,
  consts: ReadonlySet<string>,
): string | undefined {
  const [, method, value] = helperArgs(node, helper) ?? [];
  if (!method || !value) return undefined;
  const defined =
    isLiteralValue(value) || (value.type === "Identifier" && consts.has(value.name as string));
  if (!defined) return undefined;
  const name = staticString(method);
  return name !== undefined && METHOD.test(name) ? name : undefined;
}

function staticString(node: OxcNode): string | undefined {
  if (node.type === "Literal") return typeof node.value === "string" ? node.value : undefined;
  if (node.type !== "TemplateLiteral" || (node.expressions as OxcNode[]).length > 0) {
    return undefined;
  }
  const cooked = ((node.quasis as OxcNode[])[0]?.value as { cooked?: string } | undefined)?.cooked;
  return cooked ?? undefined;
}

function literalDeclarationIds(program: OxcNode): Set<OxcNode> {
  const ids = new Set<OxcNode>();
  walk(program, (node) => {
    if (node.type !== "VariableDeclaration" || node.kind !== "const") return;
    for (const declarator of node.declarations as OxcNode[]) {
      const id = declarator.id as OxcNode;
      const init = declarator.init as OxcNode | null;
      if (id.type === "Identifier" && init && isLiteralValue(init)) ids.add(id);
    }
  });
  return ids;
}

function isNameOnly(parent: OxcNode | undefined, key: string): boolean {
  const isName = (key === "key" || key === "property") && NAME_PARENTS.has(parent?.type ?? "");
  return isName && parent?.computed !== true && parent?.shorthand !== true;
}

function literalConstNames(program: OxcNode, helper: string): Set<string> {
  const declarations = literalDeclarationIds(program);
  const declared = new Set<string>();
  const disqualified = new Set<string>();
  walk(program, (node, parent, key) => {
    if (node.type !== "Identifier" || typeof node.name !== "string") return;
    if (declarations.has(node)) declared.add(node.name);
    else if (helperArgs(parent, helper)?.[2] !== node && !isNameOnly(parent, key)) {
      disqualified.add(node.name);
    }
  });
  return new Set([...declared].filter((name) => !disqualified.has(name)));
}

function isShadowed(program: OxcNode, helper: string): boolean {
  let shadowed = false;
  walk(program, (node, parent, key) => {
    if (node.type !== "Identifier" || node.name !== helper) return;
    const isCallee = parent?.type === "CallExpression" && key === "callee";
    const isDeclaration = parent?.type === "FunctionDeclaration" && key === "id";
    if (!isCallee && !isDeclaration) shadowed = true;
  });
  return shadowed;
}

export function inlineLiteralProps(code: string): { code: string; map: string } | null {
  const parsed = parseOxc(code, "ts");
  if (parsed.errors.length > 0) return null;
  const program = parsed.program as unknown as OxcNode;
  const helper = helperName(program);
  if (!helper || isShadowed(program, helper)) return null;
  const consts = literalConstNames(program, helper);
  const output = new MagicString(code);
  let changed = false;
  walk(program, (node) => {
    const method = literalMethod(node, helper, consts);
    if (!method) return;
    const [element, , value] = node.arguments as OxcNode[];
    const wrap = !CHAINABLE.has(element.type);
    output.overwrite(node.start, element.start, wrap ? "(" : "");
    output.overwrite(
      element.end,
      node.end,
      `${wrap ? ")" : ""}.${method}(${code.slice(value.start, value.end)})`,
    );
    changed = true;
  });
  if (!changed) return null;
  return {
    code: output.toString(),
    map: output.generateMap({ hires: true, source: STAGE_MAP_SOURCE }).toString(),
  };
}
