import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { STYLE_PROPERTIES, type Style } from "@/app/runtime/style-properties";

const THEME = { muted: "#111111", dim: "#222222", accent: "#333333", hover: "#444444" };

const lower = (name: keyof Style, value: unknown, theme: Record<string, string> = THEME) =>
  STYLE_PROPERTIES.find((property) => property.name === name)?.lower(value as never, theme);

test.each([
  ["width", 10, [["w", [10]]]],
  ["width", "full", [["w_full", []]]],
  ["height", 20, [["h", [20]]]],
  ["height", "full", [["h_full", []]]],
  ["size", 24, [["size", [24]]]],
  ["minWidth", 1, [["min_w", [1]]]],
  ["maxWidth", 2, [["max_w", [2]]]],
  ["minHeight", 3, [["min_h", [3]]]],
  ["maxHeight", 4, [["max_h", [4]]]],
  ["padding", 4, [["p", [4]]]],
  ["paddingX", 8, [["px", [8]]]],
  ["paddingY", 6, [["py", [6]]]],
  ["paddingLeft", 2, [["pl", [2]]]],
  ["paddingRight", 3, [["pr", [3]]]],
  ["margin", 1, [["m", [1]]]],
  ["marginX", 2, [["mx", [2]]]],
  ["marginY", 3, [["my", [3]]]],
  ["gap", 5, [["gap", [5]]]],
  ["display", "flex", [["flex", []]]],
  ["direction", "row", [["flex_row", []]]],
  ["direction", "column", [["flex_col", []]]],
  ["alignItems", "start", [["items_start", []]]],
  ["alignItems", "center", [["items_center", []]]],
  ["alignItems", "end", [["items_end", []]]],
  ["justifyContent", "start", [["justify_start", []]]],
  ["justifyContent", "center", [["justify_center", []]]],
  ["justifyContent", "end", [["justify_end", []]]],
  ["justifyContent", "between", [["justify_between", []]]],
  ["flex", "none", [["flex_none", []]]],
  ["flex", 1, [["flex_1", []]]],
  ["radius", 6, [["rounded", [6]]]],
  ["radius", "full", [["rounded_full", []]]],
  ["borderWidth", 1, [["border_1", []]]],
  ["borderColor", "muted", [["border_color", ["#111111"]]]],
  ["background", "#abcdef", [["bg", ["#abcdef"]]]],
  ["color", "dim", [["text_color", ["#222222"]]]],
  ["fontSize", 11, [["text_size", [11]]]],
  ["fontWeight", 500, [["font_medium", []]]],
  ["fontWeight", 400, [["font_normal", []]]],
  ["fontWeight", 600, [["font_semibold", []]]],
  ["fontWeight", 700, [["font_bold", []]]],
  ["opacity", 0.5, [["opacity", [0.5]]]],
  ["overflow", "hidden", [["overflow_hidden", []]]],
  ["cursor", "pointer", [["cursor_pointer", []]]],
  ["hover", { color: "muted" }, [["hover", [{ color: "muted" }]]]],
] as const)("%s=%j lowers to %j", (name, value, expected) => {
  expect(lower(name, value)).toEqual(expected);
});

test("hex colors pass through unchanged", () => {
  expect(lower("color", "#abcdef")).toEqual([["text_color", ["#abcdef"]]]);
});

test("tokens read the theme passed at apply time", () => {
  expect(lower("color", "muted", { muted: "#aaaaaa" })).toEqual([["text_color", ["#aaaaaa"]]]);
  expect(lower("color", "muted", { muted: "#bbbbbb" })).toEqual([["text_color", ["#bbbbbb"]]]);
});

const SAMPLE: Record<keyof Style, unknown> = {
  width: 10,
  height: 10,
  size: 10,
  minWidth: 10,
  maxWidth: 10,
  minHeight: 10,
  maxHeight: 10,
  padding: 4,
  paddingX: 4,
  paddingY: 4,
  paddingLeft: 4,
  paddingRight: 4,
  margin: 4,
  marginX: 4,
  marginY: 4,
  gap: 4,
  display: "flex",
  direction: "row",
  alignItems: "center",
  justifyContent: "center",
  flex: 1,
  radius: 4,
  borderWidth: 1,
  borderColor: "muted",
  background: "muted",
  color: "muted",
  fontSize: 10,
  fontWeight: 500,
  opacity: 1,
  overflow: "hidden",
  cursor: "pointer",
  hover: {},
};

test("every lowered method exists on the pinned host types", () => {
  const methods = JSON.parse(
    readFileSync(
      new URL(
        "../../../vite-plus/plugins/herdr-app-framework-compiler/native-jsx/method-arity.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as Record<string, number>;
  for (const property of STYLE_PROPERTIES) {
    const lowered = property.lower(SAMPLE[property.name] as never, THEME);
    expect(lowered.length, String(property.name)).toBeGreaterThan(0);
    for (const [method] of lowered) expect(methods[method], method).toBeGreaterThan(0);
  }
});
