import { describe, expect, test } from "vite-plus/test";
import { positionalProps } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/positional-props";
import { shrinkChunk } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/shrink-chunk";

type Row = { name: string; input: string; output: string | null };

describe("positionalProps", () => {
  test.each<Row>([
    {
      name: "object parameter becomes positional parameters",
      input: "function Row(props) { return props.a + props.b; } Row({ a: 1, b: 2 });",
      output: "function Row(__p_a, __p_b) { return __p_a + __p_b; } Row(1, 2);",
    },
    {
      name: "shorthand properties keep their value",
      input: "function Row(props) { return props.a; } const a = 1; Row({ a });",
      output: "function Row(__p_a) { return __p_a; } const a = 1; Row(a);",
    },
    {
      name: "a missing middle key becomes undefined and a missing tail key is omitted",
      input:
        "function Row(props) { return [props.a, props.b, props.c]; } Row({ a: 1, b: 2, c: 3 }); Row({ a: 1, c: 3 }); Row({ a: 1 });",
      output:
        "function Row(__p_a, __p_b, __p_c) { return [__p_a, __p_b, __p_c]; } Row(1, 2, 3); Row(1, void 0, 3); Row(1);",
    },
    {
      name: "parameter order follows every call site so values keep their evaluation order",
      input:
        "function Row(props) { return props.a + props.b; } Row({ b: f(), a: g() }); Row({ a: h() });",
      output:
        "function Row(__p_b, __p_a) { return __p_a + __p_b; } Row(f(), g()); Row(void 0, h());",
    },
    {
      name: "an unread key is still passed so its value is still evaluated",
      input: "function Row(props) { return props.a; } Row({ a: 1, z: log() });",
      output: "function Row(__p_a, __p_z) { return __p_a; } Row(1, log());",
    },
    {
      name: "an existing destructure becomes the parameter list",
      input:
        "function Row(props) {const { a: __props_a } = props; return __props_a + props.b; } Row({ a: 1, b: 2 });",
      output: "function Row(__props_a, __p_b) { return __props_a + __p_b; } Row(1, 2);",
    },
    {
      name: "nested calls are rewritten inside values",
      input:
        "function Row(props) { return props.a; } function List(props) { return props.child; } List({ child: Row({ a: 1 }) });",
      output:
        "function Row(__p_a) { return __p_a; } function List(__p_child) { return __p_child; } List(Row(1));",
    },
    {
      name: "an empty object becomes no arguments",
      input: "function Row(props) { return props.a; } Row({ a: 1 }); Row({});",
      output: "function Row(__p_a) { return __p_a; } Row(1); Row();",
    },
    {
      name: "a called key whose values are all arrows is rewritten",
      input: "function Row(props) { return props.on(); } Row({ on: () => 1 });",
      output: "function Row(__p_on) { return __p_on(); } Row(() => 1);",
    },
    {
      name: "a called key with a non-arrow value keeps the object",
      input: "function Row(props) { return props.on(); } Row({ on: view.open });",
      output: null,
    },
    {
      name: "a function used as a value keeps the object",
      input: "function Row(props) { return props.a; } Row({ a: 1 }); list.map(Row);",
      output: null,
    },
    {
      name: "a call with a non-literal argument keeps the object",
      input: "function Row(props) { return props.a; } Row(options);",
      output: null,
    },
    {
      name: "a spread in a call keeps the object",
      input: "function Row(props) { return props.a; } Row({ ...rest, a: 1 });",
      output: null,
    },
    {
      name: "a computed key in a call keeps the object",
      input: "function Row(props) { return props.a; } Row({ [key]: 1 });",
      output: null,
    },
    {
      name: "a bare parameter use keeps the object",
      input: "function Row(props) { return helper(props); } Row({ a: 1 });",
      output: null,
    },
    {
      name: "a write to a key keeps the object",
      input: "function Row(props) { props.a = 2; return props.a; } Row({ a: 1 });",
      output: null,
    },
    {
      name: "an optional read keeps the object",
      input: "function Row(props) { return props?.a; } Row({ a: 1 });",
      output: null,
    },
    {
      name: "a computed read keeps the object",
      input: "function Row(props) { return props[k]; } Row({ a: 1 });",
      output: null,
    },
    {
      name: "arguments use keeps the object",
      input: "function Row(props) { return arguments.length + props.a; } Row({ a: 1 });",
      output: null,
    },
    {
      name: "conflicting key orders keep the object",
      input:
        "function Row(props) { return props.a + props.b; } Row({ a: 1, b: 2 }); Row({ b: 2, a: 1 });",
      output: null,
    },
    {
      name: "a nested function with the same name keeps the object",
      input:
        "function Row(props) { return props.a; } function g() { function Row(x) { return x; } return Row({ a: 1 }); } Row({ a: 1 });",
      output: null,
    },
    {
      name: "a destructure with a default keeps the object",
      input: "function Row(props) { const { a = 1 } = props; return a; } Row({ a: 1 });",
      output: null,
    },
  ])("$name", ({ input, output }) => {
    const result = positionalProps(input);
    expect(result === null ? null : result.code).toBe(output);
  });

  test("stage maps name their source", () => {
    const input = "function Row(props) { return props.a + props.b; } Row({ a: 1, b: 2 });";
    const result = positionalProps(input);
    expect(result === null ? null : JSON.parse(result.map).sources).toEqual(["chunk.js"]);
    const shrunk = shrinkChunk(input);
    expect(shrunk?.map.sources).toEqual(["chunk.js"]);
    expect(shrunk === null ? 0 : shrunk.map.mappings.length).toBeGreaterThan(0);
  });
});
