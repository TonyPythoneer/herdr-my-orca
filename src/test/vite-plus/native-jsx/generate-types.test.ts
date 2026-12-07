import { describe, expect, test } from "vite-plus/test";
import {
  generateNativeJsxTypes,
  isFlagArity,
  methodArity,
} from "@/vite-plus/compiler/native-jsx/generate-types";

const TAGS = {
  div: { factory: "div", from: "gpui-kit", args: [] },
  svg: { factory: "svg", from: "gpui-kit", args: ["path"] },
  Button: { factory: "Button.new", from: "gpui-base", args: ["id"] },
  TextView: { factory: "TextView.html", from: "gpui-base", args: ["id", "html"] },
} as const;

function hostWith(methods: string): string {
  return `
declare module "gpui-kit" {
  export type Length = number | "auto";
  export type Element = NativeElement;
  export interface ClickEvent { x: number }
  export interface Context { id: number }
  export interface NativeElement {
    ${methods}
  }
  export function div(): NativeElement;
  export function svg(path: string): NativeElement;
}
declare module "gpui-base" {
  import { Element, NativeElement } from "gpui-kit";
  export interface ComponentType { new: (id: string | number) => NativeElement }
  export interface TextViewElement extends NativeElement {
    selectable(value?: boolean): this;
  }
  export const Button: ComponentType;
  export const TextView: { html(id: string, html: string): TextViewElement };
}
`;
}

const PROP_ROWS: { name: string; method: string; prop: string; mask: number }[] = [
  {
    name: "0-arg method becomes a boolean flag",
    method: "flex_1<Self extends Element>(this: Self): Self;",
    prop: "flex_1?: boolean;",
    mask: 0b1,
  },
  {
    name: "1-arg method takes the parameter type",
    method: "px<Self extends Element>(this: Self, value: Length): Self;",
    prop: "px?: Length;",
    mask: 0b10,
  },
  {
    name: "boolean parameter method is not a flag",
    method: "open<Self extends Element>(this: Self, value: boolean): Self;",
    prop: "open?: boolean;",
    mask: 0b10,
  },
  {
    name: "multi-arg method becomes a tuple",
    method: "size<Self extends Element>(this: Self, w: Length, h: Length): Self;",
    prop: "size?: [Length, Length];",
    mask: 0b100,
  },
  {
    name: "handler parameter keeps its function type",
    method:
      "on_click<Self extends Element>(this: Self, handler: (event: ClickEvent, cx: Context) => void): Self;",
    prop: "on_click?: (event: ClickEvent, cx: Context) => void;",
    mask: 0b10,
  },
  {
    name: "overloads take the union of their types and arities",
    method: `gap<Self extends Element>(this: Self, value: Length): Self;
    gap<Self extends Element>(this: Self, x: Length, y: Length): Self;`,
    prop: "gap?: [Length] | [Length, Length];",
    mask: 0b110,
  },
  {
    name: "optional parameter accepts both arities",
    method: "selectable<Self extends Element>(this: Self, value?: boolean): Self;",
    prop: "selectable?: boolean;",
    mask: 0b11,
  },
  {
    name: "optional second parameter keeps tuples unambiguous",
    method:
      "drag_paths<Self extends Element>(this: Self, paths: string[], options?: { on?: string }): Self;",
    prop: "drag_paths?: [string[]] | [string[], { on?: string }];",
    mask: 0b110,
  },
];

describe("generateNativeJsxTypes props", () => {
  test.for(PROP_ROWS)("$name", ({ method, prop }) => {
    const output = generateNativeJsxTypes(hostWith(method), TAGS);
    expect(output.split("\n")).toContain(`  ${prop}`);
  });
});

describe("methodArity", () => {
  test.for(PROP_ROWS)("$name", ({ method, prop, mask }) => {
    const name = prop.split("?")[0] ?? "";
    expect(methodArity(hostWith(method)).get(name)).toBe(mask);
  });

  test.for([
    { mask: 0b1, flag: true },
    { mask: 0b10, flag: false },
    { mask: 0b11, flag: false },
    { mask: 0b101, flag: false },
  ])("isFlagArity($mask) is $flag", ({ mask, flag }) => {
    expect(isFlagArity(mask)).toBe(flag);
  });

  test("extension interface methods are included once", () => {
    const arity = methodArity(
      hostWith("px<Self extends Element>(this: Self, value: Length): Self;"),
    );
    expect(arity.get("selectable")).toBe(0b11);
    expect(arity.get("px")).toBe(0b10);
  });

  test("extension method that contradicts a base method fails", () => {
    const host = hostWith("selectable<Self extends Element>(this: Self): Self;");
    expect(() => methodArity(host)).toThrow("conflicting arity for selectable");
  });
});

describe("generateNativeJsxTypes tags", () => {
  const output = generateNativeJsxTypes(
    hostWith("px<Self extends Element>(this: Self, value: Length): Self;"),
    TAGS,
  );

  test.for([
    {
      name: "lowercase tag is an intrinsic element",
      line: "    div: NativeElementProps & NativeChildren;",
    },
    {
      name: "factory argument becomes a required prop",
      line: '    svg: Omit<NativeElementProps, "path"> & NativeChildren & { path: string };',
    },
    {
      name: "capitalized tag is a global component with required args",
      line: '  const Button: (props: Omit<NativeElementProps, "id"> & NativeChildren & { id: string | number }) => NativeElement;',
    },
    {
      name: "extension element gets its own props interface",
      line: '  const TextView: (props: Omit<TextViewElementProps, "id" | "html"> & NativeChildren & { id: string; html: string }) => NativeElement;',
    },
    {
      name: "referenced host types are imported",
      line: 'import type { Length, NativeElement } from "gpui-kit";',
    },
  ])("$name", ({ line }) => {
    expect(output.split("\n")).toContain(line);
  });

  test("output is deterministic", () => {
    expect(
      generateNativeJsxTypes(
        hostWith("px<Self extends Element>(this: Self, value: Length): Self;"),
        TAGS,
      ),
    ).toBe(output);
  });

  test("unknown factory fails with the tag name", () => {
    expect(() =>
      generateNativeJsxTypes(hostWith(""), {
        Nope: { factory: "nope", from: "gpui-kit", args: [] },
      }),
    ).toThrow("cannot resolve factory nope in gpui-kit");
  });
});
