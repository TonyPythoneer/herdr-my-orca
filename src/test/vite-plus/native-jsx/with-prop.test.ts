import { describe, expect, test } from "vite-plus/test";

import { withProp } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/runtime";

describe("withProp", () => {
  test.each([
    { name: "skips undefined", value: undefined, calls: [] },
    { name: "passes a scalar as one argument", value: 3, calls: [[3]] },
    {
      name: "spreads an array into arguments",
      value: ["left", { duration: 1 }],
      calls: [["left", { duration: 1 }]],
    },
  ])("$name", ({ value, calls }) => {
    const seen: unknown[][] = [];
    const el = { transition: (...args: unknown[]) => (seen.push(args), el) };
    withProp(el, "transition", value);
    expect(seen).toEqual(calls);
  });
});
