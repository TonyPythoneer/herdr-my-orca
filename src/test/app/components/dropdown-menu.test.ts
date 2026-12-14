import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const kit = await import("@/test/stubs/gpui-kit");
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    v_flex: () => recordedElement("v_flex"),
    h_flex: () => recordedElement("h_flex"),
    Popover: { new: (id: string) => recordedElement("Popover", id) },
    Scrollbar: { vertical: (id: string) => recordedElement("Scrollbar.vertical", id) },
    _kit: kit,
  };
});
import { div } from "@/test/stubs/gpui-kit";
import ODropdownMenu from "@/app/components/ODropdownMenu.herdr";
import type { MenuItem } from "@/app/components/dropdown-menu";
import {
  agentConfigRuntime,
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";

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
  border: "#aaaaaa",
  blocked: "#ff0000",
} as const;

function nodeOf(value: unknown): { n: string; a: unknown[]; c: [string, unknown[]][] } {
  return (value as { __node: never }).__node;
}

function textOf(value: unknown): string {
  return JSON.stringify(nodeOf(value));
}

beforeEach(() => {
  setAgentConfigRuntime({ key: "dropdown-menu", argv: [] });
  vi.stubGlobal("__herdrTheme", () => theme);
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
});

function trigger(): never {
  return { __node: { n: "trigger", a: [], c: [] } } as never;
}

describe("ODropdownMenu", () => {
  it("renders groups with separators between non-empty groups", () => {
    const items: MenuItem[][] = [
      [{ id: "a--one", label: "One" }],
      [{ id: "a--two", label: "Two" }],
    ];
    const menu = ODropdownMenu({
      id: "menu--main",
      label: "Main",
      items,
      open: true,
      onUpdateOpen: () => undefined,
      trigger: trigger(),
    });
    const text = textOf(menu);
    expect(text).toContain('"h",[1]]');
    expect((text.match(/"h",\[1\]/g) ?? []).length).toBe(1);
    expect(text).toContain("a--one");
    expect(text).toContain("a--two");
  });

  it("renders no separators for empty groups", () => {
    const menu = ODropdownMenu({
      id: "menu--main",
      label: "Main",
      items: [[], [{ id: "a--one", label: "One" }], []],
      open: true,
      onUpdateOpen: () => undefined,
      trigger: trigger(),
    });
    const text = textOf(menu);
    expect((text.match(/"h",\[1\]/g) ?? []).length).toBe(0);
    expect(text).toContain("a--one");
  });

  it("renders the empty slot when all groups are empty", () => {
    const menu = ODropdownMenu({
      id: "menu--main",
      label: "Main",
      items: [[], []],
      open: true,
      onUpdateOpen: () => undefined,
      trigger: trigger(),
      slots: { empty: () => div().child("Nothing here") },
    });
    expect(textOf(menu)).toContain("Nothing here");
  });
});

describe("ODropdownMenu item behavior", () => {
  it("disabled item ignores click and keyboard", () => {
    const picked: unknown[] = [];
    const menu = ODropdownMenu({
      id: "menu--main",
      label: "Main",
      items: [{ id: "a--one", label: "One", disabled: true, onSelect: () => picked.push(1) }],
      open: true,
      onUpdateOpen: () => undefined,
      trigger: trigger(),
    });
    const handlers = (agentConfigRuntime()?.handlers ?? []).filter(
      ([name, , id]) => name === "on_click" && id === "a--one",
    );
    expect(handlers).toHaveLength(0);
    expect(textOf(menu)).not.toContain("on_key_down");
    expect(picked).toEqual([]);
  });

  it("item slot overrides by item.slot name", () => {
    const menu = ODropdownMenu({
      id: "menu--main",
      label: "Main",
      items: [{ id: "a--one", label: "One", slot: "special" }],
      open: true,
      onUpdateOpen: () => undefined,
      trigger: trigger(),
      slots: { special: () => div().child("Custom row") },
    });
    expect(textOf(menu)).toContain("Custom row");
  });

  it("onSelect receives the original click event and cx", () => {
    const seen: unknown[] = [];
    const menu = ODropdownMenu({
      id: "menu--main",
      label: "Main",
      items: [
        {
          id: "a--one",
          label: "One",
          onSelect: (event, cx) => seen.push([event, cx]),
        },
      ],
      open: true,
      onUpdateOpen: () => undefined,
      trigger: trigger(),
    });
    void menu;
    const handler = (agentConfigRuntime()?.handlers ?? []).find(
      ([name, , id]) => name === "on_click" && id === "a--one",
    );
    expect(handler).toBeTruthy();
    const event = Object.freeze({ type: "click" });
    const cx = Object.freeze({ marker: true });
    handler?.[1](event, cx);
    expect(seen).toEqual([[event, cx]]);
  });
});
