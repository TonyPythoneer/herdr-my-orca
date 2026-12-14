import MagicString from "magic-string";
import { STAGE_MAP_SOURCE } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/source-map";
import { parseOxc, type OxcNode } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const PARAM_PREFIX = "__p_";

type Visit = (node: OxcNode, parent: OxcNode | undefined, key: string) => void;

type Candidate = {
  fn: OxcNode;
  param: string;
  calls: OxcNode[];
  members: Array<{ node: OxcNode; key: string }>;
  called: Set<string>;
  destructure?: { statement: OxcNode; locals: Map<string, string> };
};

function walk(node: OxcNode, visit: Visit, parent?: OxcNode, key = ""): void {
  visit(node, parent, key);
  for (const [childKey, value] of Object.entries(node)) {
    for (const child of Array.isArray(value) ? value : [value]) {
      if (child && typeof child === "object" && typeof (child as OxcNode).type === "string") {
        walk(child as OxcNode, visit, node, childKey);
      }
    }
  }
}

function propertyKey(property: OxcNode): string | undefined {
  if (property.type !== "Property" || property.computed || property.kind !== "init")
    return undefined;
  if (property.method === true) return undefined;
  const key = property.key as OxcNode;
  const name = key.type === "Identifier" ? key.name : key.value;
  return typeof name === "string" && IDENTIFIER.test(name) ? name : undefined;
}

function callKeys(call: OxcNode): string[] | undefined {
  const args = call.arguments as OxcNode[];
  if (args.length !== 1 || args[0].type !== "ObjectExpression") return undefined;
  const keys = (args[0].properties as OxcNode[]).map(propertyKey);
  if (keys.some((key) => key === undefined)) return undefined;
  const names = keys as string[];
  return new Set(names).size === names.length ? names : undefined;
}

function topLevelFunctions(program: OxcNode): Map<string, OxcNode> {
  const functions = new Map<string, OxcNode>();
  for (const statement of program.body as OxcNode[]) {
    const params = (statement.params ?? []) as OxcNode[];
    const name = (statement.id as OxcNode | undefined)?.name;
    if (statement.type !== "FunctionDeclaration" || typeof name !== "string") continue;
    if (params.length === 1 && params[0].type === "Identifier") functions.set(name, statement);
  }
  return functions;
}

function callSites(program: OxcNode, functions: Map<string, OxcNode>): Map<string, OxcNode[]> {
  const calls = new Map<string, OxcNode[]>();
  const rejected = new Set<string>();
  walk(program, (node, parent, key) => {
    const name = node.name as string;
    if (node.type !== "Identifier" || !functions.has(name)) return;
    if (parent === functions.get(name) && key === "id") return;
    const isCall = parent?.type === "CallExpression" && key === "callee" && callKeys(parent);
    if (isCall) calls.set(name, [...(calls.get(name) ?? []), parent]);
    else rejected.add(name);
  });
  for (const name of rejected) calls.delete(name);
  return calls;
}

function destructureOf(statement: OxcNode, param: string): Candidate["destructure"] | null {
  const [declarator, ...rest] = (statement.declarations ?? []) as OxcNode[];
  const id = declarator?.id as OxcNode | undefined;
  const init = declarator?.init as OxcNode | undefined;
  if (rest.length > 0 || id?.type !== "ObjectPattern") return null;
  if (init?.type !== "Identifier" || init.name !== param) return null;
  const locals = patternLocals(id);
  return locals ? { statement, locals } : null;
}

function patternLocals(pattern: OxcNode): Map<string, string> | null {
  const locals = new Map<string, string>();
  for (const property of pattern.properties as OxcNode[]) {
    const key = propertyKey(property);
    const value = property.value as OxcNode | undefined;
    if (!key || value?.type !== "Identifier") return null;
    locals.set(key, value.name as string);
  }
  return locals;
}

function isWrite(parent: OxcNode | undefined, key: string): boolean {
  if (parent?.type === "AssignmentExpression") return key === "left";
  if (parent?.type === "UnaryExpression") return parent.operator === "delete";
  return parent?.type === "UpdateExpression";
}

function memberUse(
  member: OxcNode,
  parent: OxcNode | undefined,
  key: string,
): "read" | "call" | null {
  if (member.computed || member.optional === true || isWrite(parent, key)) return null;
  return parent?.type === "CallExpression" && key === "callee" ? "call" : "read";
}

type Parents = Map<OxcNode, [OxcNode | undefined, string]>;

function recordMember(candidate: Candidate, parents: Parents, member: OxcNode): boolean {
  const [parent, key] = parents.get(member) ?? [undefined, ""];
  const use = memberUse(member, parent, key);
  if (use === null) return false;
  const name = (member.property as OxcNode).name as string;
  candidate.members.push({ node: member, key: name });
  if (use === "call") candidate.called.add(name);
  return true;
}

function recordDestructure(candidate: Candidate, parents: Parents, declarator: OxcNode): boolean {
  const statement = parents.get(declarator)?.[0];
  const destructure = statement ? destructureOf(statement, candidate.param) : null;
  if (destructure) candidate.destructure = destructure;
  return destructure !== null;
}

function paramUseIsValid(
  candidate: Candidate,
  parents: Parents,
  parent: OxcNode | undefined,
  key: string,
): boolean {
  if (parent?.type === "MemberExpression" && key === "object") {
    return recordMember(candidate, parents, parent);
  }
  if (parent?.type === "VariableDeclarator" && key === "init" && !candidate.destructure) {
    return recordDestructure(candidate, parents, parent);
  }
  return parent?.type === "MemberExpression" && key === "property";
}

function analyzeBody(fn: OxcNode, calls: OxcNode[]): Candidate | null {
  const param = (fn.params as OxcNode[])[0].name as string;
  const candidate: Candidate = { fn, param, calls, members: [], called: new Set() };
  const parents: Parents = new Map();
  let valid = true;
  walk(fn.body as OxcNode, (node, parent, key) => {
    parents.set(node, [parent, key]);
    if (node.type !== "Identifier") return;
    if (node.name === "arguments") valid = false;
    if (node.name === param && !paramUseIsValid(candidate, parents, parent, key)) valid = false;
  });
  return valid ? candidate : null;
}

function calledKeysAreArrows(candidate: Candidate): boolean {
  return candidate.calls.every((call) =>
    ((call.arguments as OxcNode[])[0].properties as OxcNode[]).every(
      (property) =>
        !candidate.called.has(propertyKey(property) as string) ||
        (property.value as OxcNode).type === "ArrowFunctionExpression",
    ),
  );
}

function parameterOrder(candidate: Candidate): string[] | null {
  const sequences = candidate.calls.map((call) => callKeys(call) as string[]);
  const read = [
    ...candidate.members.map((member) => member.key),
    ...(candidate.destructure?.locals.keys() ?? []),
  ];
  const keys = [...new Set([...sequences.flat(), ...read])];
  return topologicalOrder(keys, sequences);
}

function successors(keys: string[], sequences: string[][]): Map<string, Set<string>> {
  const after = new Map(keys.map((key) => [key, new Set<string>()]));
  for (const sequence of sequences) {
    for (let index = 1; index < sequence.length; index += 1) {
      after.get(sequence[index - 1])?.add(sequence[index]);
    }
  }
  return after;
}

function topologicalOrder(keys: string[], sequences: string[][]): string[] | null {
  const count = (key: string) => sequences.filter((sequence) => sequence.includes(key)).length;
  const after = successors(keys, sequences);
  const incoming = new Map(keys.map((key) => [key, 0]));
  for (const targets of after.values()) {
    for (const target of targets) incoming.set(target, (incoming.get(target) ?? 0) + 1);
  }
  const order: string[] = [];
  const ready = keys.filter((key) => incoming.get(key) === 0);
  while (ready.length > 0) {
    ready.sort((a, b) => count(b) - count(a) || keys.indexOf(a) - keys.indexOf(b));
    const key = ready.shift() as string;
    order.push(key);
    for (const target of after.get(key) ?? []) {
      incoming.set(target, (incoming.get(target) ?? 0) - 1);
      if (incoming.get(target) === 0) ready.push(target);
    }
  }
  return order.length === keys.length ? order : null;
}

function uniqueName(base: string, taken: Set<string>): string {
  let name = base;
  for (let index = 1; taken.has(name); index += 1) name = `${base}${index}`;
  taken.add(name);
  return name;
}

function rewriteCall(output: MagicString, call: OxcNode, order: string[]): void {
  const object = (call.arguments as OxcNode[])[0];
  const properties = object.properties as OxcNode[];
  const present = new Map(properties.map((property) => [propertyKey(property), property]));
  const last = Math.max(
    -1,
    ...properties.map((property) => order.indexOf(propertyKey(property) as string)),
  );
  if (properties.length === 0) {
    output.remove(object.start, object.end);
    return;
  }
  output.remove(object.start, properties[0].start);
  output.remove(properties[properties.length - 1].end, object.end);
  let gap = "";
  for (const key of order.slice(0, last + 1)) {
    const property = present.get(key);
    if (!property) {
      gap += "void 0, ";
      continue;
    }
    const value = property.value as OxcNode;
    if (property.shorthand !== true) output.remove(property.start, value.start);
    if (gap) output.appendLeft(property.start, gap);
    gap = "";
  }
}

function rewrite(output: MagicString, candidate: Candidate, taken: Set<string>): void {
  const order = parameterOrder(candidate) as string[];
  const locals = new Map(candidate.destructure?.locals ?? []);
  for (const key of order) {
    if (!locals.has(key)) locals.set(key, uniqueName(PARAM_PREFIX + key, taken));
  }
  const param = (candidate.fn.params as OxcNode[])[0];
  output.overwrite(param.start, param.end, order.map((key) => locals.get(key)).join(", "));
  if (candidate.destructure) {
    output.remove(candidate.destructure.statement.start, candidate.destructure.statement.end);
  }
  for (const member of candidate.members) {
    output.overwrite(member.node.start, member.node.end, locals.get(member.key) as string);
  }
  for (const call of candidate.calls) rewriteCall(output, call, order);
}

function identifierNames(program: OxcNode): Set<string> {
  const names = new Set<string>();
  walk(program, (node) => {
    if (node.type === "Identifier" && typeof node.name === "string") names.add(node.name);
  });
  return names;
}

export function positionalProps(code: string): { code: string; map: string } | null {
  const parsed = parseOxc(code, "ts");
  if (parsed.errors.length > 0) return null;
  const program = parsed.program as unknown as OxcNode;
  const functions = topLevelFunctions(program);
  const candidates = [...callSites(program, functions)]
    .map(([name, calls]) => analyzeBody(functions.get(name) as OxcNode, calls))
    .filter((candidate): candidate is Candidate => candidate !== null)
    .filter((candidate) => calledKeysAreArrows(candidate) && parameterOrder(candidate) !== null);
  if (candidates.length === 0) return null;
  const output = new MagicString(code);
  const taken = identifierNames(program);
  for (const candidate of candidates) rewrite(output, candidate, taken);
  return {
    code: output.toString(),
    map: output.generateMap({ hires: true, source: STAGE_MAP_SOURCE }).toString(),
  };
}
