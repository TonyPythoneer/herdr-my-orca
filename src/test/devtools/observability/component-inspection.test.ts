import { afterEach, describe, expect, test } from "vite-plus/test";
import { appConfig } from "@/app/app.config";
import { defineStyles } from "@/app/runtime/styles";
import {
  explainStyles,
  inspectComponent,
  type StyleCall,
} from "@/devtools/observability/component-inspection";
import { previewDeep } from "@/devtools/store/value-preview";

const widgetStyles = defineStyles("widget", {
  slots: { base: { padding: 4, radius: 2 }, label: { fontSize: 12 } },
  variants: {
    color: {
      neutral: { base: { color: "muted" } },
      primary: { base: { color: "accent" } },
    },
    size: { sm: { base: { height: 20 } }, md: { base: { height: 28 } } },
  },
  compoundVariants: [{ color: "primary", size: "md", ui: { base: { opacity: 0.5 } } }],
  defaultVariants: { color: "neutral", size: "md" },
});

function callFor(
  selection: Record<string, unknown>,
  ui: StyleCall["ui"],
  resolved: StyleCall["resolved"],
): StyleCall {
  return { styles: widgetStyles as unknown as StyleCall["styles"], selection, ui, resolved };
}

afterEach(() => {
  delete appConfig.ui.widget;
});

describe("explainStyles", () => {
  test("marks the layer that last set every style property", () => {
    appConfig.ui.widget = { slots: { base: { radius: 6 } } };
    const call = callFor(
      { color: "primary" },
      { base: { size: 24 } },
      {
        base: { padding: 4, radius: 6, color: "accent", height: 28, opacity: 0.5, size: 24 },
        label: { fontSize: 12 },
      },
    );
    const { slots, compounds, selection } = explainStyles(call);
    expect(slots.base?.layers).toEqual({
      padding: "component",
      radius: "app.config",
      color: "variant",
      height: "variant",
      opacity: "compound",
      size: "ui",
    });
    expect(slots.label?.layers).toEqual({ fontSize: "component" });
    expect(compounds).toEqual([0]);
    expect(selection).toEqual({ color: "primary", size: "md" });
  });

  test("marks a nested hover property with its own layer", () => {
    const call = callFor(
      {},
      { base: { hover: { background: "hover" } } },
      {
        base: { padding: 4, hover: { background: "hover" } },
      },
    );
    expect(explainStyles(call).slots.base?.layers).toMatchObject({
      padding: "component",
      hover: "ui",
      "hover.background": "ui",
    });
  });

  test("lists the available variants of the component", () => {
    expect(explainStyles(callFor({}, undefined, { base: {} })).variants).toEqual({
      color: ["neutral", "primary"],
      size: ["sm", "md"],
    });
  });
});

describe("inspectComponent", () => {
  test("records passed props and marks variant defaults as default", () => {
    const call = callFor({ color: undefined, size: undefined }, undefined, { base: {} });
    const inspection = inspectComponent({
      name: "OWidget",
      sourceId: "src/app/example.tsx#L1:C1",
      props: { id: "a", label: "A", ui: { base: {} }, children: "skipped" },
      calls: [call],
    });
    expect(inspection.provenance).toEqual({
      id: "passed",
      label: "passed",
      ui: "ui",
      color: "default",
      size: "default",
    });
    expect(inspection.props).toEqual({ id: '"a"', label: '"A"', ui: '{\n  "base": {}\n}' });
  });

  test.each([
    {
      name: "a function",
      props: { onClick: () => undefined },
      expected: { onClick: "[function onClick — not JSON-serializable]" },
    },
    {
      name: "a long array",
      props: { rows: Array.from({ length: 200 }, (_, index) => index) },
      expected: {
        rows: `[\n${Array.from({ length: 24 }, (_, index) => `  ${index}`).join(",\n")},\n  "… 176 more items"\n]`,
      },
    },
  ])("previews $name", ({ props, expected }) => {
    const inspection = inspectComponent({ name: "OWidget", sourceId: "s", props, calls: [] });
    expect(inspection.props).toEqual(expected);
  });

  test("previews a circular value without recursing", () => {
    const loop: Record<string, unknown> = { name: "loop" };
    loop.self = loop;
    expect(previewDeep(loop)).toBe('{name: "loop", self: [Circular]}');
  });

  test("records items, named slots and the first form with its errors", () => {
    const form = {
      state: () => ({ branch: "x", name: "" }),
      errors: (name: string) => (name === "name" ? ["Name is required"] : []),
      submitting: () => true,
    };
    const inspection = inspectComponent({
      name: "Form",
      sourceId: "s",
      props: {
        items: [
          { id: "one", label: "One" },
          { id: "two", label: "Two" },
        ],
        slots: { item: function itemSlot() {}, empty: () => undefined },
        form,
      },
      calls: [],
    });
    expect(inspection.items).toEqual({
      "0": '{\n  "id": "one",\n  "label": "One"\n}',
      "1": '{\n  "id": "two",\n  "label": "Two"\n}',
    });
    expect(inspection.slots).toEqual({
      item: "[function itemSlot — not JSON-serializable]",
      empty: "[function empty — not JSON-serializable]",
    });
    expect(inspection.form).toEqual({
      state: { branch: '"x"', name: '""' },
      errors: { name: ["Name is required"] },
      submitting: true,
    });
  });

  test("notes the total when items exceed the preview limit", () => {
    const items = Array.from({ length: 80 }, (_, index) => ({ id: `i${index}` }));
    const inspection = inspectComponent({ name: "O", sourceId: "s", props: { items }, calls: [] });
    expect(Object.keys(inspection.items ?? {})).toHaveLength(51);
    expect(inspection.items?.total).toBe("80");
  });
});
