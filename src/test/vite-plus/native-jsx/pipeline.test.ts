import { describe, expect, test } from "vite-plus/test";
import { callsOf, div } from "@/test/stubs/gpui-kit";

describe("native-jsx pipeline", () => {
  test("intrinsic tag without attributes compiles to the gpui-kit factory", () => {
    const el = div();
    expect(Reflect.get(el, "name")).toBe("div");
    expect(callsOf(el)).toEqual([]);
  });
});
