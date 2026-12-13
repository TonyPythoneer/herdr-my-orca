import { afterEach, describe, expect, test } from "vite-plus/test";
import { appConfig } from "@/app/app.config";
import { applyStyle, defineStyles, resolveStyles } from "@/app/runtime/styles";
import type { NativeElement } from "gpui-kit";

const card = defineStyles("card", {
  slots: {
    root: { padding: 4, color: "muted", hover: { background: "hover", color: "muted" } },
    label: { fontSize: 12 },
  },
  variants: {
    size: {
      sm: { root: { padding: 2 } },
      md: { root: { padding: 6 } },
    },
    tone: {
      quiet: { root: { color: "dim" } },
      loud: { root: { color: "accent", hover: { background: "accent" } } },
    },
  },
  compoundVariants: [
    { size: "sm", tone: "loud", ui: { root: { background: "accent" } } },
    { size: "md", tone: "loud", ui: { label: { color: "accent" } } },
  ],
  defaultVariants: { size: "sm", tone: "quiet" },
});

afterEach(() => {
  appConfig.ui = {};
});

describe("resolveStyles", () => {
  test("uses default variants", () => {
    const resolved = resolveStyles(card, {});
    expect(resolved.root).toMatchObject({ padding: 2, color: "dim" });
  });

  test("selected variant overrides base slot", () => {
    expect(resolveStyles(card, { size: "md" }).root).not.toMatchObject({ padding: 2 });
    expect(resolveStyles(card, { size: "md" }).root).toMatchObject({ padding: 6 });
  });

  test("applies matching compound variants in order", () => {
    const resolved = resolveStyles(card, { size: "sm", tone: "loud" });
    expect(resolved.root).toMatchObject({ padding: 2, color: "accent", background: "accent" });
    expect(resolveStyles(card, { size: "md", tone: "loud" }).label).toMatchObject({
      color: "accent",
    });
  });

  test("app config replaces a component variant", () => {
    appConfig.ui.card = { variants: { size: { sm: { root: { padding: 99 } } } } };
    expect(resolveStyles(card, { size: "sm" }).root).toMatchObject({ padding: 99, color: "dim" });
  });

  test("ui override wins over variants and app config", () => {
    appConfig.ui.card = { variants: { size: { md: { root: { padding: 99 } } } } };
    expect(resolveStyles(card, { size: "md" }, { root: { padding: 1 } }).root).toMatchObject({
      padding: 1,
    });
  });

  test("merges hover one level deep", () => {
    const resolved = resolveStyles(card, { tone: "loud" });
    expect(resolved.root.hover).toEqual({ background: "accent", color: "muted" });
  });

  test("memoizes per selection", () => {
    const first = resolveStyles(card, { size: "sm", tone: "loud" });
    const second = resolveStyles(card, { tone: "loud", size: "sm" });
    expect(first).toBe(second);
  });

  test("does not memoize a resolved ui override", () => {
    const first = resolveStyles(card, { size: "sm" }, { root: { padding: 1 } });
    const second = resolveStyles(card, { size: "sm" }, { root: { padding: 1 } });
    expect(first).not.toBe(second);
    expect(first).toEqual(second);
  });
});

function recorder(): { proxy: NativeElement; calls: [string, unknown[]][] } {
  const calls: [string, unknown[]][] = [];
  const proxy = new Proxy(
    {},
    {
      get:
        (_target, key: string) =>
        (...args: unknown[]) => {
          calls.push([key, args]);
          return proxy;
        },
    },
  );
  return { proxy: proxy as unknown as NativeElement, calls };
}

describe("applyStyle", () => {
  test("calls methods in STYLE_PROPERTIES order", () => {
    const { proxy, calls } = recorder();
    applyStyle(proxy, { padding: 4, color: "muted", width: 10 }, { muted: "#111111" });
    expect(calls).toEqual([
      ["w", [10]],
      ["p", [4]],
      ["text_color", ["#111111"]],
    ]);
  });

  test("applies hover through the builder callback", () => {
    const { proxy, calls } = recorder();
    applyStyle(proxy, { hover: { background: "muted" } }, { muted: "#111111" });
    expect(calls.map(([name]) => name)).toEqual(["hover"]);
    const inner = recorder();
    (calls[0][1][0] as (node: NativeElement) => NativeElement)(inner.proxy);
    expect(inner.calls).toEqual([["bg", ["#111111"]]]);
  });

  test("throws for a method the element lacks", () => {
    expect(() => applyStyle({} as NativeElement, { width: 1 }, {})).toThrow(
      /width requires method w/,
    );
  });
});
