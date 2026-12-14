import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import OInput from "@/app/components/OInput.herdr";
import OTextarea from "@/app/components/OTextarea.herdr";
import { defineModel, defineTextareaModel } from "@/app/runtime/model";
import {
  agentConfigRuntime,
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";

const theme = { blocked: "#ff0000", foreground: "#333333", input: "#555555" } as const;

beforeEach(() => {
  setAgentConfigRuntime({ key: "input", argv: [] });
  vi.stubGlobal("__herdrTheme", () => theme);
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
});

type Node = { n: string; a: unknown[]; c: [string, unknown[]][] };

function nodeOf(value: unknown): Node {
  return ((value as { __node?: Node }).__node ?? value) as Node;
}

function callsNamed(value: unknown, name: string): unknown[][] {
  const node = nodeOf(value);
  return node.c.filter(([method]) => method === name).map(([, args]) => args);
}

describe("OInput", () => {
  it("renders the model state with box properties in old order", () => {
    const model = defineModel({ placeholder: "Search" });
    const el = OInput({
      model,
      boxFlex1: true,
      boxMinWidthPx: 0,
      boxTextSizePx: 12,
      boxTextColor: theme.foreground,
    });
    expect(callsNamed(el, "flex_1")).toHaveLength(1);
    expect(callsNamed(el, "min_w")[0]).toEqual([0]);
    expect(callsNamed(el, "text_size")[0]).toEqual([12]);
    expect(callsNamed(el, "text_color")[0]).toEqual([theme.foreground]);
    expect(nodeOf(el).a).toHaveLength(1);
    void agentConfigRuntime;
  });

  it("color error draws the error border", () => {
    const model = defineModel({});
    const el = OInput({ model, color: "error" });
    expect(callsNamed(el, "border_color")[0]).toEqual([theme.blocked]);
    expect(callsNamed(el, "border_1")).toHaveLength(1);
  });

  it("OTextarea renders with w_full and text size", () => {
    const model = defineTextareaModel({ rows: 2 });
    const el = OTextarea({ model, boxWidthFull: true, boxTextSizePx: 11 });
    expect(callsNamed(el, "w_full")).toHaveLength(1);
    expect(callsNamed(el, "text_size")[0]).toEqual([11]);
  });
});
