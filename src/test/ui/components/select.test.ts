import { describe, expect, it } from "vite-plus/test";
import { div } from "@/test/stubs/gpui-kit";
import { callsOf as callsOfBase } from "@/test/stubs/gpui-base";
import { callsOf as callsOfKit } from "@/test/stubs/gpui-kit";
import {
  SelectList,
  SelectTrigger,
  SelectionListItem,
  SelectionScrollArea,
} from "@/ui/components/select";

type Call = ReturnType<typeof callsOfKit>[number];

const theme = {
  accent: "#111111",
  dim: "#222222",
  foreground: "#333333",
  hover: "#444444",
  input: "#555555",
  muted: "#666666",
  raised: "#777777",
  ring: "#888888",
  surface: "#999999",
} as const;

function callsNamed(element: object, name: string): Call[] {
  return (callsOfKit(element).length ? callsOfKit(element) : callsOfBase(element)).filter(
    ([method]) => method === name,
  );
}

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function childrenOf(element: object): object[] {
  return callsNamed(element, "children").flatMap(([, args]) => {
    const rows = args[0];
    return Array.isArray(rows) ? rows.filter(isObject) : [];
  });
}

function hasBuilder(value: object, name: string, args: unknown[]): boolean {
  return (
    "name" in value &&
    value.name === name &&
    "args" in value &&
    Array.isArray(value.args) &&
    value.args.length === args.length &&
    value.args.every((argument, index) => argument === args[index])
  );
}

function fireHandler(handler: unknown, event: unknown, context: unknown): void {
  if (typeof handler !== "function") throw new TypeError("Expected a native event handler");
  Reflect.apply(handler, undefined, [event, context]);
}

describe("selection primitives", () => {
  it("builds list rows with stable ids, configured horizontal margin, and hover styling", () => {
    const item = SelectionListItem({ id: "provider--codex", t: theme, horizontalMargin: 4 });
    const hover = callsNamed(item, "hover")[0]?.[1][0];

    expect(callsNamed(item, "id")[0]?.[1]).toEqual(["provider--codex"]);
    expect(callsNamed(item, "mx")[0]?.[1]).toEqual([4]);
    expect(callsNamed(item, "cursor_pointer")).toHaveLength(1);
    const styled = div();
    fireHandler(hover, styled, undefined);
    expect(callsNamed(styled, "bg")).toEqual([["bg", [theme.hover]]]);
  });

  it("renders short lists without a scroll viewport and fixed lists with the requested id", () => {
    const rows = [div(), div()];
    const natural = SelectionScrollArea({ id: "select-natural", rows: rows });
    const fixed = SelectionScrollArea({ id: "select-fixed", rows: rows, fixedHeight: true });

    expect(callsNamed(natural, "w_full")).toHaveLength(1);
    const naturalRows = callsNamed(natural, "children")[0]?.[1][0] as object[];
    expect(naturalRows).toHaveLength(rows.length);
    expect(naturalRows[0]).toBe(rows[0]);
    expect(naturalRows[1]).toBe(rows[1]);
    expect(callsNamed(natural, "on_scroll_wheel")).toHaveLength(0);
    expect(callsNamed(fixed, "h")[0]?.[1]).toEqual([175]);
    const fixedContent = callsNamed(fixed, "child")[0]?.[1][0];
    const fixedRows = isObject(fixedContent) ? childrenOf(fixedContent) : [];
    expect(fixedRows).toHaveLength(rows.length);
    expect(fixedRows[0]).toBe(rows[0]);
    expect(fixedRows[1]).toBe(rows[1]);
  });

  it("uses an isolated scroll viewport and scrollbar when the rows overflow", () => {
    const rows = Array.from({ length: 6 }, () => div());
    const area = SelectionScrollArea({ id: "select-overflow", rows: rows });
    const nested = callsNamed(area, "child")
      .map(([, args]) => args[0])
      .filter(isObject);

    expect(callsNamed(area, "on_scroll_wheel")).toHaveLength(1);
    expect(nested).toHaveLength(2);
    expect(callsNamed(nested[0], "id")[0]?.[1]).toEqual(["select-overflow"]);
    expect(callsNamed(nested[0], "overflow_y_scroll")).toHaveLength(1);
    expect(hasBuilder(nested[1], "Scrollbar.vertical", ["select-overflow"])).toBe(true);
  });

  it("selects the current option and forwards its stable value through an independent click handler", () => {
    const options = [
      { id: "model--alpha", label: "Alpha", value: "alpha" },
      { id: "model--beta", label: "Beta", value: "beta" },
    ];
    const picked: { value: string; context: unknown }[] = [];
    const list = SelectList({
      listId: "models-scroll",
      options,
      current: "beta",
      onPick: (value, context) => picked.push({ value, context }),
      t: theme,
    });
    const rows = childrenOf(list);
    const event = Object.freeze({ type: "click" });
    const context = Object.freeze({});
    const firstHandler = callsNamed(rows[0], "on_click")[0]?.[1][0];
    const secondHandler = callsNamed(rows[1], "on_click")[0]?.[1][0];

    const rowContent = (row: object): object[] =>
      callsNamed(row, "children").flatMap(([, args]) =>
        Array.isArray(args[0]) ? args[0].filter(isObject) : [],
      );

    expect(rows).toHaveLength(2);
    expect(callsNamed(rows[0], "id")[0]?.[1]).toEqual(["model--alpha"]);
    expect(callsNamed(rows[1], "id")[0]?.[1]).toEqual(["model--beta"]);
    expect(rowContent(rows[0])).toHaveLength(1);
    expect(rowContent(rows[1])).toHaveLength(2);
    expect(firstHandler).toEqual(expect.any(Function));
    expect(secondHandler).toEqual(expect.any(Function));
    expect(secondHandler).not.toBe(firstHandler);
    fireHandler(firstHandler, event, context);
    fireHandler(secondHandler, event, context);
    expect(picked).toEqual([
      { value: "alpha", context },
      { value: "beta", context },
    ]);
  });

  it("uses open-state border colors and keeps disabled triggers inert", () => {
    const trigger = SelectTrigger({
      id: "model-select",
      label: "Model",
      value: "Alpha",
      open: true,
      onToggle: () => undefined,
      t: theme,
    });
    const selectedValue = div().id("selected-value");
    const disabled = SelectTrigger({
      id: "model-select-disabled",
      label: "Model",
      value: "Alpha",
      valueEl: selectedValue,
      open: false,
      disabled: true,
      onToggle: () => undefined,
      t: theme,
    });
    const content = callsNamed(disabled, "child")[0]?.[1][0];

    expect(callsNamed(trigger, "border_color")[0]?.[1]).toEqual([theme.ring]);
    expect(callsNamed(trigger, "on_click")).toHaveLength(1);
    expect(callsNamed(disabled, "border_color")[0]?.[1]).toEqual([theme.input]);
    expect(callsNamed(disabled, "cursor_pointer")).toHaveLength(0);
    expect(callsNamed(disabled, "on_click")).toHaveLength(0);
    expect(
      isObject(content) &&
        callsNamed(content, "child").some(([, args]) => args[0] === selectedValue),
    ).toBe(true);
  });
});
