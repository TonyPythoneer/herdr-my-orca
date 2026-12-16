import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import {
  generateSfcTypes,
  methodArity,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/generate-types";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";

const HOST = readFileSync("src/types/herdr/host.d.ts", "utf8");
const BUILDER_METHODS = methodArity(HOST);
const CONSUMED_BY_FACTORY = new Set(["id", "trigger"]);

function moduleBody(name: string): string {
  const start = HOST.indexOf(`declare module "${name}" {`);
  const end = HOST.indexOf("\ndeclare module ", start + 1);
  return HOST.slice(start, end === -1 ? undefined : end);
}

function declarationOf(body: string, header: string): string {
  const start = body.indexOf(header);
  if (start === -1) return "";
  const end = body.indexOf("\n  export ", start + header.length);
  return body.slice(start, end === -1 ? undefined : end);
}

function exportsFactory(body: string, factory: string): boolean {
  const [object, member] = factory.split(".");
  if (member === undefined) return body.includes(`export function ${object}(`);
  const declaration = declarationOf(body, `export const ${object}: `);
  const named = declaration.match(/^export const \w+: (\w+);/)?.[1];
  const shape = named ? declarationOf(body, `export interface ${named} {`) : declaration;
  return new RegExp(`\\b${member}\\b`).test(shape);
}

const REQUIRED: { tag: string; factory: string; from: string; args: string[] }[] = [
  { tag: "div", factory: "div", from: "gpui-kit", args: [] },
  { tag: "h_flex", factory: "h_flex", from: "gpui-base", args: [] },
  { tag: "v_flex", factory: "v_flex", from: "gpui-base", args: [] },
  { tag: "svg", factory: "svg", from: "gpui-kit", args: ["path"] },
  { tag: "img", factory: "image", from: "gpui-kit", args: ["path"] },
  { tag: "GpuiBaseButton", factory: "Button.new", from: "gpui-base", args: ["id"] },
  { tag: "GpuiBaseInput", factory: "Input.new", from: "gpui-base", args: ["state"] },
  { tag: "GpuiBaseTextarea", factory: "Textarea.new", from: "gpui-base", args: ["state"] },
  { tag: "GpuiBasePopup", factory: "Popup.new", from: "gpui-base", args: ["id", "trigger"] },
  {
    tag: "list",
    factory: "list",
    from: "gpui-kit",
    args: ["id", "item_count", "get_key", "render"],
  },
  {
    tag: "uniform_list",
    factory: "uniform_list",
    from: "gpui-kit",
    args: ["id", "item_count", "get_key", "render"],
  },
  {
    tag: "v_virtual_list",
    factory: "v_virtual_list",
    from: "gpui-base",
    args: ["id", "item_count", "item_sizes", "get_key", "render"],
  },
  { tag: "GpuiBaseCheckbox", factory: "Checkbox.new", from: "gpui-base", args: ["id"] },
  { tag: "GpuiBaseHoverCard", factory: "HoverCard.new", from: "gpui-base", args: ["id"] },
  { tag: "GpuiBaseLink", factory: "Link.new", from: "gpui-base", args: ["id"] },
  { tag: "GpuiBasePopover", factory: "Popover.new", from: "gpui-base", args: ["id"] },
  { tag: "GpuiBaseSwitch", factory: "Switch.new", from: "gpui-base", args: ["id"] },
  { tag: "GpuiBaseTextView", factory: "TextView.html", from: "gpui-base", args: ["id", "html"] },
  { tag: "GpuiBaseTabs", factory: "Tabs.new", from: "gpui-base", args: ["id"] },
  { tag: "GpuiBaseTab", factory: "Tab.new", from: "gpui-base", args: ["id"] },
  { tag: "GpuiBaseEditor", factory: "Editor.new", from: "gpui-base", args: ["state"] },
];

describe("native tag registry", () => {
  test.each(REQUIRED)("registers $tag", ({ tag, factory, from, args }) => {
    expect(NATIVE_TAGS[tag]).toEqual({ factory, from, args });
  });

  test.each(Object.entries(NATIVE_TAGS))("%s factory exists in the host module", (_tag, spec) => {
    expect(exportsFactory(moduleBody(spec.from), spec.factory)).toBe(true);
  });

  test.each(Object.entries(NATIVE_TAGS).slice(0, 7))(
    "%s factory resolves for type generation",
    (tag, spec) => {
      expect(() => generateSfcTypes(HOST, { [tag]: spec })).not.toThrow();
    },
  );

  test.each(Object.entries(NATIVE_TAGS))("%s args avoid builder method names", (_tag, spec) => {
    const colliding = spec.args.filter(
      (arg) => BUILDER_METHODS.has(arg) && !CONSUMED_BY_FACTORY.has(arg),
    );
    expect(colliding).toEqual([]);
  });

  test("generated types import each name once", () => {
    const imported = generateSfcTypes(HOST, NATIVE_TAGS)
      .split("\n")
      .filter((line) => line.startsWith("import type {"))
      .flatMap((line) => line.slice(line.indexOf("{") + 1, line.indexOf("}")).split(","))
      .map((name) => name.trim());
    expect(imported.filter((name, index) => imported.indexOf(name) !== index)).toEqual([]);
  });

  test("consumed-by-factory names are real builder methods", () => {
    expect([...CONSUMED_BY_FACTORY].filter((name) => !BUILDER_METHODS.has(name))).toEqual([]);
  });
});
