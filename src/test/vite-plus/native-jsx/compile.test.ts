import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import { methodArity } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/generate-types";
import { compileNativeJsx } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import nativeJsxPlugin from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/plugin";
import {
  appendChild,
  applyNativeProps,
  withProp,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime";
import {
  clearDevtoolsOverrides,
  overrideJsxProps,
  setDevtoolsOverride,
} from "@/vite-plus/inject/entries/debug";
import { callsOf, div } from "@/test/stubs/gpui-kit";

const HOST = readFileSync("src/types/herdr/host.d.ts", "utf8");
const ARITY = methodArity(HOST);
const ID = "src/app/example.tsx";

type CompileRow = {
  name: string;
  source: string;
  output: string;
  rules: string[];
};

const normalize = (code: string): string => code.replace(/\s+/g, " ").trim();

const compile = (source: string, profile: "production" | "profiling" | "debug" = "production") =>
  compileNativeJsx(source, ID, { profile, layout: false, arity: ARITY });

const ROWS: CompileRow[] = [
  {
    name: "renders a bare intrinsic element",
    source: "const el = <div />;",
    output: 'import { div } from "gpui-kit"; const el = div();',
    rules: [],
  },
  {
    name: "chains props as builder methods",
    source: "const el = <v_flex gap={8} px={2} />;",
    output: 'import { v_flex } from "gpui-base"; const el = v_flex().gap(8).px(2);',
    rules: [],
  },
  {
    name: "calls a flag method for a valueless prop",
    source: "const el = <div flex_1 />;",
    output: 'import { div } from "gpui-kit"; const el = div().flex_1();',
    rules: [],
  },
  {
    name: "guards a dynamic flag once through when",
    source: "const el = <div flex_1={f()} />;",
    output: 'import { div } from "gpui-kit"; const el = div().when(f(), (el) => el.flex_1());',
    rules: [],
  },
  {
    name: "evaluates a computed prop once and keeps its precedence",
    source: "const el = <div opacity={a ? undefined : x} />;",
    output:
      'import { withProp } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = withProp(div(), "opacity", a ? undefined : x);',
    rules: [],
  },
  {
    name: "evaluates a called prop value once",
    source: "const el = <div px={f()} />;",
    output:
      'import { withProp } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = withProp(div(), "px", f());',
    rules: [],
  },
  {
    name: "guards a dynamic prop against undefined",
    source: "const el = <div px={v} />;",
    output:
      'import { withProp } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = withProp(div(), "px", v);',
    rules: [],
  },
  {
    name: "keeps a literal prop on the builder",
    source: "const el = <div px={4} />;",
    output: 'import { div } from "gpui-kit"; const el = div().px(4);',
    rules: [],
  },
  {
    name: "passes a cast value straight to the builder",
    source: "const el = <div px={v as number} />;",
    output: 'import { div } from "gpui-kit"; const el = div().px(v as number);',
    rules: [],
  },
  {
    name: "keeps false for a boolean-parameter method",
    source: "const el = <Popover id={ID} open={false} />;",
    output: 'import { Popover } from "gpui-base"; const el = Popover.new(ID).open(false);',
    rules: [],
  },
  {
    name: "calls a boolean-parameter method with false",
    source: "const el = <Popover open={false} />;",
    output: 'import { Popover } from "gpui-base"; const el = Popover.new().open(false);',
    rules: [],
  },
  {
    name: "skips a statically false flag",
    source: "const el = <div flex_1={false} />;",
    output: 'import { div } from "gpui-kit"; const el = div();',
    rules: [],
  },
  {
    name: "calls a statically true flag",
    source: "const el = <div flex_1={true} />;",
    output: 'import { div } from "gpui-kit"; const el = div().flex_1();',
    rules: [],
  },
  {
    name: "skips a statically undefined prop",
    source: "const el = <div px={undefined} />;",
    output: 'import { div } from "gpui-kit"; const el = div();',
    rules: [],
  },
  {
    name: "spreads an array literal across parameters",
    source: "const el = <div size={[w, h]} />;",
    output: 'import { div } from "gpui-kit"; const el = div().size(w, h);',
    rules: [],
  },
  {
    name: "spreads a tuple across a two-parameter method",
    source: "const el = <div size_range={[10, 20]} />;",
    output: 'import { div } from "gpui-kit"; const el = div().size_range(10, 20);',
    rules: [],
  },
  {
    name: "consumes factory arguments positionally",
    source: 'const el = <Button id={ID} label="Save" />;',
    output: 'import { Button } from "gpui-base"; const el = Button.new(ID).label("Save");',
    rules: [],
  },
  {
    name: "consumes a single factory argument",
    source: "const el = <svg path={p} />;",
    output: 'import { svg } from "gpui-kit"; const el = svg(p);',
    rules: [],
  },
  {
    name: "does not emit consumed factory arguments again",
    source: "const el = <Popup id={pid} trigger={<div />} />;",
    output:
      'import { Popup } from "gpui-base"; import { div } from "gpui-kit"; const el = Popup.new(pid, div());',
    rules: [],
  },
  {
    name: "renders a zero child",
    source: "const el = <div>{0}</div>;",
    output: 'import { div } from "gpui-kit"; const el = div().child(0);',
    rules: [],
  },
  {
    name: "renders a number child",
    source: "const el = <div>{12}</div>;",
    output: 'import { div } from "gpui-kit"; const el = div().child(12);',
    rules: [],
  },
  {
    name: "renders a text child",
    source: "const el = <div>text</div>;",
    output: 'import { div } from "gpui-kit"; const el = div().child("text");',
    rules: [],
  },
  {
    name: "collapses multiline text",
    source: "const el = <div>\n  hello\n  world\n</div>;",
    output: 'import { div } from "gpui-kit"; const el = div().child("hello world");',
    rules: [],
  },
  {
    name: "skips blank text children",
    source: "const el = <div>\n  </div>;",
    output: 'import { div } from "gpui-kit"; const el = div();',
    rules: [],
  },
  {
    name: "renders a conditional child through the helper",
    source: "const el = <div>{cond && <div />}</div>;",
    output:
      'import { appendChild } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = appendChild(div(), cond && div());',
    rules: [],
  },
  {
    name: "leaves a conditional unregistered tag untouched",
    source: "const el = <div>{cond && <a />}</div>;",
    output:
      'import { appendChild } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = appendChild(div(), cond && <a />);',
    rules: ["unregistered"],
  },
  {
    name: "renders a ternary child through the helper",
    source: "const el = <div>{cond ? <div /> : <h_flex />}</div>;",
    output:
      'import { appendChild } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { h_flex } from "gpui-base"; import { div } from "gpui-kit"; const el = appendChild(div(), cond ? div() : h_flex());',
    rules: [],
  },
  {
    name: "renders a mapped child",
    source: "const el = <div>{items.map(render)}</div>;",
    output: 'import { div } from "gpui-kit"; const el = div().children(items.map(render));',
    rules: [],
  },
  {
    name: "compiles JSX inside a mapped callback",
    source: "const el = <div>{items.map((item) => <div />)}</div>;",
    output:
      'import { div } from "gpui-kit"; const el = div().children(items.map((item) => div()));',
    rules: [],
  },
  {
    name: "renders an unknown child through the helper",
    source: "const el = <div>{x}</div>;",
    output:
      'import { appendChild } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = appendChild(div(), x);',
    rules: [],
  },
  {
    name: "nests two unknown children",
    source: "const el = <div>{x}{y}</div>;",
    output:
      'import { appendChild } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = appendChild(appendChild(div(), x), y);',
    rules: [],
  },
  {
    name: "renders an element child",
    source: "const el = <div px={2}><div /></div>;",
    output: 'import { div } from "gpui-kit"; const el = div().px(2).child(div());',
    rules: [],
  },
  {
    name: "renders a component with props and children",
    source: "const el = <IconButton id={x}>a</IconButton>;",
    output: 'const el = IconButton({ id: x, children: "a" });',
    rules: [],
  },
  {
    name: "renders a component without props",
    source: "const el = <IconButton />;",
    output: "const el = IconButton({});",
    rules: [],
  },
  {
    name: "renders component children as an array",
    source: "const el = <IconButton><div /><h_flex /></IconButton>;",
    output:
      'import { h_flex } from "gpui-base"; import { div } from "gpui-kit"; const el = IconButton({ children: [div(), h_flex()] });',
    rules: [],
  },
  {
    name: "spreads component props into the object",
    source: "const el = <IconButton {...p} id={x} />;",
    output: "const el = IconButton({ ...p, id: x });",
    rules: [],
  },
  {
    name: "renders a fragment as an array",
    source: "const el = <><div /><div /></>;",
    output: 'import { div } from "gpui-kit"; const el = [div(), div()];',
    rules: [],
  },
  {
    name: "renders a static fragment child with children",
    source: "const el = <div><><div />text</></div>;",
    output: 'import { div } from "gpui-kit"; const el = div().children([div(), "text"]);',
    rules: [],
  },
  {
    name: "renders a dynamic fragment child through the helper",
    source: "const el = <div><>{x}</></div>;",
    output:
      'import { appendChild } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = appendChild(div(), [x]);',
    rules: [],
  },
  {
    name: "leaves spread intrinsic elements untouched",
    source: "const el = <div {...p} />;",
    output: "const el = <div {...p} />;",
    rules: ["spread"],
  },
  {
    name: "reports a redundant wrapper",
    source: "const el = <div><h_flex /></div>;",
    output:
      'import { h_flex } from "gpui-base"; import { div } from "gpui-kit"; const el = div().child(h_flex());',
    rules: ["R2"],
  },
  {
    name: "leaves an unregistered tag untouched",
    source: "const el = <div><span /></div>;",
    output: 'import { div } from "gpui-kit"; const el = div().child(<span />);',
    rules: ["R2", "unregistered"],
  },
  {
    name: "does not report a wrapper with props",
    source: "const el = <div px={2}><h_flex /></div>;",
    output:
      'import { h_flex } from "gpui-base"; import { div } from "gpui-kit"; const el = div().px(2).child(h_flex());',
    rules: [],
  },
  {
    name: "reports a single-element array child",
    source: "const el = <div>{[<div />]}</div>;",
    output: 'import { div } from "gpui-kit"; const el = div().children([div()]);',
    rules: ["R3"],
  },
  {
    name: "keeps multi-element array children quiet",
    source: "const el = <div>{[<div />, <h_flex />]}</div>;",
    output:
      'import { h_flex } from "gpui-base"; import { div } from "gpui-kit"; const el = div().children([div(), h_flex()]);',
    rules: [],
  },
  {
    name: "merges into an existing import",
    source: 'import { svg } from "gpui-kit";\nconst el = <div />;',
    output: 'import { svg, div } from "gpui-kit"; const el = div();',
    rules: [],
  },
  {
    name: "does not duplicate an existing factory import",
    source: 'import { div } from "gpui-kit";\nconst el = <div />;',
    output: 'import { div } from "gpui-kit"; const el = div();',
    rules: [],
  },
  {
    name: "keeps prop order around dynamic props",
    source: "const el = <div gap={8} px={v} mt={2} />;",
    output:
      'import { withProp } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = withProp(div().gap(8), "px", v).mt(2);',
    rules: [],
  },
  {
    name: "keeps false for a non-flag boolean prop",
    source: "const el = <div disabled={false} />;",
    output: 'import { div } from "gpui-kit"; const el = div().disabled(false);',
    rules: [],
  },
  {
    name: "passes true for a non-flag boolean prop",
    source: "const el = <div disabled={true} />;",
    output: 'import { div } from "gpui-kit"; const el = div().disabled(true);',
    rules: [],
  },
  {
    name: "passes a string literal prop",
    source: 'const el = <div key_context="editor" />;',
    output: 'import { div } from "gpui-kit"; const el = div().key_context("editor");',
    rules: [],
  },
  {
    name: "drops void, null and boolean children",
    source: "const el = <div>{void 0}{null}{true}</div>;",
    output: 'import { div } from "gpui-kit"; const el = div();',
    rules: [],
  },
  {
    name: "attaches a single element child through child()",
    source: "const el = <div><span /></div>;",
    output: 'import { div } from "gpui-kit"; const el = div().child(<span />);',
    rules: ["R2", "unregistered"],
  },
  {
    name: "flattens an empty fragment child into children()",
    source: "const el = <v_flex><></></v_flex>;",
    output: 'import { v_flex } from "gpui-base"; const el = v_flex().children([]);',
    rules: [],
  },
  {
    name: "appends a spread child",
    source: "const el = <div>{...items}</div>;",
    output:
      'import { appendChild } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = appendChild(div(), items);',
    rules: [],
  },
  {
    name: "leaves a namespaced tag untouched",
    source: "const el = <ns:tag />;",
    output: "const el = <ns:tag />;",
    rules: [],
  },
  {
    name: "calls a component held in a member expression",
    source: "const el = <Ns.Button />;",
    output: "const el = Ns.Button({});",
    rules: [],
  },
  {
    name: "renders a fragment whose only child is an array producer",
    source: "const el = <>{items.map((i) => <span key={i} />)}</>;",
    output: "const el = [items.map((i) => <span key={i} />)];",
    rules: ["unregistered"],
  },
  {
    name: "appends a conditional element and an empty fragment child",
    source: "const el = <div>{cond ? <span /> : <></>}</div>;",
    output:
      'import { appendChild } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const el = appendChild(div(), cond ? <span /> : []);',
    rules: ["unregistered"],
  },
  {
    name: "appends destructured bindings without importing them",
    source:
      "const { a, b: c = 1, ...rest } = x;\nconst [d, ...tail] = y;\nconst el = <div>{a}{c}{rest}{d}{tail}</div>;",
    output:
      'import { appendChild } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"; import { div } from "gpui-kit"; const { a, b: c = 1, ...rest } = x; const [d, ...tail] = y; const el = appendChild(appendChild(appendChild(appendChild(appendChild(div(), a), c), rest), d), tail);',
    rules: [],
  },
];

describe("native-jsx compile rules", () => {
  test.each(ROWS)("$name", ({ source, output, rules }) => {
    const result = compile(source);
    expect(normalize(result.code)).toBe(normalize(output));
    expect(result.diagnostics.map((diagnostic) => diagnostic.rule)).toEqual(rules);
  });

  test("evaluates a conditional flag expression exactly once", () => {
    const result = compile("const el = <div flex_1={f()} />;");
    expect(result.code.match(/f\(\)/g)).toEqual(["f()"]);
    expect(result.code).toContain("when(f(), (el) => el.flex_1())");
  });

  test("skips a child when its conditional is falsy", () => {
    const result = compile("const el = <div>{cond && <div />}</div>;");
    expect(result.code).toContain("appendChild(div(), cond && div())");
    expect(result.code).not.toContain(".child(");
  });

  test("a component child tolerates a null render through appendChild", () => {
    const result = compile("const el = <div><Note /></div>;");
    expect(result.code).toContain("appendChild(div(), Note({}))");
  });

  test("an element expression child is attached as a rendered element", () => {
    const result = compile("const el = <div>{<div />}</div>;");
    expect(result.code).toContain("div().child(div())");
  });

  test("a fragment expression child expands to an array", () => {
    const result = compile("const el = <div>{<></>}</div>;");
    expect(result.code).toContain("div().children([])");
  });

  test("a spread child forwards its expression unchanged", () => {
    const result = compile("const el = <div>{...items}</div>;");
    expect(result.code).toContain("appendChild(div(), items)");
  });

  test("boolean and null children contribute nothing", () => {
    const result = compile("const el = <div>{true}{null}{undefined}</div>;");
    expect(result.code).toContain("div()");
    expect(result.code).not.toContain("appendChild(div(), true)");
  });

  test("leaves files without JSX untouched", () => {
    const source = "const value = 1;";
    const result = compile(source);
    expect(result.code).toBe(source);
    expect(result.diagnostics).toEqual([]);
    expect(result.sources).toEqual([]);
  });
});

describe("native-jsx diagnostics", () => {
  test.each([
    {
      name: "spread",
      source: "const el = <div {...p} />;",
      offset: 11,
      message: "spread props are not supported on <div>; pass named props instead",
    },
    {
      name: "R2",
      source: "const el = <div><h_flex /></div>;",
      offset: 11,
      message: "redundant wrapper: <div> has no props and a single child element",
    },
    {
      name: "R3",
      source: "const el = <div>{[<div />]}</div>;",
      offset: 16,
      message: "single-element array child; pass the element directly instead",
    },
  ])("$name reports file, line and column", ({ name, source, offset, message }) => {
    const result = compile(source);
    const [diagnostic] = result.diagnostics;
    expect(diagnostic).toEqual({ rule: name, file: ID, line: 1, column: offset + 1, message });
  });
});

describe("native-jsx source ids", () => {
  test("exposes production source ids without emitting them", () => {
    const result = compile("const el = <div />;");
    expect(result.sources).toEqual([{ id: `${ID}#L1:C12`, start: 11 }]);
    expect(result.code).not.toContain("#L");
  });

  test("exposes nested source ids", () => {
    const result = compile("const el = <div><h_flex /></div>;");
    expect(result.sources).toEqual([
      { id: `${ID}#L1:C12`, start: 11 },
      { id: `${ID}#L1:C17`, start: 16 },
    ]);
  });
});

describe("native-jsx source maps", () => {
  test("maps a generated position back to the original tag", () => {
    const result = compile("const el = <div />;");
    const start = result.code.indexOf("div()");
    const line = result.code.slice(0, start).split("\n").length - 1;
    const column = start - (result.code.lastIndexOf("\n", start - 1) + 1);
    const position = originalPositionFor(result.map.mappings, line, column);
    expect(position).toEqual({ line: 1, column: 12 });
  });

  test("maps a generated position on a later line", () => {
    const result = compile("const el = <div>\n  text\n</div>;");
    const start = result.code.indexOf(".child(");
    const line = result.code.slice(0, start).split("\n").length - 1;
    const column = start - (result.code.lastIndexOf("\n", start - 1) + 1);
    const position = originalPositionFor(result.map.mappings, line, column);
    expect(position).toEqual({ line: 1, column: 12 });
  });
});

const elementFn = Object.assign(() => undefined, { kind: "element" });

describe("native-jsx runtime helper", () => {
  test("withProp passes null through to the builder", () => {
    const calls: unknown[][] = [];
    const builder = {
      px(value: unknown) {
        calls.push([value]);
        return this;
      },
    };
    expect(withProp(builder, "px", null)).toBe(builder);
    expect(calls).toEqual([[null]]);
  });

  test("withProp skips undefined", () => {
    const calls: unknown[][] = [];
    const builder = {
      px(value: unknown) {
        calls.push([value]);
        return this;
      },
    };
    expect(withProp(builder, "px", undefined)).toBe(builder);
    expect(calls).toEqual([]);
  });

  test.each([
    { name: "null", value: null, calls: [] },
    { name: "undefined", value: undefined, calls: [] },
    { name: "false", value: false, calls: [] },
    { name: "true", value: true, calls: [] },
    { name: "zero", value: 0, calls: [["child", [0]]] },
    { name: "string", value: "text", calls: [["child", ["text"]]] },
    { name: "function-shaped element", value: elementFn, calls: [["child", [elementFn]]] },
  ])("appends $name", ({ value, calls }) => {
    expect(callsOf(appendChild(div(), value))).toEqual(calls);
  });

  test("appends an element", () => {
    const child = div();
    const [[name, [recorded]]] = callsOf(appendChild(div(), child));
    expect(name).toBe("child");
    expect(recorded).toBe(child);
  });

  test("flattens arrays and skips empty entries", () => {
    const first = div();
    const second = div();
    const el = appendChild(div(), [first, null, false, ["text", 0], second]);
    expect(callsOf(el).map(([name]) => name)).toEqual(["children"]);
    const [[, [children]]] = callsOf(el) as [[string, [unknown[]]]];
    expect(children).toHaveLength(4);
    expect(children[0]).toBe(first);
    expect(children.slice(1, 3)).toEqual(["text", 0]);
    expect(children[3]).toBe(second);
  });
});

describe("native-jsx plugin", () => {
  const context = {
    error(message: string): never {
      throw new Error(message);
    },
  };

  type PluginHandler = (this: unknown, code: string, id: string) => unknown;

  const handler = () => {
    const plugin = nativeJsxPlugin({ root: process.cwd(), profile: "production" });
    const hook = plugin.transform as unknown as { handler: PluginHandler };
    return ((code: string, id: string) => hook.handler.call(context, code, id)) as PluginHandler;
  };

  test.for([
    [
      "src/app/runtime/native-orca.tsx",
      'const el = <column gap={4}><block id="a" /></column>;',
      'jsx("column", { type: "column", gap: 4, children: jsx("block", { type: "block", id: "a" }) })',
    ],
    [
      "src/settings/layouts/main.tsx",
      'const el = <row gap={4} a="b" />;',
      'jsx("row", { type: "row", gap: 4, a: "b" })',
    ],
  ])("routes layout JSX through the layout runtime", ([path, code, expected]) => {
    const result = handler().call(context, code, `${process.cwd()}/${path}`) as { code: string };
    expect(normalize(result.code)).toContain(normalize(expected));
    expect(result.code).toContain('from "@/settings/layouts/jsx-runtime"');
  });

  test("returns null when nothing changed", () => {
    const code = "const value = 1;";
    expect(handler().call(context, code, `${process.cwd()}/src/app/plain.tsx`)).toBeNull();
  });

  test("transforms a native source", () => {
    const code = "const el = <div />;";
    const result = handler().call(context, code, `${process.cwd()}/src/app/view.tsx`) as {
      code: string;
      map: { sources: string[] };
    };
    expect(normalize(result.code)).toBe('import { div } from "gpui-kit"; const el = div();');
    expect(result.map.sources).toEqual(["src/app/view.tsx"]);
  });

  test("fails on spread props", () => {
    const code = "const el = <div {...p} />;";
    expect(() => handler().call(context, code, `${process.cwd()}/src/app/view.tsx`)).toThrow(
      "spread props are not supported on <div>; pass named props instead",
    );
  });
});

describe("native-jsx theme macro", () => {
  test("rewrites a theme token and hoists one read", () => {
    const result = compile("function f() { return <div bg={$theme.raised} />; }");
    expect(result.diagnostics).toEqual([]);
    expect(result.code).toContain("const __theme = __orcaTheme();");
    expect(result.code).toContain('withProp(div(), "bg", __theme.raised)');
    expect(result.code).toContain('import { theme as __orcaTheme } from "herdr";');
  });

  test("hoists a theme read into an expression-bodied arrow", () => {
    const result = compile("const f = () => <div bg={$theme.raised} />;");
    expect(result.diagnostics).toEqual([]);
    expect(result.code).toContain("const f = () => { const __theme = __orcaTheme(); return (");
    expect(result.code).toContain('withProp(div(), "bg", __theme.raised)');
  });

  test("reads theme once per enclosing function", () => {
    const result = compile(
      "function outer() { const a = $theme.muted; const inner = () => $theme.hover; return <div bg={$theme.raised} />; }",
    );
    expect(result.diagnostics).toEqual([]);
    expect(result.code.match(/const __theme = __orcaTheme\(\);/g)).toHaveLength(2);
    expect(result.code).toContain("__theme.muted");
    expect(result.code).toContain("__theme.hover");
    expect(result.code).toContain("__theme.raised");
  });

  test("rewrites theme tokens outside JSX", () => {
    const result = compile("const c = () => $theme.muted;");
    expect(result.diagnostics).toEqual([]);
    expect(result.code).toContain("const __theme = __orcaTheme();");
    expect(result.code).toContain("__theme.muted");
  });

  test("ignores a local named theme", () => {
    const result = compile("function f(theme) { return <div bg={$theme.raised} />; }");
    expect(result.diagnostics).toEqual([]);
    expect(result.code).toContain("__orcaTheme()");
    expect(result.code).toContain("__theme.raised");
  });

  test("keeps an existing herdr theme import", () => {
    const result = compile(
      'import { theme } from "herdr";\nfunction f() { return <div bg={$theme.raised} />; }',
    );
    expect(result.diagnostics).toEqual([]);
    expect(result.code).toContain('import { theme, theme as __orcaTheme } from "herdr";');
  });

  test("reports an unknown token", () => {
    const result = compile("function f() { return <div bg={$theme.raisd} />; }");
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0].rule).toBe("theme-token");
    expect(result.diagnostics[0].message).toContain("raisd");
  });

  test("reports a bare $theme", () => {
    const result = compile("const t = $theme;");
    expect(result.diagnostics.map((diagnostic) => diagnostic.rule)).toEqual(["theme-token"]);
  });

  test("reports computed access", () => {
    const result = compile("const t = () => $theme[name];");
    expect(result.diagnostics.map((diagnostic) => diagnostic.rule)).toEqual(["theme-token"]);
  });

  test("reports a module-level read", () => {
    const result = compile("const t = $theme.muted;");
    expect(result.diagnostics.map((diagnostic) => diagnostic.rule)).toEqual(["theme-token"]);
    expect(result.diagnostics[0].message).toContain("inside a function");
  });

  test("reports $theme in a .ts file", () => {
    const result = compileNativeJsx("const c = () => $theme.raised;", "src/app/example.ts", {
      profile: "production",
      layout: false,
      arity: ARITY,
    });
    expect(result.diagnostics.map((diagnostic) => diagnostic.rule)).toEqual(["theme-token"]);
    expect(result.diagnostics[0].message).toContain("only available in .tsx");
  });
});

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeSegment(segment: string): number[] {
  const values: number[] = [];
  let value = 0;
  let shift = 0;
  for (const character of segment) {
    const digit = BASE64.indexOf(character);
    value += (digit & 31) << shift;
    if (digit & 32) {
      shift += 5;
      continue;
    }
    const negative = value & 1;
    value >>= 1;
    values.push(negative ? -value : value);
    value = 0;
    shift = 0;
  }
  return values;
}

function originalPositionFor(
  mappings: string,
  line: number,
  column: number,
): { line: number; column: number } | null {
  let sourceLine = 0;
  let sourceColumn = 0;
  let found: { line: number; column: number } | null = null;
  const lines = mappings.split(";");
  for (let index = 0; index <= line; index += 1) {
    let generatedColumn = 0;
    for (const segment of lines[index].split(",")) {
      if (!segment) continue;
      const values = decodeSegment(segment);
      generatedColumn += values[0];
      if (values.length < 4) continue;
      sourceLine += values[2];
      sourceColumn += values[3];
      if (index === line && generatedColumn <= column) {
        found = { line: sourceLine + 1, column: sourceColumn + 1 };
      }
    }
  }
  return found;
}
describe("native-jsx profile instrumentation", () => {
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
        'const el = __orcaObserveNativeBuilderMethod(__orcaObserveNativeBuilder(Button.new(id), "Button", "src/app/example.tsx#L2:C12"), "child").child(x);',
      observations: 1,
    },
    {
      name: "observes each JSX and source builder once in a mixed expression",
      profile: "debug",
      source: 'import { h_flex } from "gpui-base";\nconst el = <h_flex>{h_flex().gap(2)}</h_flex>;',
      statement:
        'const el = observeComponentRender("src/app/example.tsx#L2:C12", () => observeAppendChild(observeNativeBuilder(applyNativeProps(h_flex(), overrideJsxProps("src/app/example.tsx#L2:C12", {})), "h_flex", "src/app/example.tsx#L2:C12", ""), __orcaObserveNativeBuilder(h_flex(), "h_flex", "src/app/example.tsx#L2:C21", ".gap(2)").gap(2)));',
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
          'applyNativeProps(div(), overrideJsxProps("src/app/example.tsx#L1:C12", { px: 2 }))',
        );
        expect(code).toContain(
          'observeNativeBuilder(applyNativeProps(div(), overrideJsxProps("src/app/example.tsx#L1:C12", { px: 2 })), "div", "src/app/example.tsx#L1:C12", "px=2")',
        );
        expect(code).toContain(
          'import { observeNativeBuilder, overrideJsxProps } from "@/vite-plus/inject/entries/debug"',
        );
        expect(code).toContain(
          'import { applyNativeProps } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime"',
        );
        expect(code).toContain(
          'import { observeComponentRender } from "@/vite-plus/inject/observability/recorder"',
        );
      },
    },
  ];

  test.each(ROWS)("$name", ({ profile, assertions }) => {
    assertions(compile("const el = <div px={2} />;", profile).code);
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
      const code = compile('const el = <OButton id="a" size="sm" />;', profile).code;
      expect(code).toContain('OButton({ id: "a", size: "sm" })');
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
    const applied = applyNativeProps(builder, { px: 8, flex_1: true, gap: undefined, missing: 1 });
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
      const props = overrideJsxProps(sourceId, { px: 2 });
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
    applyNativeProps(builder, { flex_1: false });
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
    applyNativeProps(builder, { px: false, flex_1: false });
    expect(calls).toEqual([["px", false]]);
  });

  test.for([
    {
      name: "an element child",
      source: "const el = <div px={2}><v_flex /></div>;",
      contains:
        'observeNativeBuilderMethod(observeNativeBuilder(applyNativeProps(div(), overrideJsxProps("src/app/example.tsx#L1:C12", { px: 2 })), "div", "src/app/example.tsx#L1:C12", "px=2"), "child").child(observeComponentRender("src/app/example.tsx#L1:C24", () => observeNativeBuilder(applyNativeProps(v_flex(), overrideJsxProps("src/app/example.tsx#L1:C24", {})), "v_flex", "src/app/example.tsx#L1:C24", "")))',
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
        'observeAppendChild(observeNativeBuilder(applyNativeProps(div(), overrideJsxProps("src/app/example.tsx#L1:C12", {})), "div", "src/app/example.tsx#L1:C12", ""), label)',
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
