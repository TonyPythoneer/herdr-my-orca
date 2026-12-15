export const HERDR_ATTRIBUTE_DIRECTIVES = {
  "h-if": "if",
  "h-else-if": "else-if",
  "h-else": "else",
  "h-for": "for",
} as const;

export type HerdrAttributeName = keyof typeof HERDR_ATTRIBUTE_DIRECTIVES;

export function herdrAttributeKind(name: string): string | undefined {
  return HERDR_ATTRIBUTE_DIRECTIVES[name as HerdrAttributeName];
}

export const CONDITIONAL_DIRECTIVE_KINDS: ReadonlySet<string> = new Set(["if", "else-if", "else"]);
