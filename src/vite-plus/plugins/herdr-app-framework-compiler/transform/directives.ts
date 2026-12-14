import {
  NodeTypes,
  type AttributeNode,
  type DirectiveNode,
  type ElementNode,
  type ExpressionNode,
  type SourceLocation,
  type TemplateChildNode,
} from "@vue/compiler-core";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";
import {
  CONDITIONAL_DIRECTIVE_KINDS,
  herdrAttributeKind,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/directives";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import type { HerdrSfc } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import {
  readDirectives,
  type HerdrDirective,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/template";
import {
  transformExpression,
  validateHostEvent,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/transform/events";

type Paired = { directive: HerdrDirective; prop: AttributeNode | DirectiveNode };
type Branch = { element: ElementNode; pairs: Paired[]; condition: Paired | undefined };

function isNativeTag(tag: string): boolean {
  return Object.hasOwn(NATIVE_TAGS, tag);
}

function isDirectiveProp(prop: AttributeNode | DirectiveNode): boolean {
  if (prop.type === NodeTypes.ATTRIBUTE) {
    return herdrAttributeKind(prop.name) !== undefined;
  }
  return prop.name === "bind" || prop.name === "on" || prop.name === "slot";
}

function pairDirectives(element: ElementNode, file: string): Paired[] {
  const directives = readDirectives(element, file);
  const props = element.props.filter(isDirectiveProp);
  return directives.map((directive, index) => ({ directive, prop: props[index]! }));
}

function findPair(pairs: Paired[], kind: HerdrDirective["kind"]): Paired | undefined {
  return pairs.find((pair) => pair.directive.kind === kind);
}

function expressionLoc(prop: AttributeNode | DirectiveNode): SourceLocation {
  if (prop.type === NodeTypes.DIRECTIVE) {
    return prop.exp?.loc ?? prop.loc;
  }
  return prop.value?.loc ?? prop.loc;
}

function check(
  expression: string,
  loc: SourceLocation,
  file: string,
  nativeHandler: boolean,
): string {
  return transformExpression(expression, loc, file, nativeHandler);
}

function isWhitespaceText(node: TemplateChildNode): boolean {
  return node.type === NodeTypes.TEXT && node.content.trim() === "";
}

function staticAttribute(attribute: AttributeNode): string {
  if (!attribute.value) {
    return attribute.name;
  }
  const content = attribute.value.content;
  const expression = /^\{([\s\S]*)\}$/.exec(content.trim());
  if (expression) {
    return `${attribute.name}={${expression[1]!.trim()}}`;
  }
  return `${attribute.name}="${content.replace(/"/g, "&quot;")}"`;
}

function slotTemplateName(element: ElementNode, file: string): string | undefined {
  if (element.tag !== "template") {
    return undefined;
  }
  const slot = findPair(pairDirectives(element, file), "slot");
  return slot && slot.directive.kind === "slot" ? slot.directive.name : undefined;
}

function lowerSlotElement(element: ElementNode, file: string, pairs: Paired[]): string {
  const nameAttribute = element.props.find(
    (prop): prop is AttributeNode => prop.type === NodeTypes.ATTRIBUTE && prop.name === "name",
  );
  if (nameAttribute?.value) {
    return `{props.${nameAttribute.value.content}}`;
  }
  const namePair = pairs.find(
    (pair) => pair.directive.kind === "bind" && pair.directive.name === "name",
  );
  if (namePair && namePair.directive.kind === "bind") {
    const checked = check(namePair.directive.expression, expressionLoc(namePair.prop), file, false);
    return `{props[${checked}]}`;
  }
  return "{props.children}";
}

function expressionText(node: ExpressionNode): string {
  if (node.type === NodeTypes.SIMPLE_EXPRESSION) {
    return node.content;
  }
  let text = "";
  for (const child of node.children) {
    if (typeof child === "string") {
      text += child;
    } else if (child && typeof child === "object") {
      const content = (child as { content?: unknown }).content;
      if (typeof content === "string") {
        text += content;
      }
    }
  }
  return text;
}

function lowerNode(node: TemplateChildNode, file: string): string {
  if (node.type === NodeTypes.INTERPOLATION) {
    const checked = check(expressionText(node.content), node.content.loc, file, false);
    return `{${checked}}`;
  }
  if (node.type === NodeTypes.TEXT) {
    return node.content.trim();
  }
  if (node.type === NodeTypes.ELEMENT) {
    return lowerElement(node, file);
  }
  return "";
}

function renderAttributes(element: ElementNode, file: string, pairs: Paired[]): string[] {
  const attributes: string[] = [];
  const byProp = new Map(pairs.map((pair) => [pair.prop, pair.directive] as const));
  for (const prop of element.props) {
    const directive = byProp.get(prop);
    if (!directive) {
      attributes.push(staticAttribute(prop as AttributeNode));
    } else if (directive.kind === "bind") {
      const checked = check(directive.expression, expressionLoc(prop), file, false);
      attributes.push(`${directive.name}={${checked}}`);
    } else if (directive.kind === "on") {
      validateHostEvent(element.tag, directive.name, directive.loc, file);
      const checked = check(
        directive.expression,
        expressionLoc(prop),
        file,
        isNativeTag(element.tag),
      );
      attributes.push(`on_${directive.name}={${checked}}`);
    }
  }
  return attributes;
}

function partitionSlotChildren(
  element: ElementNode,
  file: string,
): { slotProps: string[]; kept: TemplateChildNode[] } {
  const slotProps: string[] = [];
  const kept: TemplateChildNode[] = [];
  for (const child of element.children) {
    const templateChild = child.type === NodeTypes.ELEMENT ? child : undefined;
    const slotName = templateChild ? slotTemplateName(templateChild, file) : undefined;
    if (!templateChild || slotName === undefined) {
      kept.push(child);
    } else {
      const content = lowerChildren(templateChild.children, file);
      const significant = templateChild.children.filter((item) => !isWhitespaceText(item)).length;
      slotProps.push(`${slotName}={${significant > 1 ? `<>${content}</>` : content}}`);
    }
  }
  return { slotProps, kept };
}

function lowerElement(
  element: ElementNode,
  file: string,
  pairs: Paired[] = pairDirectives(element, file),
): string {
  if (element.tag === "slot") {
    return lowerSlotElement(element, file, pairs);
  }
  if (element.tag === "template") {
    return lowerChildren(element.children, file);
  }
  const attributes = renderAttributes(element, file, pairs);
  const { slotProps, kept } = partitionSlotChildren(element, file);
  attributes.push(...slotProps);
  const children = lowerChildren(kept, file);
  const open =
    attributes.length > 0 ? `<${element.tag} ${attributes.join(" ")}` : `<${element.tag}`;
  if (children.trim() === "") {
    return `${open} />`;
  }
  return `${open}>${children}</${element.tag}>`;
}

function lowerFor(element: ElementNode, file: string, pairs: Paired[], forPair: Paired): string {
  if (forPair.directive.kind !== "for") {
    return lowerElement(element, file, pairs);
  }
  const expression = forPair.directive.expression;
  const checked = check(expression, expressionLoc(forPair.prop), file, false);
  const match = /^\s*(.+?)\s+(?:in|of)\s+([\s\S]+?)\s*$/.exec(checked);
  if (!match) {
    throw new HerdrCompileError(
      file,
      forPair.directive.loc.start.line,
      forPair.directive.loc.start.column,
      "invalid h-for expression",
    );
  }
  const paramsText = match[1]!.trim();
  const params = paramsText.startsWith("(") ? paramsText : `(${paramsText})`;
  const iterable = match[2]!.trim();
  return `{${iterable}.map(${params} => ${lowerElement(element, file, pairs)})}`;
}

function renderBranch(branch: Branch, file: string): string {
  const forPair = findPair(branch.pairs, "for");
  if (forPair) {
    return lowerFor(branch.element, file, branch.pairs, forPair);
  }
  return lowerElement(branch.element, file, branch.pairs);
}

function collectChain(
  nodes: TemplateChildNode[],
  start: number,
  file: string,
  firstPairs: Paired[],
): { branches: Branch[]; next: number } {
  const branches: Branch[] = [
    {
      element: nodes[start] as ElementNode,
      pairs: firstPairs,
      condition: findPair(firstPairs, "if"),
    },
  ];
  let next = start + 1;
  for (;;) {
    let candidateIndex = next;
    while (candidateIndex < nodes.length && isWhitespaceText(nodes[candidateIndex]!)) {
      candidateIndex += 1;
    }
    const candidate = nodes[candidateIndex];
    if (!candidate || candidate.type !== NodeTypes.ELEMENT) {
      break;
    }
    const pairs = pairDirectives(candidate, file);
    const elseIf = findPair(pairs, "else-if");
    const elsePair = findPair(pairs, "else");
    if (elseIf) {
      branches.push({ element: candidate, pairs, condition: elseIf });
      next = candidateIndex + 1;
    } else if (elsePair) {
      branches.push({ element: candidate, pairs, condition: undefined });
      next = candidateIndex + 1;
      break;
    } else {
      break;
    }
  }
  return { branches, next };
}

function branchExpression(jsx: string): string {
  const trimmed = jsx.trim();
  const container = /^\{([^{}]*)\}$/.exec(trimmed);
  if (container) return container[1]!.trim();
  if (/^[A-Za-z0-9 _-]+$/.test(trimmed)) return JSON.stringify(trimmed);
  return jsx;
}

function renderChain(branches: Branch[], file: string): string {
  let rendered = "null";
  for (let index = branches.length - 1; index >= 0; index -= 1) {
    const branch = branches[index]!;
    const jsx = branchExpression(renderBranch(branch, file));
    if (!branch.condition) {
      rendered = jsx;
      continue;
    }
    const condition = branch.condition.directive;
    if (condition.kind !== "if" && condition.kind !== "else-if") {
      rendered = jsx;
      continue;
    }
    const checked = check(condition.expression, expressionLoc(branch.condition.prop), file, false);
    rendered = `${checked} ? ${jsx} : ${rendered}`;
  }
  return `{${rendered}}`;
}

function lowerChildren(nodes: TemplateChildNode[], file: string): string {
  const results: string[] = [];
  let index = 0;
  while (index < nodes.length) {
    const node = nodes[index]!;
    if (node.type !== NodeTypes.ELEMENT) {
      results.push(lowerNode(node, file));
      index += 1;
      continue;
    }
    const pairs = pairDirectives(node, file);
    const dangling = pairs.find(
      (pair) =>
        CONDITIONAL_DIRECTIVE_KINDS.has(pair.directive.kind) && pair.directive.kind !== "if",
    );
    if (dangling) {
      const label = dangling.directive.kind === "else" ? "h-else" : "h-else-if";
      throw new HerdrCompileError(
        file,
        dangling.directive.loc.start.line,
        dangling.directive.loc.start.column,
        `${label} needs a preceding h-if`,
      );
    }
    if (findPair(pairs, "if")) {
      const chain = collectChain(nodes, index, file, pairs);
      results.push(renderChain(chain.branches, file));
      index = chain.next;
      continue;
    }
    const forPair = findPair(pairs, "for");
    results.push(forPair ? lowerFor(node, file, pairs, forPair) : lowerElement(node, file, pairs));
    index += 1;
  }
  return results.join("");
}

export function lowerTemplate(sfc: HerdrSfc): string {
  return lowerChildren(sfc.template.children, sfc.file);
}
