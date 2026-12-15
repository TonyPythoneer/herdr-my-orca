import {
  NodeTypes,
  type AttributeNode,
  type DirectiveNode,
  type ElementNode,
  type SourceLocation,
} from "@vue/compiler-core";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";

export type HerdrDirective =
  | { kind: "if" | "else-if" | "for"; expression: string; loc: SourceLocation }
  | { kind: "else"; loc: SourceLocation }
  | { kind: "bind" | "on"; name: string; expression: string; loc: SourceLocation }
  | { kind: "slot"; name: string; loc: SourceLocation };

function contentOf(node: unknown): string {
  if (!node || typeof node !== "object" || !("content" in node)) {
    return "";
  }
  const content = (node as { content: unknown }).content;
  return typeof content === "string" ? content : "";
}

function fail(file: string, loc: SourceLocation, text: string): never {
  throw new HerdrCompileError(file, loc.start.line, loc.start.column, text);
}

function readDirective(directive: DirectiveNode, file: string): HerdrDirective | null {
  if (directive.name === "bind" || directive.name === "on" || directive.name === "slot") {
    if (directive.modifiers.length > 0) {
      fail(file, directive.loc, "event modifiers are not supported");
    }
  }
  if (directive.name === "bind") {
    return {
      kind: "bind",
      name: contentOf(directive.arg),
      expression: contentOf(directive.exp),
      loc: directive.loc,
    };
  }
  if (directive.name === "on") {
    return {
      kind: "on",
      name: contentOf(directive.arg),
      expression: contentOf(directive.exp),
      loc: directive.loc,
    };
  }
  if (directive.name === "slot") {
    return { kind: "slot", name: contentOf(directive.arg), loc: directive.loc };
  }
  if (directive.name === "if") {
    fail(file, directive.loc, "v-if is not a Herdr directive; use h-if");
  }
  if (directive.name === "else-if") {
    fail(file, directive.loc, "v-else-if is not a Herdr directive; use h-else-if");
  }
  if (directive.name === "else") {
    fail(file, directive.loc, "v-else is not a Herdr directive; use h-else");
  }
  if (directive.name === "for") {
    fail(file, directive.loc, "v-for is not a Herdr directive; use h-for");
  }
  fail(file, directive.loc, `v-${directive.name} is not a Herdr directive`);
}

function readAttribute(attribute: AttributeNode, file: string): HerdrDirective | null {
  if (attribute.name === "h-if") {
    return { kind: "if", expression: attribute.value?.content ?? "", loc: attribute.loc };
  }
  if (attribute.name === "h-else-if") {
    return { kind: "else-if", expression: attribute.value?.content ?? "", loc: attribute.loc };
  }
  if (attribute.name === "h-else") {
    return { kind: "else", loc: attribute.loc };
  }
  if (attribute.name === "h-for") {
    return { kind: "for", expression: attribute.value?.content ?? "", loc: attribute.loc };
  }
  if (attribute.name.startsWith("h-")) {
    fail(file, attribute.loc, `unknown directive ${attribute.name}`);
  }
  return null;
}

export function readDirectives(element: ElementNode, file: string): HerdrDirective[] {
  const directives: HerdrDirective[] = [];
  for (const prop of element.props) {
    let directive: HerdrDirective | null = null;
    if (prop.type === NodeTypes.ATTRIBUTE) {
      directive = readAttribute(prop, file);
    } else if (prop.type === NodeTypes.DIRECTIVE) {
      directive = readDirective(prop, file);
    }
    if (directive) {
      directives.push(directive);
    }
  }
  return directives;
}
