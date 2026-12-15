import {
  NodeTypes,
  type AttributeNode,
  type DirectiveNode,
  type ElementNode,
  type ExpressionNode,
  type SourceLocation,
  type TemplateChildNode,
} from "@vue/compiler-core";
import {
  APP_LAYOUT_TAG,
  CONTENT_ATTRIBUTE,
  FLOATING_ATTRIBUTE,
  HEADER_ATTRIBUTE,
  LAZY_ATTRIBUTE,
  LAYOUT_TAGS,
  PAGE_TAG,
  PANE_ATTRIBUTE,
  PANE_HEADER_SLOT,
  ROLE_ATTRIBUTE,
  SLOT_TAG,
  SLOT_TEMPLATE_TAG,
  TERMINAL_PANEL_TAG,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/layout";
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
import { transformExpression } from "@/vite-plus/plugins/herdr-app-framework-compiler/transform/events";

import {
  oxcError,
  parseOxc,
  positionAt,
  type OxcNode,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";

type Paired = { directive: HerdrDirective; prop: AttributeNode | DirectiveNode };
type Branch = { element: ElementNode; pairs: Paired[]; condition: Paired | undefined };
type BlockContent = { contentExpr?: string; kept: TemplateChildNode[] };

function failAt(file: string, loc: SourceLocation, text: string): never {
  throw new HerdrCompileError(file, loc.start.line, loc.start.column, text);
}

function allowedImport(specifier: string, file: string): boolean {
  if (specifier === "@/settings" || specifier.startsWith("@/settings/")) {
    return true;
  }
  if (!specifier.startsWith(".")) {
    return false;
  }
  const directory = file.split("/").slice(0, -1);
  const segments = directory.length > 0 ? [...directory] : ["src", "app", "layouts"];
  for (const part of specifier.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") segments.pop();
    else segments.push(part);
  }
  const path = segments.join("/");
  return path.startsWith("src/settings/");
}

function scriptBody(sfc: HerdrSfc): OxcNode[] {
  if (!sfc.script) return [];
  const parsed = parseOxc(sfc.script.content);
  const error = oxcError(sfc.script.content, parsed.errors);
  if (error) {
    throw new HerdrCompileError(
      sfc.file,
      sfc.script.line + error.line - 1,
      error.column + 1,
      error.message,
    );
  }
  return (parsed.program.body as OxcNode[] | undefined) ?? [];
}

export function checkLayoutImports(sfc: HerdrSfc): void {
  if (!sfc.script) return;
  for (const statement of scriptBody(sfc)) {
    if (statement.type !== "ImportDeclaration") continue;
    const source = (statement.source as { value?: unknown } | undefined)?.value;
    if (typeof source !== "string" || allowedImport(source, sfc.file)) continue;
    const position = positionAt(sfc.script.content, statement.start);
    const line = sfc.script.line + position.line - 1;
    const column = position.column + 1;
    throw new HerdrCompileError(
      sfc.file,
      line,
      column,
      "layout expressions may only use constants from src/settings or src/config",
    );
  }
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

function findBind(pairs: Paired[], name: string): Paired | undefined {
  return pairs.find((pair) => pair.directive.kind === "bind" && pair.directive.name === name);
}

function findStatic(element: ElementNode, name: string): AttributeNode | undefined {
  return element.props.find(
    (prop): prop is AttributeNode => prop.type === NodeTypes.ATTRIBUTE && prop.name === name,
  );
}

function expressionLoc(prop: AttributeNode | DirectiveNode): SourceLocation {
  if (prop.type === NodeTypes.DIRECTIVE) {
    return prop.exp?.loc ?? prop.loc;
  }
  return prop.value?.loc ?? prop.loc;
}

function checkExpr(expression: string, loc: SourceLocation, file: string): string {
  return transformExpression(expression, loc, file, false);
}

function isWhitespaceText(node: TemplateChildNode): boolean {
  return node.type === NodeTypes.TEXT && node.content.trim() === "";
}

function isComponentTag(tag: string): boolean {
  return /^[A-Z]/.test(tag) && tag !== PAGE_TAG && tag !== TERMINAL_PANEL_TAG;
}

function hasFloating(element: ElementNode, pairs: Paired[]): boolean {
  const staticFloating = findStatic(element, FLOATING_ATTRIBUTE);
  if (staticFloating) {
    return staticFloating.value?.content !== "false";
  }
  const bind = findBind(pairs, FLOATING_ATTRIBUTE);
  return !!bind && bind.directive.kind === "bind" && bind.directive.expression.trim() !== "false";
}

function objectKey(name: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
}

function renderStaticAttr(attribute: AttributeNode): string {
  if (!attribute.value) {
    return attribute.name;
  }
  return `${attribute.name}="${attribute.value.content.replace(/"/g, "&quot;")}"`;
}

function componentPropsObject(element: ElementNode, file: string, pairs: Paired[]): string {
  const entries: string[] = [];
  const byProp = new Map(pairs.map((pair) => [pair.prop, pair.directive] as const));
  for (const prop of element.props) {
    const directive = byProp.get(prop);
    if (!directive) {
      const attribute = prop as AttributeNode;
      if (attribute.name === LAZY_ATTRIBUTE) {
        continue;
      }
      const value = attribute.value ? JSON.stringify(attribute.value.content) : "true";
      entries.push(`${objectKey(attribute.name)}: ${value}`);
    } else if (directive.kind === "bind" && directive.name !== ROLE_ATTRIBUTE) {
      const checked = checkExpr(directive.expression, expressionLoc(prop), file);
      entries.push(`${objectKey(directive.name)}: ${checked}`);
    } else if (directive.kind === "on") {
      failAt(file, directive.loc, "events are not supported in layouts");
    }
  }
  return entries.join(", ");
}

function roleContentExpr(roleExpr: string, propsText: string): string {
  const propsArg = propsText ? `, { ${propsText} }` : "";
  return `isCoreRole(${roleExpr}) ? coreModRef(${roleExpr}${propsArg}) : { mod: ${roleExpr} }`;
}

function renderAttributes(
  element: ElementNode,
  file: string,
  pairs: Paired[],
  skip: ReadonlySet<string>,
): string[] {
  const attributes: string[] = [];
  const byProp = new Map(pairs.map((pair) => [pair.prop, pair.directive] as const));
  for (const prop of element.props) {
    const directive = byProp.get(prop);
    if (!directive) {
      const attribute = prop as AttributeNode;
      if (!skip.has(attribute.name)) {
        attributes.push(renderStaticAttr(attribute));
      }
    } else if (directive.kind === "bind") {
      if (!skip.has(directive.name)) {
        const checked = checkExpr(directive.expression, expressionLoc(prop), file);
        attributes.push(`${directive.name}={${checked}}`);
      }
    } else if (directive.kind === "on") {
      failAt(file, directive.loc, "events are not supported in layouts");
    }
  }
  return attributes;
}

function slotNameOf(element: ElementNode, file: string): string | undefined {
  const slot = findPair(pairDirectives(element, file), "slot");
  return slot && slot.directive.kind === "slot" ? slot.directive.name : undefined;
}

function openTag(tag: string, attributes: string[]): string {
  return attributes.length > 0 ? `<${tag} ${attributes.join(" ")}` : `<${tag}`;
}

function renderTerminalPanel(element: ElementNode, file: string, pairs: Paired[]): string {
  const panePair = findBind(pairs, PANE_ATTRIBUTE);
  const headerPair = findBind(pairs, HEADER_ATTRIBUTE);
  const paneExpr =
    panePair && panePair.directive.kind === "bind"
      ? checkExpr(panePair.directive.expression, expressionLoc(panePair.prop), file)
      : "{}";
  const headerExpr =
    headerPair && headerPair.directive.kind === "bind"
      ? checkExpr(headerPair.directive.expression, expressionLoc(headerPair.prop), file)
      : "{}";
  let headerObject = `{ ...(${headerExpr}) }`;
  const slotChild = element.children.find(
    (child): child is ElementNode =>
      child.type === NodeTypes.ELEMENT &&
      child.tag === SLOT_TEMPLATE_TAG &&
      slotNameOf(child, file) === PANE_HEADER_SLOT,
  );
  if (slotChild) {
    const components = slotChild.children.filter(
      (child): child is ElementNode =>
        child.type === NodeTypes.ELEMENT && isComponentTag(child.tag),
    );
    if (components.length > 1) {
      failAt(file, components[1]!.loc, "a block holds exactly one Component");
    }
    const component = components[0];
    if (component) {
      const componentPairs = pairDirectives(component, file);
      const rolePair = findBind(componentPairs, ROLE_ATTRIBUTE);
      if (!rolePair || rolePair.directive.kind !== "bind") {
        failAt(file, component.loc, ":role is required for Components in the layout");
      }
      const roleExpr = checkExpr(rolePair.directive.expression, expressionLoc(rolePair.prop), file);
      const propsText = componentPropsObject(component, file, componentPairs);
      headerObject = `{ content: ${roleContentExpr(roleExpr, propsText)}, ...(${headerExpr}) }`;
    }
  }
  const attributes = renderAttributes(
    element,
    file,
    pairs,
    new Set([PANE_ATTRIBUTE, HEADER_ATTRIBUTE, ROLE_ATTRIBUTE, FLOATING_ATTRIBUTE]),
  );
  attributes.push(
    `content={{ tab: "active", pane: { ...(${paneExpr}), header: ${headerObject} } }}`,
  );
  return `${openTag("block", attributes)} />`;
}

function blockContent(element: ElementNode, file: string, pairs: Paired[]): BlockContent {
  const components = element.children.filter(
    (child): child is ElementNode => child.type === NodeTypes.ELEMENT && isComponentTag(child.tag),
  );
  if (components.length > 1) {
    failAt(file, components[1]!.loc, "a block holds exactly one Component");
  }
  if (findBind(pairs, CONTENT_ATTRIBUTE) || findStatic(element, CONTENT_ATTRIBUTE)) {
    return { kept: element.children };
  }
  const ownRole = findBind(pairs, ROLE_ATTRIBUTE);
  if (ownRole && ownRole.directive.kind === "bind") {
    const roleExpr = checkExpr(ownRole.directive.expression, expressionLoc(ownRole.prop), file);
    return {
      contentExpr: roleContentExpr(roleExpr, ""),
      kept: element.children.filter((child) => !components.includes(child as ElementNode)),
    };
  }
  const component = components[0];
  if (!component) {
    return { kept: element.children };
  }
  const componentPairs = pairDirectives(component, file);
  const rolePair = findBind(componentPairs, ROLE_ATTRIBUTE);
  if (!rolePair || rolePair.directive.kind !== "bind") {
    failAt(file, component.loc, ":role is required for Components in the layout");
  }
  const roleExpr = checkExpr(rolePair.directive.expression, expressionLoc(rolePair.prop), file);
  return {
    contentExpr: roleContentExpr(roleExpr, componentPropsObject(component, file, componentPairs)),
    kept: element.children.filter((child) => child !== component),
  };
}

function renderContainer(
  tag: string,
  attributes: string[],
  childrenNodes: TemplateChildNode[],
  file: string,
): string {
  const { items, floating } = renderChildren(childrenNodes, file);
  const allAttributes = [...attributes];
  if (floating.length > 0) {
    allAttributes.push(`floating={[${floating.join(", ")}]}`);
  }
  const open = openTag(tag, allAttributes);
  const inner = items.join("");
  return inner ? `${open}>${inner}</${tag}>` : `${open} />`;
}

function renderBlock(element: ElementNode, file: string, pairs: Paired[]): string {
  const { contentExpr, kept } = blockContent(element, file, pairs);
  const attributes = renderAttributes(
    element,
    file,
    pairs,
    new Set([ROLE_ATTRIBUTE, FLOATING_ATTRIBUTE]),
  );
  if (contentExpr) {
    attributes.push(`content={${contentExpr}}`);
  }
  return renderContainer("block", attributes, kept, file);
}

function renderElement(
  element: ElementNode,
  file: string,
  pairs: Paired[] = pairDirectives(element, file),
): string {
  if (element.tag === PAGE_TAG) {
    const attributes = renderAttributes(element, file, pairs, new Set([FLOATING_ATTRIBUTE]));
    return renderContainer("stack", attributes, element.children, file);
  }
  if (element.tag === TERMINAL_PANEL_TAG) {
    return renderTerminalPanel(element, file, pairs);
  }
  if (element.tag === "block") {
    return renderBlock(element, file, pairs);
  }
  if (LAYOUT_TAGS.has(element.tag)) {
    const attributes = renderAttributes(element, file, pairs, new Set([FLOATING_ATTRIBUTE]));
    return renderContainer(element.tag, attributes, element.children, file);
  }
  if (isComponentTag(element.tag)) {
    if (!findBind(pairs, ROLE_ATTRIBUTE)) {
      failAt(file, element.loc, ":role is required for Components in the layout");
    }
    failAt(file, element.loc, "Components in the layout must be inside a block");
  }
  if (element.tag === SLOT_TEMPLATE_TAG) {
    const { items, floating } = renderChildren(element.children, file);
    return [...items, ...floating].join("");
  }
  if (element.tag === SLOT_TAG) {
    if (element.children.length > 0) {
      failAt(file, element.loc, "slot fallback content is not supported");
    }
    failAt(file, element.loc, "uncomposed <slot> needs an App Entry composition");
  }
  if (element.tag === APP_LAYOUT_TAG) {
    const { items, floating } = renderChildren(element.children, file);
    return [...items, ...floating].join("");
  }
  failAt(file, element.loc, `unknown layout element ${element.tag}`);
}

function renderFor(element: ElementNode, file: string, pairs: Paired[], forPair: Paired): string {
  if (forPair.directive.kind !== "for") {
    return renderElement(element, file, pairs);
  }
  const expression = forPair.directive.expression;
  const checked = checkExpr(expression, expressionLoc(forPair.prop), file);
  const match = /^\s*(.+?)\s+(?:in|of)\s+([\s\S]+?)\s*$/.exec(checked);
  if (!match) {
    failAt(file, forPair.directive.loc, "invalid h-for expression");
  }
  const paramsText = match[1]!.trim();
  const params = paramsText.startsWith("(") ? paramsText : `(${paramsText})`;
  const iterable = match[2]!.trim();
  return `{${iterable}.map(${params} => ${renderElement(element, file, pairs)})}`;
}

function renderBranch(branch: Branch, file: string): string {
  const forPair = findPair(branch.pairs, "for");
  if (forPair) {
    return renderFor(branch.element, file, branch.pairs, forPair);
  }
  return renderElement(branch.element, file, branch.pairs);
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

function renderChain(branches: Branch[], file: string): string {
  let rendered = "null";
  for (let index = branches.length - 1; index >= 0; index -= 1) {
    const branch = branches[index]!;
    const jsx = renderBranch(branch, file);
    if (!branch.condition) {
      rendered = jsx;
      continue;
    }
    const condition = branch.condition.directive;
    if (condition.kind !== "if" && condition.kind !== "else-if") {
      rendered = jsx;
      continue;
    }
    const checked = checkExpr(condition.expression, expressionLoc(branch.condition.prop), file);
    rendered = `${checked} ? ${jsx} : ${rendered}`;
  }
  return `{${rendered}}`;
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

function lowerTextNode(node: TemplateChildNode, file: string): string {
  if (node.type === NodeTypes.INTERPOLATION) {
    return `{${checkExpr(expressionText(node.content), node.content.loc, file)}}`;
  }
  if (node.type === NodeTypes.TEXT) {
    if (node.content.trim() === "") {
      return "";
    }
    failAt(file, node.loc, "text is not allowed in layouts");
  }
  return "";
}

function renderChildren(
  nodes: TemplateChildNode[],
  file: string,
): { items: string[]; floating: string[] } {
  const items: string[] = [];
  const floating: string[] = [];
  let index = 0;
  while (index < nodes.length) {
    const node = nodes[index]!;
    if (node.type !== NodeTypes.ELEMENT) {
      const text = lowerTextNode(node, file);
      if (text) {
        items.push(text);
      }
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
      failAt(file, dangling.directive.loc, `${label} needs a preceding h-if`);
    }
    if (findPair(pairs, "if")) {
      const chain = collectChain(nodes, index, file, pairs);
      items.push(renderChain(chain.branches, file));
      index = chain.next;
      continue;
    }
    const forPair = findPair(pairs, "for");
    const rendered = forPair
      ? renderFor(node, file, pairs, forPair)
      : renderElement(node, file, pairs);
    if (node.tag === "block" && hasFloating(node, pairs)) {
      floating.push(rendered);
    } else {
      items.push(rendered);
    }
    index += 1;
  }
  return { items, floating };
}

export function lowerLayout(sfc: HerdrSfc): string {
  checkLayoutImports(sfc);
  const { items, floating } = renderChildren(sfc.template.children, sfc.file);
  if (items.length === 1 && floating.length === 0) {
    return items[0]!;
  }
  return [...items, ...floating].join("");
}
