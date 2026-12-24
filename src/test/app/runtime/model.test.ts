import { describe, expect, it, vi } from "vite-plus/test";
import { InputState } from "@/test/stubs/gpui-base";
import { defineModel, defineTextareaModel } from "@/app/runtime/model";

function emit(state: unknown, event: "change" | "submit" | "focus" | "blur"): void {
  (state as { emit(name: string): void }).emit(event);
}

describe("defineModel", () => {
  it("change calls onUpdateValue then notify", () => {
    const order: string[] = [];
    const model = defineModel({
      value: "",
      onUpdateValue: (value) => order.push(`update:${value}`),
    });
    (model.state as unknown as InstanceType<typeof InputState>).on("change", () =>
      order.push("second"),
    );
    model.state && emit(model.state, "change");
    expect(order).toEqual(["update:", "second"]);
  });

  it("submit calls onSubmit with the current value", () => {
    const seen: string[] = [];
    const model = defineModel({ value: "abc", onSubmit: (value) => seen.push(value) });
    emit(model.state, "submit");
    expect(seen).toEqual(["abc"]);
  });

  it("focus and blur update focused() and notify", () => {
    const model = defineModel({ onFocus: () => undefined, onBlur: () => undefined });
    expect(model.focused()).toBe(false);
    emit(model.state, "focus");
    expect(model.focused()).toBe(true);
    emit(model.state, "blur");
    expect(model.focused()).toBe(false);
  });

  it("set replaces the value", () => {
    const model = defineModel({ value: "a" });
    model.set("b");
    expect(model.value()).toBe("b");
  });

  it.each([
    ["input", defineModel],
    ["textarea", defineTextareaModel],
  ])("a released %s keeps its last value and never touches the host again", (_name, define) => {
    const model = define({ value: "draft" });
    expect(model.release()).toBe(true);
    expect(model.value()).toBe("draft");
    model.set("late");
    model.focus();
    expect(model.value()).toBe("late");
    expect(model.release()).toBe(false);
  });
});

describe("defineTextareaModel", () => {
  it("change calls onUpdateValue with the new value", () => {
    const seen: string[] = [];
    const model = defineTextareaModel({ value: "x", rows: 3, onUpdateValue: (v) => seen.push(v) });
    emit(model.state, "change");
    expect(seen).toEqual(["x"]);
    expect(model.state).toBeTruthy();
  });
});
