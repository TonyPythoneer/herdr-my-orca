import { describe, expect, test } from "vite-plus/test";
import { appendChild, withProp } from "@/app/runtime/elements";
import nativeJsxPlugin from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/plugin";
import { callsOf, div } from "@/test/stubs/gpui-kit";
import { compile, normalize } from "@/test/support/native-jsx-compile";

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
    const result = compile("const c = () => $theme.raised;", "production", "src/app/example.ts");
    expect(result.diagnostics.map((diagnostic) => diagnostic.rule)).toEqual(["theme-token"]);
    expect(result.diagnostics[0].message).toContain("only available in .tsx");
  });
});
