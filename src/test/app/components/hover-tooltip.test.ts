import { afterEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { NativeElement } from "@/test/stubs/gpui-kit";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { recordedElement } from "@/test/stubs/gpui-recording";
import PortsIconButton from "@/app/components/footer/ports/PortsIconButton.herdr";
import { HoverTooltipArrow, hoverTooltip, tooltipBoxElement } from "@/app/components/hover-tooltip";

const host = vi.hoisted(() => ({ dark: true, zoom: 1, platform: "macos" }));
vi.mock("@/test/stubs/herdr.ts", () => ({
  settings: () => ({ zoom: host.zoom }),
  theme: () => ({
    is_dark: host.dark,
    surface: "#171717",
    foreground: "#f0f0f0",
    border: "#222222",
    muted: "#888888",
  }),
  window: () => ({ platform: host.platform }),
}));
vi.mock("@/test/stubs/gpui-kit.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/test/stubs/gpui-kit")>()),
  PathBuilder: { fill: () => ({ add_polygon: (points: unknown) => ({ build: () => points }) }) },
}));

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };
const node = (value: unknown): Rec => (value as { __node?: Rec }).__node ?? (value as Rec);
const calls = (value: Rec, name: string): unknown[][] =>
  value.c.filter(([call]) => call === name).map(([, args]) => args);
const arg = (value: Rec, name: string): unknown => calls(value, name)[0]?.[0];

function setup() {
  setAgentConfigRuntime({ key: "hover-tooltip", argv: [] });
  host.dark = true;
  host.zoom = 1;
}

afterEach(() => {
  clearAgentConfigRuntime();
  vi.unstubAllGlobals();
});

test("opens and closes instantly, with top placement and palette", () => {
  setup();
  const card = node(
    hoverTooltip(recordedElement("trigger") as unknown as NativeElement, "Refresh usage data", {
      id: "tip",
    }),
  );
  assert.equal(card.n, "HoverCard");
  assert.deepEqual(arg(card, "anchor"), "bottom_center");
  assert.deepEqual(arg(card, "open_delay"), 0);
  assert.deepEqual(arg(card, "close_delay"), 0);
  const box = node(arg(card, "content"));
  assert.deepEqual(calls(box, "bg"), [["#f0f0f0"]]);
  assert.deepEqual(calls(box, "text_color"), [["#0a0a0a"]]);
  clearAgentConfigRuntime();
});

test("preserves multiline content and emphasized lines with options", () => {
  setup();
  const card = node(
    hoverTooltip(
      recordedElement("trigger") as unknown as NativeElement,
      [{ text: "Update available", emphasis: true }, { text: "Restart to finish" }],
      { id: "tip", side: "bottom", offset: 4, maxWidth: 240, align: "end" },
    ),
  );
  assert.equal(arg(card, "anchor"), "top_right");
  const box = node(arg(card, "content"));
  assert.deepEqual(calls(box, "mt"), [[4]]);
  assert.deepEqual(calls(box, "max_w"), [[240]]);
  const children = calls(box, "children")[0][0] as Rec[];
  assert.deepEqual(calls(children[0], "child"), [["Update available"]]);
  assert.deepEqual(calls(children[0], "font_semibold"), [[]]);
  assert.deepEqual(calls(children[1], "child"), [["Restart to finish"]]);
  assert.deepEqual(calls(children[1], "font_semibold"), []);
  clearAgentConfigRuntime();
});

test.for([
  ["macos", ["⌃", "⌥", "A"]],
  ["linux", ["Ctrl", "Alt", "A"]],
] as const)("shortcut on %s renders key caps after the text", ([platform, expected]) => {
  setup();
  host.platform = platform;
  const card = node(
    hoverTooltip(
      recordedElement("trigger") as unknown as NativeElement,
      "Show Floating Workspace",
      { id: "tip", shortcut: "ctrl-alt-a" },
    ),
  );
  const row = calls(node(arg(card, "content")), "child")[0][0] as Rec;
  const [text, caps] = calls(row, "child").map(([el]) => node(el));
  const label = (calls(text, "children")[0][0] as Rec[])[0];
  assert.deepEqual(calls(label, "child"), [["Show Floating Workspace"]]);
  const keys = calls(caps, "children")[0][0] as Rec[];
  assert.deepEqual(
    keys.map((key) => arg(key, "child")),
    expected,
  );
  host.platform = "macos";
});

test("supports each alignment, bottom placement, and all requested widths", () => {
  setup();
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  for (const [align, expected] of [
    ["start", "bottom_left"],
    ["center", "bottom_center"],
    ["end", "bottom_right"],
  ] as const) {
    assert.equal(
      arg(node(hoverTooltip(trigger, "label", { id: "tip", align })), "anchor"),
      expected,
    );
  }
  assert.equal(
    arg(node(hoverTooltip(trigger, "label", { id: "tip", side: "bottom" })), "anchor"),
    "top_center",
  );
  for (const maxWidth of [200, 240, 320]) {
    assert.deepEqual(
      calls(
        node(arg(node(hoverTooltip(trigger, "label", { id: "tip", maxWidth })), "content")),
        "max_w",
      ),
      [[maxWidth]],
    );
  }
  clearAgentConfigRuntime();
});

test("uses the light inverted palette and can remain closed with its popover", () => {
  setup();
  host.dark = false;
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const box = node(arg(node(hoverTooltip(trigger, "label", { id: "tip" })), "content"));
  assert.deepEqual(calls(box, "bg"), [["#0a0a0a"]]);
  assert.deepEqual(calls(box, "text_color"), [["#ffffff"]]);
  const closed = node(
    arg(node(hoverTooltip(trigger, "label", { id: "tip", open: false })), "content"),
  );
  assert.equal(closed.n, "div");
  assert.equal(closed.c.length, 0);
  clearAgentConfigRuntime();
});

test("port action tooltips keep their id across renders and differ between rows", () => {
  setup();
  const tooltipId = (id: string) =>
    node(PortsIconButton({ id, icon: "copy", label: "Copy", onActivate: () => undefined })).a[0];
  assert.equal(tooltipId("copy-1"), tooltipId("copy-1"));
  assert.notEqual(tooltipId("copy-1"), tooltipId("copy-2"));
  clearAgentConfigRuntime();
});

test.for([
  {
    side: "top",
    dark: true,
    anchor: "bottom_center",
    margin: "mb",
    arrowIndex: 1,
    base: "0%",
    tip: "100%",
    color: "#f0f0f0",
  },
  {
    side: "bottom",
    dark: false,
    anchor: "top_center",
    margin: "mt",
    arrowIndex: 0,
    base: "100%",
    tip: "0%",
    color: "#0a0a0a",
  },
] as const)("points the themed arrow back to the trigger on the $side side", (row) => {
  setup();
  host.dark = row.dark;
  vi.stubGlobal("window", {
    paint_path: (points: unknown, color: unknown) => recordedElement("path", points, color),
  });
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const card = node(hoverTooltip(trigger, "Ports", { id: "tip", side: row.side, arrow: true }));
  assert.equal(arg(card, "anchor"), row.anchor);
  const popup = node(arg(card, "content"));
  assert.equal(arg(popup, row.margin), 6);
  const children = calls(popup, "child");
  const arrowRow = node(children[row.arrowIndex][0]);
  const arrow = node(arg(arrowRow, "child"));
  const box = node(children[1 - row.arrowIndex][0]);
  assert.deepEqual(arrow.a, [
    [
      ["0%", row.base],
      ["100%", row.base],
      ["50%", row.tip],
    ],
    row.color,
  ]);
  assert.equal(arg(box, "bg"), row.color);
  assert.deepEqual(calls(arrowRow, "justify_center"), [[]]);
});

test.for([
  { dark: true, color: "#f0f0f0" },
  { dark: false, color: "#0a0a0a" },
] as const)(
  "a right-side tooltip sits after the trigger with a left-pointing $color arrow",
  (row) => {
    setup();
    host.dark = row.dark;
    vi.stubGlobal("window", {
      paint_path: (points: unknown, color: unknown) => recordedElement("path", points, color),
    });
    const trigger = recordedElement("trigger") as unknown as NativeElement;
    const card = node(hoverTooltip(trigger, "Codex", { id: "tip", side: "right", arrow: true }));
    assert.equal(arg(card, "anchor"), "left_center");
    const popup = node(arg(card, "content"));
    assert.equal(popup.n, "h_flex");
    assert.equal(arg(popup, "ml"), 6);
    assert.deepEqual(calls(popup, "items_center"), [[]]);
    const [arrowColumn, box] = calls(popup, "child").map(([el]) => node(el));
    const arrow = node(arg(arrowColumn, "child"));
    assert.deepEqual(arrow.a, [
      [
        ["100%", "0%"],
        ["100%", "100%"],
        ["0%", "50%"],
      ],
      row.color,
    ]);
    assert.deepEqual([arg(arrow, "w"), arg(arrow, "h")], [5, 10]);
    assert.equal(arg(box, "bg"), row.color);
    const plain = node(
      arg(node(hoverTooltip(trigger, "Codex", { id: "tip", side: "right" })), "content"),
    );
    assert.equal(arg(plain, "ml"), 6);
  },
);

test.for([
  { dark: true, color: "#f0f0f0" },
  { dark: false, color: "#0a0a0a" },
] as const)(
  "a left-side tooltip sits before the trigger with a right-pointing $color arrow",
  (row) => {
    setup();
    host.dark = row.dark;
    vi.stubGlobal("window", {
      paint_path: (points: unknown, color: unknown) => recordedElement("path", points, color),
    });
    const trigger = recordedElement("trigger") as unknown as NativeElement;
    const card = node(hoverTooltip(trigger, "Codex", { id: "tip", side: "left", arrow: true }));
    assert.equal(arg(card, "anchor"), "right_center");
    const popup = node(arg(card, "content"));
    assert.equal(popup.n, "h_flex");
    assert.equal(arg(popup, "mr"), 6);
    assert.deepEqual(calls(popup, "items_center"), [[]]);
    const [box, arrowColumn] = calls(popup, "child").map(([el]) => node(el));
    const arrow = node(arg(arrowColumn, "child"));
    assert.deepEqual(arrow.a, [
      [
        ["0%", "0%"],
        ["0%", "100%"],
        ["100%", "50%"],
      ],
      row.color,
    ]);
    assert.deepEqual([arg(arrow, "w"), arg(arrow, "h")], [5, 10]);
    assert.equal(arg(box, "bg"), row.color);
    const plain = node(
      arg(node(hoverTooltip(trigger, "Codex", { id: "tip", side: "left" })), "content"),
    );
    assert.equal(arg(plain, "mr"), 6);
  },
);

test("a suppressed arrowed tooltip renders empty content without painting", () => {
  setup();
  const paintPath = vi.fn();
  vi.stubGlobal("window", { paint_path: paintPath });
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const popup = node(
    arg(node(hoverTooltip(trigger, "Ports", { id: "tip", arrow: true, open: false })), "content"),
  );
  assert.equal(popup.n, "div");
  assert.equal(popup.c.length, 0);
  assert.equal(paintPath.mock.calls.length, 0);
});

test.for([
  { x: 120, zoom: 1, align: "center", popupLeft: 40, tip: "45%" },
  { x: 12, zoom: 1, align: "center", popupLeft: 8, tip: "7%" },
  { x: 260, zoom: 1, align: "center", popupLeft: 92, tip: "89%" },
  { x: 260, zoom: 2, align: "center", popupLeft: 92, tip: "94%" },
  { x: 72, zoom: 1, align: "start", popupLeft: 72, tip: "5%" },
  { x: 260, zoom: 1, align: "end", popupLeft: 92, tip: "89%" },
] as const)(
  "keeps the arrow on the trigger at x=$x with $align alignment and zoom $zoom",
  (row) => {
    setup();
    host.zoom = row.zoom;
    vi.stubGlobal("window", {
      paint_path: (points: unknown, color: unknown) => recordedElement("path", points, color),
      viewport_size: () => ({ width: 300, height: 200 }),
    });
    const state = new HoverTooltipArrow();
    state.trigger = { x: row.x, width: 40 };
    state.targetCenterX = row.x + 10 * row.zoom;
    state.popupWidth = 200;
    const trigger = recordedElement("trigger") as unknown as NativeElement;
    const card = node(
      hoverTooltip(trigger, "Ports", { arrow: state, id: "tracked", align: row.align }),
    );
    const arrowRow = node(calls(node(arg(card, "content")), "child")[1][0]);
    const arrow = node(arg(arrowRow, "child"));
    const points = arrow.a[0] as [string, string][];
    assert.deepEqual(points[2], [row.tip, "100%"]);
    assert.equal(row.popupLeft + Number.parseFloat(points[2][0]) * 2, row.x + 10 * row.zoom);
  },
);

test("pre-formatted shortcutCaps render as-is without double formatting", () => {
  setup();
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const card = node(
    hoverTooltip(trigger, "New Terminal", {
      id: "tip",
      shortcut: "ctrl-shift-t",
      shortcutCaps: ["⌘", "T"],
    }),
  );
  const row = calls(node(arg(card, "content")), "child")[0][0] as Rec;
  const [, caps] = calls(row, "child").map(([el]) => node(el));
  const keys = calls(caps, "children")[0][0] as Rec[];
  assert.deepEqual(
    keys.map((key) => arg(key, "child")),
    ["⌘", "T"],
  );
  clearAgentConfigRuntime();
});

test("custom surface colours, shadow, height and typography reach the box", () => {
  setup();
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const card = node(
    hoverTooltip(trigger, "New Terminal", {
      id: "tip",
      background: "#f4f4f5" as never,
      foreground: "#18181b" as never,
      borderColor: "#e4e4e7" as never,
      shadow: true,
      heightPx: 34,
      fontSizePx: 13,
      fontMedium: true,
      paddingXPx: 10,
      radiusPx: 8,
      shortcutCaps: ["⌘", "T"],
      keyBackground: "#a1a1aa" as never,
      keyForeground: "#18181b" as never,
      keySizePx: 20,
      keyTextSizePx: 12,
    }),
  );
  const box = node(arg(card, "content"));
  assert.deepEqual(calls(box, "bg"), [["#f4f4f5"]]);
  assert.deepEqual(calls(box, "text_color"), [["#18181b"]]);
  assert.deepEqual(calls(box, "border_color"), [["#e4e4e7"]]);
  assert.deepEqual(calls(box, "border_1"), [[]]);
  assert.deepEqual(calls(box, "shadow_md"), [[]]);
  assert.deepEqual(calls(box, "h"), [[34]]);
  assert.deepEqual(calls(box, "text_size"), [[13]]);
  assert.deepEqual(calls(box, "px"), [[10]]);
  assert.deepEqual(calls(box, "rounded"), [[8]]);
  const row = calls(box, "child")[0][0] as Rec;
  const [text, caps] = calls(row, "child").map(([el]) => node(el));
  const label = (calls(text, "children")[0][0] as Rec[])[0];
  assert.deepEqual(calls(label, "font_medium"), [[]]);
  const keys = calls(caps, "children")[0][0] as Rec[];
  assert.deepEqual(calls(keys[0], "bg"), [["#a1a1aa"]]);
  assert.deepEqual(calls(keys[0], "text_color"), [["#18181b"]]);
  assert.deepEqual(calls(keys[0], "size"), [[20]]);
  assert.deepEqual(calls(keys[0], "text_size"), [[12]]);
  clearAgentConfigRuntime();
});

test("a muted line paints with the theme muted colour", () => {
  setup();
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const card = node(
    hoverTooltip(trigger, [{ text: "Label" }, { text: "Hint", muted: true }], { id: "tip" }),
  );
  const box = node(arg(card, "content"));
  const rows = calls(box, "children")[0][0] as Rec[];
  assert.equal(rows.length, 2);
  assert.deepEqual(calls(rows[1], "child"), [["Hint"]]);
  assert.deepEqual(calls(rows[1], "text_color"), [["#888888"]]);
  assert.deepEqual(calls(rows[0], "text_color"), []);
  clearAgentConfigRuntime();
});

test("shared tooltip box element carries min height and surface options", () => {
  setup();
  const box = node(
    tooltipBoxElement("Loading", {
      background: "#f4f4f5" as never,
      foreground: "#18181b" as never,
      borderColor: "#e4e4e7" as never,
      shadow: true,
      paddingXPx: 10,
      paddingYPx: 4,
      radiusPx: 8,
      fontSizePx: 12,
      fontMedium: true,
      maxWidth: 260,
      minHeightPx: 30,
    }),
  );
  assert.deepEqual(calls(box, "min_h"), [[30]]);
  assert.deepEqual(calls(box, "justify_center"), [[]]);
  assert.deepEqual(calls(box, "bg"), [["#f4f4f5"]]);
  assert.deepEqual(calls(box, "max_w"), [[260]]);
  clearAgentConfigRuntime();
});

test("element content passes through as-is with placement and no delay", () => {
  setup();
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const content = recordedElement("card") as unknown as NativeElement;
  const card = node(
    hoverTooltip(trigger, content, {
      id: "element-card",
      side: "right",
    }),
  );
  assert.equal(arg(card, "anchor"), "left_center");
  assert.deepEqual(arg(card, "open_delay"), 0);
  assert.deepEqual(arg(card, "close_delay"), 0);
  assert.equal(node(arg(card, "content")), node(content));
  const closed = node(hoverTooltip(trigger, content, { id: "tip", open: false }));
  assert.notEqual(node(arg(closed, "content")), node(content));
  clearAgentConfigRuntime();
});

test("paints the native surface palette when asked", () => {
  setup();
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const box = node(
    arg(
      node(hoverTooltip(trigger, "Keep computer awake: On", { id: "tip", surface: true })),
      "content",
    ),
  );
  assert.deepEqual(calls(box, "bg"), [["#171717"]]);
  assert.deepEqual(calls(box, "text_color"), [["#f0f0f0"]]);
  assert.deepEqual(calls(box, "border_color"), [["#222222"]]);
  clearAgentConfigRuntime();
});
