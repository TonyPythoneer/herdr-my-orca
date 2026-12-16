import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  FooterSegmentFit,
  footerControlHover,
} from "@/app/components/footer/status-bar/footer-segment-fit";
import { MAIN_LAYOUT } from "@/settings/layouts/main";
import { handler, resetHost, treeOf, world } from "@/test/app/components/footer/status-bar/host";

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit(),
);
vi.mock("@/test/stubs/gpui-base.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiBase(),
);
vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr(),
);

const SLOT = "bottom-ports";
const FIT_ID = `bottom-status-bar--segment-fit-${SLOT}`;
const resizes = () => world.runs.filter(([command]) => command === "layout.resize");
const slotResizes = () => resizes().filter(([, args]) => (args as { id?: string }).id === SLOT);

const layoutWith = (hidden: string[]) => ({
  id: "root",
  children: [
    "bottom-keep-awake",
    "bottom-resource-manager",
    "bottom-ports",
    "bottom-floating-workspace",
  ].map((id) => ({ id, hidden: hidden.includes(id) })),
});

test.for([
  { zoom: undefined, measured: [40], expected: [40] },
  { zoom: 1.5, measured: [60], expected: [40] },
  { zoom: 1, measured: [40.2], expected: [41] },
  { zoom: 1, measured: [40, 40, 52], expected: [40, 52] },
] as const)(
  "sizes the slot to its measured content at zoom $zoom",
  ({ zoom, measured, expected }) => {
    resetHost({ settings: zoom === undefined ? {} : { zoom }, layout: layoutWith([]) });
    new FooterSegmentFit(SLOT).render(recordedElement("content") as never);
    const onSize = handler("on_size_change", FIT_ID);
    for (const width of measured) onSize?.({ width, height: 24 } as never, {} as never);
    assert.deepEqual(
      slotResizes(),
      expected.map((px) => ["layout.resize", { id: SLOT, px }]),
    );
  },
);

test.for([
  ["bottom-keep-awake", [], 0, 0],
  ["bottom-ports", [], 12, 0],
  ["bottom-floating-workspace", [], 12, 12],

  ["bottom-ports", ["bottom-keep-awake", "bottom-resource-manager"], 0, 0],
  [
    "bottom-floating-workspace",
    ["bottom-keep-awake", "bottom-resource-manager", "bottom-ports"],
    0,
    12,
  ],
  ["bottom-navigation", [], 0, 12],
] as const)(
  "%s with %j hidden pads %i inward and %i at the edge",
  ([slot, hidden, inward, edge]) => {
    resetHost({ layout: layoutWith([...hidden]) });
    const tree = treeOf(new FooterSegmentFit(slot).render(recordedElement("content") as never));
    const left = slot === "bottom-navigation" ? edge : inward;
    const right = slot === "bottom-navigation" ? inward : edge;
    for (const call of [
      `["pl",[${left}]]`,
      `["pr",[${right}]]`,
      '["flex_none",[]]',
      '["border_t",[1]]',
    ])
      assert.ok(tree.includes(call), call);
  },
);

test("the segment frame root stretches to the bar and centers content by construction", () => {
  resetHost({ layout: layoutWith([]) });
  for (const content of [recordedElement("content") as never, null]) {
    const tree = treeOf(new FooterSegmentFit(SLOT).render(content));
    assert.ok(
      tree.startsWith('{"n":"h_flex","a":[],"c":[["size_full",[]],["items_center",[]],'),
      tree.slice(0, 120),
    );
  }
});

test.for([
  ["bottom-ports", [], 1],
  ["bottom-ports", ["bottom-floating-workspace"], 12],
  ["bottom-floating-workspace", [], 12],
] as const)("empty %s with %j hidden stays shown at %i px", ([slot, hidden, px]) => {
  resetHost({ layout: layoutWith([...hidden]) });
  const fit = new FooterSegmentFit(slot);
  fit.render(null);
  fit.render(null);
  assert.deepEqual(
    resizes().filter(([, args]) => (args as { id?: string }).id === slot),
    [["layout.resize", { id: slot, px }]],
  );
  assert.ok(!world.runs.some(([command]) => command === "layout.hide"));
});

test("the footer lays out the left region, the usage area, then the right region", () => {
  const footer = (
    MAIN_LAYOUT.children as readonly {
      id: string;
      children?: { id: string; children?: { id: string }[] }[];
    }[]
  ).find((node) => node.id === "footer");
  assert.deepEqual(
    footer?.children?.map((node) => node.id),
    ["left-region", "right-region"],
  );
  assert.deepEqual(
    footer?.children?.find((node) => node.id === "left-region")?.children?.map((node) => node.id),
    ["bottom-navigation", "bottom-status-bar"],
  );
  assert.deepEqual(
    footer?.children?.find((node) => node.id === "right-region")?.children?.map((node) => node.id),
    ["bottom-keep-awake", "bottom-resource-manager", "bottom-ports", "bottom-floating-workspace"],
  );
});

test.for([
  ["#404040", "#404040b3"],
  ["#f0f0f0", "#f0f0f0b3"],
] as const)(
  "footer hover uses the %s hover tone at 70%%, not the blue accent",
  ([hover, expected]) => {
    resetHost({ theme: { ...world.theme, hover, accent: "#3b82f6", foreground: "#fafafa" } });
    const tree = treeOf(footerControlHover(recordedElement("control") as never, hover, "#fafafa"));
    assert.ok(tree.includes(`["bg",["${expected}"]]`));
    assert.ok(!tree.includes("#3b82f6"));
  },
);
