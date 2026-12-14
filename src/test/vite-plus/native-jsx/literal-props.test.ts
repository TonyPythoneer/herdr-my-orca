import { describe, expect, test } from "vite-plus/test";
import { inlineLiteralProps } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/literal-props";

const RUNTIME = "function withProp(el, method, value) { return el; }\n";

type Row = { name: string; input: string; output: string | null };

describe("inlineLiteralProps", () => {
  test.each<Row>([
    {
      name: "number literal becomes a direct call",
      input: 'withProp(div(), "pl", 8);',
      output: "div().pl(8);",
    },
    {
      name: "string literal becomes a direct call",
      input: 'withProp(div(), "max_w", "45%");',
      output: 'div().max_w("45%");',
    },
    {
      name: "template literal without expressions becomes a direct call",
      input: "withProp(div(), `id`, `row`);",
      output: "div().id(`row`);",
    },
    {
      name: "boolean literal becomes a direct call",
      input: 'withProp(div(), "checked", false);',
      output: "div().checked(false);",
    },
    {
      name: "nested literal calls all become direct calls",
      input: 'withProp(withProp(h_flex(), "h", 36), "pl", 8).gap(8);',
      output: "h_flex().h(36).pl(8).gap(8);",
    },
    {
      name: "literal outside a dynamic inner call keeps the inner call",
      input: 'withProp(withProp(div(), "h", size), "pl", 8);',
      output: 'withProp(div(), "h", size).pl(8);',
    },
    {
      name: "low-precedence element expression is parenthesized",
      input: 'withProp(a ? div() : span(), "pl", 8);',
      output: "(a ? div() : span()).pl(8);",
    },
    {
      name: "identifier value may be undefined and stays",
      input: 'withProp(div(), "h", size);',
      output: null,
    },
    {
      name: "member value may be undefined and stays",
      input: 'withProp(div(), "text_color", t.muted);',
      output: null,
    },
    {
      name: "null literal stays",
      input: 'withProp(div(), "h", null);',
      output: null,
    },
    {
      name: "array value is spread at runtime and stays",
      input: 'withProp(div(), "on_mouse_down", ["left", f]);',
      output: null,
    },
    {
      name: "template literal with an expression stays",
      input: 'withProp(div(), "id", `row-${id}`);',
      output: null,
    },
    {
      name: "computed method name stays",
      input: "withProp(div(), name, 8);",
      output: null,
    },
    {
      name: "const bound to a literal becomes a direct call",
      input: 'const h = 36; withProp(div(), "h", h);',
      output: "const h = 36; div().h(h);",
    },
    {
      name: "same name bound to literals in two scopes becomes a direct call",
      input: 'const h = 36; function g() { const h = 40; return withProp(div(), "h", h); }',
      output: "const h = 36; function g() { const h = 40; return div().h(h); }",
    },
    {
      name: "const with another use stays",
      input: 'const h = 36; withProp(div(), "h", h); f(h);',
      output: null,
    },
    {
      name: "name rebound as a parameter stays",
      input: 'const h = 36; function g(h) { return withProp(div(), "h", h); }',
      output: null,
    },
    {
      name: "let binding stays",
      input: 'let h = 36; withProp(div(), "h", h);',
      output: null,
    },
    {
      name: "const bound to undefined stays",
      input: 'const h = undefined; withProp(div(), "h", h);',
      output: null,
    },
    {
      name: "undeclared identifier stays",
      input: 'withProp(div(), "h", h);',
      output: null,
    },
    {
      name: "other functions are untouched",
      input: 'other(div(), "pl", 8);',
      output: null,
    },
  ])("$name", ({ input, output }) => {
    const result = inlineLiteralProps(RUNTIME + input);
    expect(result === null ? null : result.code.slice(RUNTIME.length)).toBe(output);
  });

  test.each<Row>([
    { name: "without the runtime helper", input: 'withProp(div(), "pl", 8);', output: null },
    {
      name: "when a second declaration shadows the helper name",
      input: `${RUNTIME}function f(withProp) { return withProp(div(), "pl", 8); }`,
      output: null,
    },
  ])("leaves code alone $name", ({ input, output }) => {
    expect(inlineLiteralProps(input)).toBe(output);
  });

  test("stage maps name their source", () => {
    const result = inlineLiteralProps(RUNTIME + 'withProp(div(), "pl", 8);');
    expect(result === null ? null : JSON.parse(result.map).sources).toEqual(["chunk.js"]);
  });
});
