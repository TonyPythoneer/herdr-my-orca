import { describe, expect, test } from "vite-plus/test";
import { compile, ID, normalize } from "@/test/support/native-jsx-compile";

type CompileRow = {
  name: string;
  source: string;
  output: string;
  rules: string[];
};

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
      'import { withProp } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = withProp(div(), "opacity", a ? undefined : x);',
    rules: [],
  },
  {
    name: "evaluates a called prop value once",
    source: "const el = <div px={f()} />;",
    output:
      'import { withProp } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = withProp(div(), "px", f());',
    rules: [],
  },
  {
    name: "guards a dynamic prop against undefined",
    source: "const el = <div px={v} />;",
    output:
      'import { withProp } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = withProp(div(), "px", v);',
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
      'import { appendChild } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = appendChild(div(), cond && div());',
    rules: [],
  },
  {
    name: "leaves a conditional unregistered tag untouched",
    source: "const el = <div>{cond && <a />}</div>;",
    output:
      'import { appendChild } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = appendChild(div(), cond && <a />);',
    rules: ["unregistered"],
  },
  {
    name: "renders a ternary child through the helper",
    source: "const el = <div>{cond ? <div /> : <h_flex />}</div>;",
    output:
      'import { appendChild } from "@/app/runtime/elements"; import { h_flex } from "gpui-base"; import { div } from "gpui-kit"; const el = appendChild(div(), cond ? div() : h_flex());',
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
      'import { appendChild } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = appendChild(div(), x);',
    rules: [],
  },
  {
    name: "nests two unknown children",
    source: "const el = <div>{x}{y}</div>;",
    output:
      'import { appendChild } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = appendChild(appendChild(div(), x), y);',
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
      'import { appendChild } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = appendChild(div(), [x]);',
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
      'import { withProp } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = withProp(div().gap(8), "px", v).mt(2);',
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
      'import { appendChild } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = appendChild(div(), items);',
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
      'import { appendChild } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const el = appendChild(div(), cond ? <span /> : []);',
    rules: ["unregistered"],
  },
  {
    name: "appends destructured bindings without importing them",
    source:
      "const { a, b: c = 1, ...rest } = x;\nconst [d, ...tail] = y;\nconst el = <div>{a}{c}{rest}{d}{tail}</div>;",
    output:
      'import { appendChild } from "@/app/runtime/elements"; import { div } from "gpui-kit"; const { a, b: c = 1, ...rest } = x; const [d, ...tail] = y; const el = appendChild(appendChild(appendChild(appendChild(appendChild(div(), a), c), rest), d), tail);',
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
