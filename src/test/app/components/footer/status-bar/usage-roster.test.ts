import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { recordedElement } from "@/test/stubs/gpui-recording";
import Status from "@/app/components/footer/status-bar/StatusBarButton.herdr";
import { UsagePopover } from "@/app/components/footer/status-bar/usage-popover";
import { BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY } from "@/settings/definitions/bottom-status-bar-state";
import {
  bucket,
  fakeCx,
  handler,
  reading,
  resetHost,
  treeOf,
  world,
} from "@/test/app/components/footer/status-bar/host";
import { agentConfigRuntime } from "@/test/support/agent-config-runtime";
import { USAGE_ROSTER_COPY } from "@/app/components/footer/status-bar/usage-roster-copy";
import { BOTTOM_STATUS_BAR__USAGE_CLUSTER_ID } from "@/settings/definitions/ui-ids/bottom-status-bar-ids";
import {
  USAGE_ROSTER__DISPLAY_USED_ID,
  USAGE_ROSTER__ANCHOR_ID,
  USAGE_ROSTER__POPOVER_ID,
  USAGE_ROSTER__LIST_ID,
  USAGE_ROSTER__PROVIDER_ROW_ID_PREFIX,
  USAGE_ROSTER__PROVIDER_DETAIL_TRIGGER_ID_PREFIX,
  USAGE_ROSTER__DETAIL_MEASUREMENT_ID_PREFIX,
  USAGE_ROSTER__REFRESH_BUTTON_ID,
  USAGE_ROSTER__DENSITY_DETAILED_ID,
  USAGE_ROSTER__DENSITY_COMPACT_ID,
} from "@/settings/definitions/ui-ids/usage-roster-ids";
import {
  BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY,
  BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY,
} from "@/settings/definitions/bottom-status-bar-state";

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit(),
);
vi.mock("@/test/stubs/gpui-base.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiBase(),
);
vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr(),
);

beforeEach(() => {
  vi.stubGlobal("window", { paint_path: () => recordedElement("tooltip-arrow") });
});
afterEach(() => vi.unstubAllGlobals());

test("the Used bar anchors the roster above the trigger and keeps the published snapshot", () => {
  resetHost();
  const readings = [
    reading({ provider: "claude", buckets: [bucket({ usedPercent: 25, label: "5h" })] }),
  ];
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = readings;
  const footer = new Status();
  const closed = treeOf(footer.render());
  assert.ok(closed.includes(BOTTOM_STATUS_BAR__USAGE_CLUSTER_ID));
  assert.match(closed, /\["anchor",\["bottom_left"\]\]/);
  assert.doesNotMatch(closed, /usage-roster--popover/);
  const toggle = handler("on_open_change", USAGE_ROSTER__ANCHOR_ID);
  assert.ok(toggle);
  const cx = fakeCx();
  toggle(true, cx);
  const roster = treeOf(footer.render());
  assert.match(roster, /\["Used"\]/);
  assert.equal(world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY], readings);
  assert.ok(roster.includes(USAGE_ROSTER__POPOVER_ID));
  assert.match(roster, /\["accessibility_label",\["Used ⇅\. Show remaining usage"\]\]/);
  assert.match(roster, /\["w",\[440\]\]/);
  assert.doesNotMatch(roster, /"size_full"/);
  assert.doesNotMatch(roster, /"w",\["50%"\]/);
  assert.ok(roster.includes(USAGE_ROSTER__DENSITY_DETAILED_ID));
  assert.ok(roster.includes(USAGE_ROSTER__DENSITY_COMPACT_ID));
  const header = [
    "Usage",
    "· all agents",
    USAGE_ROSTER__REFRESH_BUTTON_ID,
    USAGE_ROSTER__DISPLAY_USED_ID,
  ];
  const offsets = header.map((item) => roster.indexOf(item));
  assert.ok(offsets.every((offset, index) => offset > (offsets[index - 1] ?? -1)));
  assert.ok(roster.includes(`${USAGE_ROSTER__PROVIDER_ROW_ID_PREFIX}claude`));
  assert.doesNotMatch(roster, /"accessibility_description"/);
  for (const role of ["menu_item", "radio_button", "radio_group"])
    assert.ok(roster.includes(`["role",["${role}"]]`), role);
  assert.match(
    roster,
    new RegExp(`${USAGE_ROSTER__DENSITY_DETAILED_ID}.*?\\["checked",\\[true\\]\\]`),
  );
  assert.match(
    roster,
    new RegExp(`${USAGE_ROSTER__DENSITY_COMPACT_ID}.*?\\["checked",\\[false\\]\\]`),
  );
  const escape = handler("on_key_down", USAGE_ROSTER__POPOVER_ID);
  assert.ok(escape);
  escape({ key: "escape" }, cx);
  assert.doesNotMatch(treeOf(footer.render()), /usage-roster--popover/);
});

function stripMeasurementRows(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripMeasurementRows).filter((item) => item !== null);
  if (value === null || typeof value !== "object") return value;
  const node = value as { n?: string; c?: unknown[] };
  if (
    node.n === "HoverCard" ||
    (Array.isArray(node.c) &&
      node.c.some(
        (call) =>
          Array.isArray(call) &&
          call[0] === "left" &&
          Array.isArray(call[1]) &&
          call[1][0] === -10_000,
      ))
  )
    return null;
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, stripMeasurementRows(child)]),
  );
}

test("usage display controls sync the roster and keep both agents visible in a narrow footer", () => {
  resetHost();
  const readings = [
    reading({
      provider: "claude",
      detail: true,
      buckets: [bucket({ usedPercent: 25, label: "5h" })],
    }),
    reading({
      provider: "codex",
      detail: true,
      buckets: [bucket({ usedPercent: 50, label: "wk" })],
    }),
  ];
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = readings;
  const popover = new UsagePopover("usage-overlay");
  const view = new Status();
  view.usage.readings = readings;
  assert.match(treeOf(popover.render()), /#cc7c5e/);
  const left = handler("on_click", USAGE_ROSTER__DISPLAY_USED_ID);
  assert.ok(left);
  left({}, fakeCx());
  const roster = treeOf(popover.render());
  assert.match(roster, /\["accessibility_label",\["Left ⇅\. Show used usage"\]\]/);
  assert.match(roster, /75%/);
  const footer = treeOf(view.render());
  assert.match(footer, /75%/);
  assert.match(footer, /opacity.*0\.4/);
  const measures = agentConfigRuntime()
    ?.handlers.filter(([name, , id]) => name === "on_size_change" && id === undefined)
    .slice(-9);
  assert.equal(measures?.length, 9);
  const widths = [325, 25, 180, 95, 40, 180, 95, 40, 24];
  measures?.forEach(([, changeSize], index) =>
    changeSize({ width: widths[index], height: 24 }, fakeCx()),
  );
  const narrow = treeOf(view.render());
  assert.match(narrow, /claude\.svg/);
  assert.match(narrow, /codex--status-bar\.svg/);
  assert.match(narrow, /75%/);
  assert.match(narrow, /50%/);
  assert.match(narrow, /refresh-usage-button/);
  assert.doesNotMatch(
    JSON.stringify(stripMeasurementRows(JSON.parse(narrow))),
    /\["opacity",\[0\.4\]\]/,
  );
});

test.each([
  ["used", 25],
  ["left", 75],
] as const)("compact roster meter follows %s display", (display, percent) => {
  resetHost();
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({
      provider: "claude",
      buckets: [bucket({ kind: "session", usedPercent: 25, label: "5h", windowMinutes: 300 })],
    }),
  ];
  world.shared[BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY] = "compact";
  world.shared[BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY] = display;
  const tree = treeOf(new UsagePopover("usage-overlay").render());
  assert.ok(tree.includes(`["w",["${percent}%"]]`));
  assert.match(tree, new RegExp(`${percent}%`));
});

const session = (usedPercent: number) =>
  bucket({ kind: "session", label: "5h", usedPercent, windowMinutes: 300 });
const scopedBucket = (name: string, usedPercent: number) =>
  bucket({ name, label: name, usedPercent, windowMinutes: 0 });
test.each([
  ["not checked has no bar", "left", [], ["Not checked"], [], null],
  [
    "scoped only follows Left without a bar",
    "left",
    [scopedBucket("Fable", 30)],
    ["Fable", "70%"],
    [],
    null,
  ],
  [
    "scoped only follows Used",
    "used",
    [scopedBucket("Fable", 30)],
    ["Fable", "30%"],
    ["70%"],
    null,
  ],
  [
    "urgent scoped flag keeps the headline value",
    "left",
    [session(20), scopedBucket("Fable", 95)],
    ["Fable 5%", "80%"],
    [],
    "80%",
  ],
  [
    "the most used urgent scoped window wins",
    "left",
    [session(20), scopedBucket("Fable", 92), scopedBucket("MCP", 97)],
    ["MCP 3%", "80%"],
    ["Fable 8%"],
    "80%",
  ],
  [
    "scoped below 90% is not flagged",
    "used",
    [session(20), scopedBucket("Fable", 85)],
    ["20%"],
    ["Fable 85%"],
    "20%",
  ],
  [
    "an urgent headline hides the scoped flag",
    "used",
    [session(92), scopedBucket("Fable", 95)],
    ["92%"],
    ["Fable 95%"],
    "92%",
  ],
] as const)("compact row: %s", (_name, display, buckets, present, absent, barWidth) => {
  resetHost();
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({ provider: "claude", rowState: "usage", buckets: [...buckets] }),
  ];
  world.shared[BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY] = "compact";
  world.shared[BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY] = display;
  const tree = treeOf(new UsagePopover("usage-overlay").render());
  const textChild = (text: string) => `["child",[${JSON.stringify(text)}]]`;
  for (const text of present) assert.ok(tree.includes(textChild(text)), `missing ${text}`);
  for (const text of absent) assert.ok(!tree.includes(textChild(text)), `unexpected ${text}`);
  const row = tree.slice(tree.indexOf(`${USAGE_ROSTER__PROVIDER_ROW_ID_PREFIX}claude`));
  const bars = row.match(/\["w",\["\d+%"\]\]/g) ?? [];
  assert.deepEqual(bars, barWidth === null ? [] : [`["w",["${barWidth}"]]`]);
});

test.each(
  Object.entries({
    title: "Usage",
    allAgents: "· all agents",
    refresh: "Refresh rate limits",
    refreshTooltip: "Refresh usage data",
    showLeft: "Show remaining usage",
    showUsed: "Show used usage",
    detail: "Usage footer detail",
    detailed: "Detailed",
    detailedTooltip: "Full usage with bars, labels, and percentages",
    compact: "Compact",
    compactTooltip: "Condensed usage: one summary per provider",
    signIn: "Sign in",
    notChecked: "Not checked",
    resetting: "Resets in",
    resetsNow: "Resets now",
    session: "5h",
    weekly: "wk",
    monthly: "mo",
    usage: "Usage",
    loading: "Loading usage…",
    unavailable: "Unavailable",
    usageUnavailable: "Usage unavailable",
    resetAccessible: "resets in",
    chevron: "›",
    displayUsed: "Used ⇅",
    displayLeft: "Left ⇅",
  }),
)("roster copy %s matches Orca", (key, expected) => {
  assert.equal(USAGE_ROSTER_COPY[key as keyof typeof USAGE_ROSTER_COPY], expected);
});

test.each([
  [1280, 20, 440, 440, { x: 460, y: 255 }, 320],
  [1280, 680, 440, 440, { x: 240, y: 255 }, 320],
  [600, 20, 368, 204, { x: 388, y: 255 }, 320],
  [475, 20, 243, 204, { x: 263, y: 255 }, 320],
  [380, 8, 364, 364, { x: 8, y: 8 }, 292],
])(
  "positions the independent provider popup in a %i px viewport with roster x=%i",
  (width, x, rosterWidth, detailWidth, at, height) => {
    resetHost();
    vi.stubGlobal("window", {
      ...globalThis.window,
      viewport_size: () => ({ width, height: 800 }),
    });
    world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
      reading({ provider: "claude", buckets: [session(15)] }),
      reading({ provider: "codex", buckets: [session(100)] }),
    ];
    const popover = new UsagePopover("usage-overlay");
    treeOf(popover.render());
    const track = handler("on_window_mouse_move", "usage-roster--list");
    assert.ok(track);
    track({ bounds: { x, y: 300, width: rosterWidth, height: 275 } }, fakeCx());
    const original = treeOf(popover.render());
    const measureCodex = handler(
      "on_size_change",
      `${USAGE_ROSTER__DETAIL_MEASUREMENT_ID_PREFIX}codex`,
    );
    const measureClaude = handler(
      "on_size_change",
      `${USAGE_ROSTER__DETAIL_MEASUREMENT_ID_PREFIX}claude`,
    );
    assert.ok(measureCodex);
    assert.ok(measureClaude);
    measureCodex({ height: 180 }, fakeCx());
    measureClaude({ height: 260 }, fakeCx());
    assert.ok(
      original.indexOf("usage-roster--provider-row-codex") <
        original.indexOf("usage-roster--provider-row-claude"),
    );

    const open = handler(
      "on_mouse_move",
      `${USAGE_ROSTER__PROVIDER_DETAIL_TRIGGER_ID_PREFIX}codex`,
    );
    const switchProvider = handler(
      "on_mouse_move",
      `${USAGE_ROSTER__PROVIDER_DETAIL_TRIGGER_ID_PREFIX}claude`,
    );
    assert.ok(open);
    assert.ok(switchProvider);
    const mouse = { bounds: { x: x + rosterWidth - 28, y: 400, width: 14, height: 14 } };
    const cx = fakeCx({
      notify: () => assert.fail("opening details should not invalidate the roster"),
      spawn: () => assert.fail("opening details should not wait"),
    });
    open(mouse, cx);
    open(mouse, cx);
    assert.deepEqual(world.runs, [
      [
        "openOverlay",
        {
          mod: "orca-bottom-status-bar",
          kind: "popup",
          frame: "none",
          width: detailWidth,
          height: 180,
          at: { x: at.x, y: at.y + height - 180 },
          props: { route: "provider-detail", provider: "codex", height: 180 },
        },
      ],
    ]);
    assert.equal(treeOf(popover.render()), original);
    switchProvider(mouse, cx);
    assert.deepEqual(world.runs.slice(1), [
      ["closeOverlay", { id: "usage-overlay" }],
      [
        "openOverlay",
        {
          mod: "orca-bottom-status-bar",
          kind: "popup",
          frame: "none",
          width: detailWidth,
          height: 260,
          at: { x: at.x, y: at.y + height - 260 },
          props: { route: "provider-detail", provider: "claude", height: 260 },
        },
      ],
    ]);
    assert.equal(treeOf(popover.render()), original);
    const back = handler("on_key_down", USAGE_ROSTER__POPOVER_ID);
    assert.ok(back);
    back({ key: "arrowleft" }, { ...fakeCx(), stop_propagation() {} });
    assert.deepEqual(world.runs.at(-1), ["closeOverlay", { id: "usage-overlay" }]);
    const openWithKeyboard = handler("on_key_down", `${USAGE_ROSTER__PROVIDER_ROW_ID_PREFIX}codex`);
    assert.ok(openWithKeyboard);
    openWithKeyboard({ key: "arrowright" }, cx);
    assert.deepEqual(world.runs.at(-1)?.[1]?.props, {
      route: "provider-detail",
      provider: "codex",
      height: 180,
    });
    popover.close();
    assert.deepEqual(world.runs.at(-1), ["closeOverlay", { id: "usage-overlay" }]);
  },
);

test("bottom-aligns the natural-height detail panel inside its popup", () => {
  resetHost();
  world.props = { route: "provider-detail", provider: "claude", height: 250 };
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({ provider: "claude", buckets: [session(15)] }),
  ];
  const rendered = treeOf(new UsagePopover("detail-overlay", "provider-detail").render());
  const detail = rendered.indexOf("provider-usage-detail--panel");
  assert.ok(detail > 0);
  assert.match(rendered.slice(0, detail), /\["h",\[250\]\],\["justify_end",\[\]\]/);
  assert.match(rendered.slice(detail), /\["max_h",\[250\]\]/);
  assert.match(rendered.slice(detail), /\["child",\["Claude"\]\]/);
  assert.doesNotMatch(rendered.slice(detail), /\["h",\[250\]\],\["max_h",\[250\]\]/);
});

test.each([
  ["detailed", "used", 600, "Resets in 1h", "100%"],
  ["detailed", "left", 600, "Resets in 1h", "0%"],
  ["compact", "used", 600, "1h", "100%"],
  ["compact", "left", 600, "1h", "0%"],
  ["compact", "used", 320, "", "100%"],
])("renders %s/%s rows at viewport width %i", (density, display, width, reset, value) => {
  resetHost();
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { ...globalThis.window, viewport_size: () => ({ width, height: 900 }) },
  });
  try {
    const future = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
    world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
      reading({
        provider: "claude",
        planLabel: "Pro",
        buckets: [
          bucket({
            kind: "session",
            label: "5h",
            windowMinutes: 300,
            usedPercent: 15,
            resetTime: future(56),
          }),
          bucket({
            kind: "weekly",
            label: "wk",
            windowMinutes: 10080,
            usedPercent: 51,
            resetTime: future(375),
          }),
        ],
      }),
      reading({
        provider: "codex",
        planLabel: "Plus",
        buckets: [
          bucket({
            kind: "session",
            label: "5h",
            windowMinutes: 300,
            usedPercent: 100,
            resetTime: future(75),
          }),
          bucket({
            kind: "weekly",
            label: "wk",
            windowMinutes: 10080,
            usedPercent: 31,
            resetTime: future(31 * 24 * 60),
          }),
        ],
      }),
    ];
    world.shared[BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY] = density;
    world.shared[BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY] = display;
    const view = treeOf(new UsagePopover("usage-roster").render());
    assert.ok(
      view.indexOf("usage-roster--provider-row-codex") <
        view.indexOf("usage-roster--provider-row-claude"),
    );
    assert.match(view, /Codex/);
    assert.match(view, /Plus/);
    if (density === "detailed") {
      assert.match(view, /5h/);
      assert.match(view, /wk/);
    }
    assert.match(view, new RegExp(value));
    if (reset) assert.ok(view.includes(reset));
    else assert.doesNotMatch(view.slice(view.indexOf(USAGE_ROSTER__LIST_ID)), /1h 15m/);
  } finally {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("compact scoped urgent summary follows Left display", () => {
  resetHost();
  world.shared[BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY] = "compact";
  world.shared[BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY] = "left";
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({
      provider: "claude",
      buckets: [
        bucket({ kind: "session", usedPercent: 20, windowMinutes: 300 }),
        bucket({
          kind: undefined,
          name: "Fable",
          label: "Fable",
          usedPercent: 95,
          windowMinutes: 0,
        }),
      ],
    }),
  ];
  const tree = treeOf(new UsagePopover("usage-roster").render());
  assert.match(tree, /Fable 5%/);
  assert.match(tree, /80%/);
});

test("row sign-in opens settings and refresh follows the coordinator state", () => {
  resetHost();
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({
      provider: "claude",
      rowState: "sign-in",
      statusLabel: "Sign in to continue",
      buckets: [],
    }),
    reading({ provider: "cursor", rowState: "error", statusLabel: "Request failed", buckets: [] }),
  ];
  const popover = new UsagePopover("usage-overlay");
  const refresh = { active: false, request: vi.fn() };
  const tree = treeOf(popover.render(refresh));
  assert.match(tree, /Sign in/);
  assert.match(tree, /Request failed/);
  assert.equal(tree.match(/Sign in/g)?.length, 2);
  const clickSignedOut = handler("on_click", `${USAGE_ROSTER__PROVIDER_ROW_ID_PREFIX}claude`);
  assert.ok(clickSignedOut);
  clickSignedOut({}, fakeCx());
  assert.ok(world.runs.some(([command]) => command === "layout.show"));
  const clickRefresh = handler("on_click", USAGE_ROSTER__REFRESH_BUTTON_ID);
  assert.ok(clickRefresh);
  const cx = fakeCx();
  clickRefresh({}, cx);
  assert.deepEqual(refresh.request.mock.calls, [[cx]]);
  assert.doesNotMatch(tree, /spin/);
  assert.match(treeOf(popover.render({ ...refresh, active: true })), /spin/);
  assert.equal(world.shared[BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY], undefined);
  const moveDensity = handler("on_key_down", USAGE_ROSTER__DENSITY_DETAILED_ID);
  assert.ok(moveDensity);
  moveDensity({ key: "arrowright" }, fakeCx());
  assert.equal(world.shared[BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY], "compact");
});

test.each([
  ["loading", "Loading usage…"],
  ["unavailable", "Unavailable"],
  ["empty", "Not checked"],
  ["error", "Usage unavailable"],
] as const)("usage row state %s has a direct label", (rowState, label) => {
  resetHost();
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [reading({ provider: "claude", rowState })];
  assert.ok(treeOf(new UsagePopover("usage-roster").render()).includes(label));
});

test("rate-limited Claude keeps cached meters visible in the Used bar", () => {
  resetHost();
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({
      provider: "claude",
      status: "error",
      rowState: "error",
      stale: true,
      text: "Refresh failed — showing cached data",
      label: "Refresh failed — showing cached data",
      buckets: [bucket({ kind: "session", label: "5h", usedPercent: 19 })],
    }),
  ];
  const footer = treeOf(new Status().render());
  assert.match(footer, /"Used"/);
  assert.match(footer, /"19%"/);
  assert.match(footer, /triangle-alert/);
  assert.doesNotMatch(footer, /\["child",\["Refresh failed — showing cached data/);
});

test("density changes the open roster and the footer without adding footer tooltips", () => {
  resetHost();
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({
      provider: "claude",
      buckets: [
        session(25),
        bucket({ kind: "weekly", label: "wk", windowMinutes: 10080, usedPercent: 79 }),
      ],
    }),
  ];
  const view = new Status();
  const footerOnly = (tree: string) => tree.slice(0, tree.indexOf(USAGE_ROSTER__POPOVER_ID));
  treeOf(view.render());
  const open = handler("on_open_change", USAGE_ROSTER__ANCHOR_ID);
  assert.ok(open);
  open(true, fakeCx());
  const detailed = treeOf(view.render());
  assert.match(footerOnly(detailed), /"25%"/);
  assert.match(footerOnly(detailed), /"79%"/);
  assert.doesNotMatch(footerOnly(detailed), /HoverCard|tooltip/);
  const provider = handler("on_key_down", `${USAGE_ROSTER__PROVIDER_ROW_ID_PREFIX}claude`);
  assert.ok(provider);
  provider({ key: "arrowright" }, fakeCx());
  const measure = handler("on_size_change", `${USAGE_ROSTER__DETAIL_MEASUREMENT_ID_PREFIX}claude`);
  assert.ok(measure);
  measure({ height: 220 }, fakeCx());
  assert.deepEqual(world.runs.at(-1)?.[1]?.props, {
    route: "provider-detail",
    provider: "claude",
    height: 220,
  });
  const back = handler("on_key_down", USAGE_ROSTER__POPOVER_ID);
  assert.ok(back);
  back({ key: "arrowleft" }, { ...fakeCx(), stop_propagation() {} });
  const compact = handler("on_click", USAGE_ROSTER__DENSITY_COMPACT_ID);
  assert.ok(compact);
  compact({}, fakeCx());
  const updated = treeOf(view.render());
  assert.match(updated, /\["open",\[true\]\]/);
  assert.doesNotMatch(updated, /provider-usage-detail--panel/);
  assert.match(updated, /\["child",\["Detailed"\]\]/);
  assert.match(updated, /\["child",\["Compact"\]\]/);
  assert.match(footerOnly(updated), /Claude Code 79%/);
  assert.doesNotMatch(footerOnly(updated), /25%|HoverCard|tooltip/);
});
