import { describe, expect, test } from "vite-plus/test";
import { applyNativeProps } from "@/app/runtime/elements";
import {
  clearDevtoolsOverrides,
  overrideJsxProps,
  setDevtoolsOverride,
} from "@/vite-plus/inject/entries/debug";
import { compile } from "@/test/support/sfc-compile";

describe("sfc profile instrumentation", () => {
  test.for([
    {
      name: "observes a fluent factory with its original source and style",
      profile: "debug",
      source: 'import { h_flex } from "gpui-base";\nconst el = h_flex().gap(2);',
      statement:
        'const el = __orcaObserveNativeBuilder(h_flex(), "h_flex", "src/app/example.tsx#L2:C12", ".gap(2)").gap(2);',
      observations: 1,
    },
    {
      name: "observes the child attached to a constructor-built node",
      profile: "debug",
      source: 'import { Button } from "gpui-base";\nconst el = Button.new(id).child(x);',
      statement:
        'const el = __orcaObserveNativeBuilderMethod(__orcaObserveNativeBuilder(Button.new(id), "GpuiBaseButton", "src/app/example.tsx#L2:C12"), "child").child(x);',
      observations: 1,
    },
    {
      name: "observes each JSX and source builder once in a mixed expression",
      profile: "debug",
      source: 'import { h_flex } from "gpui-base";\nconst el = <h_flex>{h_flex().gap(2)}</h_flex>;',
      statement:
        'const el = observeComponentRender("src/app/example.tsx#L2:C12", () => observeAppendChild(observeNativeBuilder(applyNativeProps(h_flex(), overrideJsxProps("src/app/example.tsx#L2:C12", [])), "h_flex", "src/app/example.tsx#L2:C12", ""), __orcaObserveNativeBuilder(h_flex(), "h_flex", "src/app/example.tsx#L2:C21", ".gap(2)").gap(2)));',
      observations: 2,
    },
    {
      name: "leaves fluent builders unchanged in production",
      profile: "production",
      source: 'import { h_flex } from "gpui-base";\nconst el = h_flex().gap(2);',
      statement: "const el = h_flex().gap(2);",
      observations: 0,
    },
    {
      name: "leaves fluent builders unchanged in profiling",
      profile: "profiling",
      source: 'import { h_flex } from "gpui-base";\nconst el = h_flex().gap(2);',
      statement: "const el = h_flex().gap(2);",
      observations: 0,
    },
  ] as const)("$name", ({ source, profile, statement, observations }) => {
    const { code } = compile(source, profile);
    expect(code.split("\n").at(-1)).toBe(statement);
    expect([
      ...code.matchAll(/(?:observeNativeBuilder|__orcaObserveNativeBuilder)\(/g),
    ]).toHaveLength(observations);
    if (profile !== "debug") expect(code).toBe(source);
  });

  const ROWS = [
    {
      name: "production emits a bare builder chain",
      profile: "production" as const,
      assertions: (code: string) => {
        expect(code).not.toContain("observe");
        expect(code).not.toContain("applyNativeProps");
      },
    },
    {
      name: "profiling measures each element render",
      profile: "profiling" as const,
      assertions: (code: string) => {
        expect(code).toContain(
          'observeComponentRender("src/app/example.tsx#L1:C12", () => div().px(2))',
        );
        expect(code).toContain(
          'import { observeComponentRender } from "@/vite-plus/inject/observability/recorder"',
        );
        expect(code).not.toContain("observeNativeBuilder");
        expect(code).not.toContain("applyNativeProps");
      },
    },
    {
      name: "debug applies props at runtime and observes the builder",
      profile: "debug" as const,
      assertions: (code: string) => {
        expect(code).toContain(
          'applyNativeProps(div(), overrideJsxProps("src/app/example.tsx#L1:C12", [["px", 2]]))',
        );
        expect(code).toContain(
          'observeNativeBuilder(applyNativeProps(div(), overrideJsxProps("src/app/example.tsx#L1:C12", [["px", 2]])), "div", "src/app/example.tsx#L1:C12", "px=2")',
        );
        expect(code).toContain(
          'import { observeNativeBuilder, overrideJsxProps } from "@/vite-plus/inject/entries/debug"',
        );
        expect(code).toContain('import { applyNativeProps } from "@/app/runtime/elements"');
        expect(code).toContain(
          'import { observeComponentRender } from "@/vite-plus/inject/observability/recorder"',
        );
      },
    },
  ];

  test.each(ROWS)("$name", ({ profile, assertions }) => {
    assertions(compile("const el = <div px={2} />;", profile).code);
  });

  test("debug keeps every registration of a repeated event attribute", () => {
    const code = compile(
      'const el = <div on_mouse_down={["left", press]} on_mouse_down={["middle", close]} on_mouse_down={["right", menu]} />;',
      "debug",
    ).code;
    expect(code).toContain(
      'overrideJsxProps("src/app/example.tsx#L1:C12", [["on_mouse_down", ["left", press]], ["on_mouse_down", ["middle", close]], ["on_mouse_down", ["right", menu]]])',
    );
  });

  test.for([
    { name: "a constant", id: "id={ROW_ID}", tail: '"id=ROW_ID", ROW_ID));' },
    { name: "a member read", id: "id={ids.row}", tail: '"id=ids.row", ids.row));' },
    { name: "a string literal", id: 'id="row"', tail: '"id=\\"row\\"", "row"));' },
    { name: "a call", id: "id={nextId()}", tail: '"id=nextId()"));' },
    { name: "a computed member", id: "id={ids[next()]}", tail: '"id=ids[next()]"));' },
    { name: "a template literal", id: "id={`row-${n}`}", tail: '"id=`row-${n}`"));' },
    { name: "no id", id: "", tail: '""));' },
  ] as const)("debug passes the semantic id of $name to the observer", ({ id, tail }) => {
    const code = compile(`const el = <div ${id} />;`, "debug").code;
    expect(code.endsWith(`"div", "src/app/example.tsx#L1:C12", ${tail}`)).toBe(true);
  });

  test.for([{ profile: "production" as const }, { profile: "profiling" as const }])(
    "$profile leaves a component call without observation",
    ({ profile }) => {
      const code = compile('const el = <Button id="a" size="sm" />;', profile).code;
      expect(code).toContain('Button({ id: "a", size: "sm" })');
      expect(code).not.toContain("observeComponent(");
      expect(code).not.toContain("__p");
    },
  );

  test("debug observes function components by name", () => {
    const code = compile("const el = <IconButton id={x} />;", "debug").code;
    expect(code).toContain(
      '((__p) => observeComponent("IconButton", "src/app/example.tsx#L1:C12", IconButton, __p)(__p))({ id: x })',
    );
  });

  test("applies devtools overrides before styling a debug builder", () => {
    const chain: string[] = [];
    const builder = {
      px(value: number) {
        chain.push(`px=${value}`);
        return this;
      },
      flex_1() {
        chain.push("flex_1");
        return this;
      },
    };
    const applied = applyNativeProps(builder, [
      ["px", 8],
      ["flex_1", true],
      ["gap", undefined],
      ["missing", 1],
    ]);
    expect(applied).toBe(builder);
    expect(chain).toEqual(["px=8", "flex_1"]);
  });

  test("applies a configured JSX override to the compiled builder props", () => {
    const sourceId = "src/app/example.tsx#L1:C12";
    const calls: unknown[][] = [];
    const builder = {
      px(value: number) {
        calls.push(["px", value]);
        return this;
      },
    };
    setDevtoolsOverride({ kind: "jsx", sourceId }, "px", 8);
    try {
      const props = overrideJsxProps(sourceId, [["px", 2]]);
      applyNativeProps(builder, props);
    } finally {
      clearDevtoolsOverrides();
    }
    expect(calls).toEqual([["px", 8]]);
  });

  test("skips a flag method that is already false", () => {
    const chain: string[] = [];
    const builder = {
      px(value: number) {
        chain.push(`px=${value}`);
        return this;
      },
      flex_1() {
        chain.push("flex_1");
        return this;
      },
    };
    applyNativeProps(builder, [["flex_1", false]]);
    expect(chain).toEqual([]);
  });

  test("uses generated method arity when builder functions use rest parameters", () => {
    const calls: unknown[][] = [];
    const builder = {
      px(...args: unknown[]) {
        calls.push(["px", ...args]);
        return this;
      },
      flex_1(...args: unknown[]) {
        calls.push(["flex_1", ...args]);
        return this;
      },
    };
    applyNativeProps(builder, [
      ["px", false],
      ["flex_1", false],
    ]);
    expect(calls).toEqual([["px", false]]);
  });

  test("applies every entry of a repeated event attribute in order", () => {
    const calls: unknown[][] = [];
    const press = () => undefined;
    const close = () => undefined;
    const menu = () => undefined;
    const builder = {
      on_mouse_down(...args: unknown[]) {
        calls.push(args);
        return this;
      },
    };
    applyNativeProps(builder, [
      ["on_mouse_down", ["left", press]],
      ["on_mouse_down", ["middle", close]],
      ["on_mouse_down", ["right", menu]],
    ]);
    expect(calls).toEqual([
      ["left", press],
      ["middle", close],
      ["right", menu],
    ]);
  });

  test.for([
    {
      name: "an element child",
      source: "const el = <div px={2}><v_flex /></div>;",
      contains:
        'observeNativeBuilderMethod(observeNativeBuilder(applyNativeProps(div(), overrideJsxProps("src/app/example.tsx#L1:C12", [["px", 2]])), "div", "src/app/example.tsx#L1:C12", "px=2"), "child").child(observeComponentRender("src/app/example.tsx#L1:C24", () => observeNativeBuilder(applyNativeProps(v_flex(), overrideJsxProps("src/app/example.tsx#L1:C24", [])), "v_flex", "src/app/example.tsx#L1:C24", "")))',
    },
    {
      name: "an array literal child",
      source: "const el = <div>{[a, b]}</div>;",
      contains: '"div", "src/app/example.tsx#L1:C12", ""), "children").children([a, b])',
    },
    {
      name: "an array producing child",
      source: "const el = <div>{rows.map((row) => row)}</div>;",
      contains:
        '"div", "src/app/example.tsx#L1:C12", ""), "children").children(rows.map((row) => row))',
    },
    {
      name: "a dynamic child",
      source: "const el = <div>{label}</div>;",
      contains:
        'observeAppendChild(observeNativeBuilder(applyNativeProps(div(), overrideJsxProps("src/app/example.tsx#L1:C12", [])), "div", "src/app/example.tsx#L1:C12", ""), label)',
    },
    {
      name: "a text child stays a direct child",
      source: "const el = <div>Label</div>;",
      contains: '"div", "src/app/example.tsx#L1:C12", "").child("Label")',
    },
  ])("debug builders attach $name through the DevTools observer", ({ source, contains }) => {
    expect(compile(source, "debug").code).toContain(contains);
  });

  test.for([
    { source: "const el = <div px={2}><v_flex /></div>;", contains: ".child(v_flex())" },
    { source: "const el = <div>{label}</div>;", contains: "appendChild(div(), label)" },
  ])("production builders attach children directly: $source", ({ source, contains }) => {
    const code = compile(source, "production").code;
    expect(code).toContain(contains);
    expect(code).not.toContain("observeNativeBuilderMethod");
    expect(code).not.toContain("observeAppendChild");
  });
});
