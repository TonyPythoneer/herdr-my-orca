import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { div } from "@/test/stubs/gpui-kit";
import {
  agentConfigRuntime,
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import OSelectMenu from "@/app/components/OSelectMenu.herdr";
import OSelectMenuTrigger from "@/app/components/OSelectMenuTrigger.herdr";
import { selectionScrollArea } from "@/app/components/select-menu";
import { renderMenuItem } from "@/app/components/dropdown-menu";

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

type Node = { n: string; a: unknown[]; c: [string, unknown[]][] };

function plainNode(value: unknown): Node | undefined {
  if (!value || typeof value !== "object") return undefined;
  const node = (value as { __node?: Node }).__node ?? (value as Node);
  return node && typeof node === "object" && "c" in node && Array.isArray(node.c)
    ? node
    : undefined;
}

function callsNamed(value: unknown, name: string): unknown[][] {
  const node = plainNode(value);
  return node ? node.c.filter(([method]) => method === name).map(([, args]) => args) : [];
}

function nodeOf(value: unknown): Node {
  return plainNode(value) as Node;
}

function childNodes(value: unknown, method = "children"): Node[] {
  return callsNamed(value, method).flatMap(([rows]) =>
    Array.isArray(rows) ? (rows as Node[]) : [],
  );
}

function hoverBackground(value: unknown): unknown {
  const hover = callsNamed(value, "hover")[0] as Node | undefined;
  return hover?.c.find(([method]) => method === "bg")?.[1];
}

beforeEach(() => {
  setAgentConfigRuntime({ key: "select-menu", argv: [] });
  vi.stubGlobal("__herdrTheme", () => theme);
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
});

describe("selection list item equivalence", () => {
  it("builds list rows with stable ids, configured horizontal margin, and hover styling", () => {
    const item = renderMenuItem({ id: "provider--codex", label: "Codex" }, 0, {
      boxMarginXPx: 4,
    });
    expect(callsNamed(item, "id")[0]).toEqual(["provider--codex"]);
    expect(callsNamed(item, "mx")[0]).toEqual([4]);
    expect(callsNamed(item, "cursor_pointer")).toHaveLength(1);
    expect(callsNamed(item, "accessibility_label")).toHaveLength(0);
    expect(hoverBackground(item)).toEqual([theme.hover]);
  });

  it("keeps px, justify, opacity and accessibility variants in old order", () => {
    const item = renderMenuItem({ id: "b", label: "B", accessibilityName: "B" }, 0, {
      boxMarginXPx: 0,
      boxPaddingXPx: 6,
      boxPaddingLeftPx: 8,
      boxPaddingRightPx: 2,
      boxGapPx: 4,
      boxJustifyStart: true,
      boxOpacity: 0.5,
      boxFlexNone: true,
      boxWidthFull: true,
    });
    const methods = nodeOf(item).c.map(([name]) => name);
    expect(methods).toEqual([
      "id",
      "w_full",
      "h",
      "mx",
      "px",
      "pl",
      "pr",
      "gap",
      "items_center",
      "justify_start",
      "rounded",
      "text_size",
      "flex_none",
      "opacity",
      "accessibility_label",
      "cursor_pointer",
      "hover",
      "children",
    ]);
    expect(callsNamed(item, "accessibility_label")[0]).toEqual(["B"]);
  });
});

describe("selection scroll area equivalence", () => {
  it("renders short lists without a scroll viewport and fixed lists with the requested id", () => {
    const rows = [div(), div()];
    const natural = selectionScrollArea("select-natural", rows as never);
    const fixed = selectionScrollArea("select-fixed", rows as never, true);
    expect(callsNamed(natural, "w_full")).toHaveLength(1);
    expect(childNodes(natural)).toHaveLength(rows.length);
    expect(callsNamed(natural, "on_scroll_wheel")).toHaveLength(0);
    expect(callsNamed(fixed, "h")[0]).toEqual([175]);
    const fixedContent = callsNamed(fixed, "child")[0]?.[0];
    expect(childNodes(fixedContent)).toHaveLength(rows.length);
  });

  it("uses an isolated scroll viewport and scrollbar when the rows overflow", () => {
    const rows = Array.from({ length: 6 }, () => div());
    const area = selectionScrollArea("select-overflow", rows as never);
    const nested = callsNamed(area, "child").map(([value]) => value as Node);
    expect(callsNamed(area, "on_scroll_wheel")).toHaveLength(1);
    expect(nested).toHaveLength(2);
    expect(callsNamed(nested[0], "id")[0]).toEqual(["select-overflow"]);
    expect(callsNamed(nested[0], "overflow_y_scroll")).toHaveLength(1);
    expect(nested[1].n).toBe("Scrollbar.vertical");
    expect(nested[1].a).toEqual(["select-overflow"]);
  });
});

describe("OSelectMenu", () => {
  it("selects the current option and forwards its stable value through an independent click handler", () => {
    const picked: { value: string; context: unknown }[] = [];
    const list = OSelectMenu({
      id: "models-scroll",
      label: "Model",
      items: [
        { id: "model--alpha", label: "Alpha", value: "alpha" },
        { id: "model--beta", label: "Beta", value: "beta" },
      ],
      value: "beta",
      onUpdateValue: (value, context) => picked.push({ value, context }),
    });
    const rows = childNodes(list);
    const event = Object.freeze({ type: "click" });
    const context = Object.freeze({});
    const handlers = (agentConfigRuntime()?.handlers ?? []).filter(([name]) => name === "on_click");
    expect(rows).toHaveLength(2);
    expect(callsNamed(rows[0], "id")[0]).toEqual(["model--alpha"]);
    expect(callsNamed(rows[1], "id")[0]).toEqual(["model--beta"]);
    expect(childNodes(rows[0])).toHaveLength(1);
    expect(JSON.stringify(rows[1])).toContain("✓");
    expect(handlers).toHaveLength(2);
    expect(handlers[0][1]).not.toBe(handlers[1][1]);
    handlers[0][1](event, context);
    handlers[1][1](event, context);
    expect(picked).toEqual([
      { value: "alpha", context },
      { value: "beta", context },
    ]);
  });

  it("uses open-state border colors and keeps disabled triggers inert", () => {
    const trigger = OSelectMenuTrigger({
      id: "model-select",
      label: "Model",
      value: "Alpha",
      open: true,
      onToggle: () => undefined,
    });
    const selectedValue = div().id("selected-value");
    const disabled = OSelectMenuTrigger({
      id: "model-select-disabled",
      label: "Model",
      value: "Alpha",
      valueEl: selectedValue as never,
      open: false,
      disabled: true,
      onToggle: () => undefined,
    });
    const content = callsNamed(disabled, "child")[0]?.[0];
    expect(callsNamed(trigger, "border_color")[0]).toEqual([theme.ring]);
    expect(callsNamed(trigger, "on_click")).toHaveLength(1);
    expect(callsNamed(disabled, "border_color")[0]).toEqual([theme.input]);
    expect(callsNamed(disabled, "cursor_pointer")).toHaveLength(0);
    expect(callsNamed(disabled, "on_click")).toHaveLength(0);
    expect(JSON.stringify(nodeOf(disabled))).toContain("selected-value");
  });

  it("onSelect receives the original click event and cx", () => {
    const seen: unknown[] = [];
    OSelectMenu({
      id: "menu--main",
      label: "Main",
      items: [
        {
          id: "a--one",
          label: "One",
          value: "one",
          onSelect: (event, cx) => seen.push([event, cx]),
        },
      ],
      value: "one",
      onUpdateValue: () => undefined,
    });
    const handler = (agentConfigRuntime()?.handlers ?? []).find(
      ([name, , id]) => name === "on_click" && id === "a--one",
    );
    const event = Object.freeze({ type: "click" });
    const cx = Object.freeze({ marker: true });
    handler?.[1](event, cx);
    expect(seen).toEqual([[event, cx]]);
  });
});
