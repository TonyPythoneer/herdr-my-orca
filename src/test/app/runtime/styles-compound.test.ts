import { expect, test } from "vite-plus/test";
import { applyStyle, defineStyles, resolveStyles } from "@/app/runtime/styles";

const styles = defineStyles("probe", {
  slots: {
    base: { background: "canvas", color: "foreground" },
  },
  variants: {
    tone: {
      solid: { base: { background: "foreground", color: "background" } },
      soft: { base: { background: "surface" } },
    },
    size: {
      sm: { base: { padding: 2 } },
      md: { base: { padding: 6 } },
    },
  },
  compoundVariants: [{ tone: "solid", size: "md", ui: { base: { radius: 8 } } }],
});

const theme = {
  canvas: "#000",
  foreground: "#111",
  background: "#222",
  surface: "#333",
};

test("defaults and variants resolve before compounds", () => {
  expect(resolveStyles(styles, {}).base).toMatchObject({
    background: "canvas",
    color: "foreground",
  });
  expect(resolveStyles(styles, {}).base).not.toMatchObject({ padding: 2 });
});

test("two variant keys select one slot value each", () => {
  expect(resolveStyles(styles, { tone: "soft", size: "md" }).base).toMatchObject({
    background: "surface",
    padding: 6,
  });
});

test("a compound overrides a variant slot property", () => {
  expect(resolveStyles(styles, { tone: "solid", size: "md" }).base).toMatchObject({
    background: "foreground",
    color: "background",
    padding: 6,
    radius: 8,
  });
});

test("the runtime applier produces the same slot as the resolver", () => {
  const calls: unknown[][] = [];
  const el = new Proxy(
    {},
    {
      get:
        (_target, method) =>
        (...args: unknown[]) => {
          calls.push([method, ...args]);
          return el;
        },
    },
  ) as never;
  applyStyle(el, resolveStyles(styles, { tone: "soft", size: "sm" }).base, theme);
  expect(calls.filter(([method]) => method === "bg")).toEqual([["bg", "#333"]]);
  expect(calls.filter(([method]) => method === "p")).toEqual([["p", 2]]);
  expect(calls.some(([method]) => method === "rounded_full")).toBe(false);
});

test("an empty selection falls back to the defaults", () => {
  expect(resolveStyles(styles, {})).toEqual(
    resolveStyles(styles, { tone: undefined, size: undefined }),
  );
});
