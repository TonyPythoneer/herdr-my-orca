import { afterEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { NativeElement } from "@/test/stubs/gpui-kit";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { recordedElement } from "@/test/stubs/gpui-recording";
import { HoverTooltipArrow, hoverTooltip } from "@/app/components/hover-tooltip";

const host = vi.hoisted(() => ({ dark: true, zoom: 1, platform: "macos" }));
vi.mock("@/test/stubs/herdr.ts", () => ({
  settings: () => ({ zoom: host.zoom }),
  theme: () => ({
    is_dark: host.dark,
    surface: "#171717",
    foreground: "#f0f0f0",
    border: "#222222",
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

test("uses Orca timing, top placement and palette", () => {
  setup();
  const card = node(
    hoverTooltip(recordedElement("trigger") as unknown as NativeElement, "Refresh usage data"),
  );
  assert.equal(card.n, "HoverCard");
  assert.deepEqual(arg(card, "anchor"), "bottom_center");
  assert.deepEqual(arg(card, "open_delay"), 600);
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
      { side: "bottom", offset: 4, maxWidth: 240, align: "end" },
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
      {
        shortcut: "ctrl-alt-a",
      },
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
    assert.equal(arg(node(hoverTooltip(trigger, "label", { align })), "anchor"), expected);
  }
  assert.equal(
    arg(node(hoverTooltip(trigger, "label", { side: "bottom" })), "anchor"),
    "top_center",
  );
  for (const maxWidth of [200, 240, 320]) {
    assert.deepEqual(
      calls(node(arg(node(hoverTooltip(trigger, "label", { maxWidth })), "content")), "max_w"),
      [[maxWidth]],
    );
  }
  clearAgentConfigRuntime();
});

test("uses the light inverted palette and can remain closed with its popover", () => {
  setup();
  host.dark = false;
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const box = node(arg(node(hoverTooltip(trigger, "label")), "content"));
  assert.deepEqual(calls(box, "bg"), [["#0a0a0a"]]);
  assert.deepEqual(calls(box, "text_color"), [["#ffffff"]]);
  const closed = node(arg(node(hoverTooltip(trigger, "label", { open: false })), "content"));
  assert.equal(closed.n, "div");
  assert.equal(closed.c.length, 0);
  clearAgentConfigRuntime();
});

test("repeated tooltips keep the hover delay and receive distinct surface-scoped ids", () => {
  setup();
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const first = node(hoverTooltip(trigger, "first"));
  const repeated = node(hoverTooltip(trigger, "repeated"));
  assert.deepEqual(arg(first, "open_delay"), 600);
  assert.deepEqual(arg(repeated, "open_delay"), 600);
  assert.notEqual(first.a[0], repeated.a[0]);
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
  const card = node(hoverTooltip(trigger, "Ports", { side: row.side, arrow: true }));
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
    const card = node(hoverTooltip(trigger, "Codex", { side: "right", arrow: true }));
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
    const plain = node(arg(node(hoverTooltip(trigger, "Codex", { side: "right" })), "content"));
    assert.equal(arg(plain, "ml"), 6);
  },
);

test("a suppressed arrowed tooltip renders empty content without painting", () => {
  setup();
  const paintPath = vi.fn();
  vi.stubGlobal("window", { paint_path: paintPath });
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const popup = node(
    arg(node(hoverTooltip(trigger, "Ports", { arrow: true, open: false })), "content"),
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

test("paints the native surface palette when asked", () => {
  setup();
  const trigger = recordedElement("trigger") as unknown as NativeElement;
  const box = node(
    arg(node(hoverTooltip(trigger, "Keep computer awake: On", { surface: true })), "content"),
  );
  assert.deepEqual(calls(box, "bg"), [["#171717"]]);
  assert.deepEqual(calls(box, "text_color"), [["#f0f0f0"]]);
  assert.deepEqual(calls(box, "border_color"), [["#222222"]]);
  clearAgentConfigRuntime();
});
