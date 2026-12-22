import { afterEach, test, vi } from "vite-plus/test";
import ProviderList from "@/app/overlays/agent-launch-options/ProviderList.herdr";
import assert from "node:assert/strict";
import { SPECS, defaultValues, sectionsOf } from "@/app/services/agent/agent-launch";
import { LIST_ITEM, scrolls, viewportHeight } from "@/app/components/list-viewport";
import { modelGroupTabs } from "@/app/overlays/agent-launch-options/model-group-tabs";
import {
  classifyCatalogModels,
  modelIsFree,
  modelListClick,
  modelListRowKey,
  modelListRows,
  pressOnFavoriteToggle,
  pressOnVisibilityToggle,
  resolvedModelGroup,
} from "@/app/overlays/agent-launch-options/model-list";
import { effortHotKey } from "@/app/overlays/agent-launch-options/effort-bar";
import { VirtualListScrollHandle } from "@/test/stubs/gpui-base";
import {
  agentLaunchOptionsView,
  installHost,
  nodeOf,
  resetHost,
  textOf,
  THEME,
  type AgentLaunchOptionsKey,
} from "@/test/app/overlays/agent-launch-options/host";

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    View: class {},
    div: () => recordedElement("div"),
    svg: (path: string) => recordedElement("svg", path),
    image: (path: string) => recordedElement("image", path),
  };
});
type CapturedVirtualList = {
  id: string;
  count: number;
  sizes: number | number[];
  key: (index: number) => string;
  render: (range: { start: number; end: number }) => unknown[];
};

const capturedVirtual = vi.hoisted(() => ({ current: null as CapturedVirtualList | null }));

vi.mock("@/test/stubs/gpui-base.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/test/stubs/gpui-base")>();
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    ...actual,
    v_flex: () => recordedElement("v_flex"),
    h_flex: () => recordedElement("h_flex"),
    Scrollbar: { vertical: (...args: unknown[]) => recordedElement("Scrollbar.vertical", ...args) },
    HoverCard: { new: (...args: unknown[]) => recordedElement("HoverCard.new", ...args) },
    Textarea: { new: (...args: unknown[]) => recordedElement("Textarea.new", ...args) },
    Input: { new: (...args: unknown[]) => recordedElement("Input.new", ...args) },
    v_virtual_list: (
      id: string,
      count: number,
      sizes: number | number[],
      key: (index: number) => string,
      render: (range: { start: number; end: number }) => unknown[],
    ) => {
      capturedVirtual.current = { id, count, sizes, key, render };
      return recordedElement("v_virtual_list", id, count, sizes, key, render);
    },
  };
});

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };

const t = THEME;
const text = textOf;
const n = (count: number): number[] => Array.from({ length: count }, (_value, i) => i);
const hasScroll = (node: unknown): boolean =>
  text(node).includes("overflow_y_scroll") && text(node).includes("Scrollbar");

const hasModelScroll = (node: unknown): boolean => text(node).includes("Scrollbar");

function modelRowsOf(view: ReturnType<typeof agentLaunchOptions>): unknown[] {
  capturedVirtual.current = null;
  view.modelList();
  const virtual = capturedVirtual.current as CapturedVirtualList | null;
  assert.ok(virtual, "model list is virtual");
  return virtual.render({ start: 0, end: virtual.count }).map((row) => nodeOf(row));
}

function modelRowsText(view: ReturnType<typeof agentLaunchOptions>): string {
  return JSON.stringify(modelRowsOf(view));
}

function agentLaunchOptions(key: AgentLaunchOptionsKey, over: Record<string, unknown> = {}) {
  installHost({ props: () => ({ key, space: "s1" }) });
  return agentLaunchOptionsView(key, {
    values: { ...defaultValues(SPECS[key]), model: "m0", effort: "" },
    editors: {},
    models: [],
    hidden: new Set(),
    favorites: new Set<string>(),
    providerId: "none",
    providers: {},
    open: null,
    modelGroup: null,
    showHidden: false,
    styles: ["default"],
    modelListScroll: VirtualListScrollHandle.new(),
    ...over,
  });
}

afterEach(() => resetHost());

function isRec(value: unknown): value is Rec {
  return typeof value === "object" && value !== null && "c" in value && Array.isArray(value.c);
}

function rowsIn(node: unknown): Rec[] {
  const found: Rec[] = [];
  const walk = (x: unknown): void => {
    if (typeof x !== "object" || x === null) return;
    if (isRec(x)) {
      const ops = x.c.map(([op]) => op);
      if (ops.includes("cursor_pointer") && ops.includes("hover") && ops.includes("h"))
        found.push(x);
    }
    for (const value of Object.values(x)) walk(value);
  };
  walk(JSON.parse(text(node)));
  return found;
}

const metric = (row: Rec, op: string): string =>
  JSON.stringify(row.c.find(([name]) => name === op)?.[1]);

const providerListOf = (view: ReturnType<typeof agentLaunchOptions>) =>
  ProviderList({
    providers: view.providers,
    providerId: view.providerId,
    setProvider: () => {},
    openProviders: () => {},
  });

test("the rule: exact up to five rows, then five rows, five gaps and half a row", () => {
  assert.equal(viewportHeight(0, 30, 2), 0);
  assert.equal(viewportHeight(1, 30, 2), 30);
  assert.equal(viewportHeight(5, 30, 2), 158);
  assert.equal(viewportHeight(6, 30, 2), 175);
  assert.equal(viewportHeight(500, 30, 2), 175);
  assert.equal(viewportHeight(6, 24, 2), 142);
  assert.equal(viewportHeight(6, 28), 154);
  assert.equal(viewportHeight(6, 56), 308);
  assert.equal(scrolls(5), false);
  assert.equal(scrolls(6), true);
});

test.each([
  { ids: ["a", "b", "a"], hidden: [], showHidden: false, expected: ["model-a", "model-b"] },
  { ids: ["a", "a", "a"], hidden: [], showHidden: false, expected: ["model-a"] },
  {
    ids: ["a", "b", "b"],
    hidden: ["b"],
    showHidden: true,
    expected: ["model-a", "hidden", "model-b"],
  },
  { ids: [], hidden: [], showHidden: false, expected: [] },
])(
  "model rows for ids $ids keep one row per id and unique keys",
  ({ ids, hidden, showHidden, expected }) => {
    const rows = modelListRows(
      ids.map((id) => ({ id, label: id, efforts: [] })),
      new Set(hidden),
      showHidden,
    );
    assert.deepEqual(
      rows.map((row, index) => modelListRowKey(row, index)),
      expected,
    );
  },
);

const ROWS_WITH_HIDDEN = modelListRows(
  [
    { id: "m0", label: "M0", efforts: [] },
    { id: "m1", label: "M1", efforts: [] },
  ],
  new Set(["m1"]),
  true,
);

test.each([
  { key: "model-m0", onVisibilityToggle: false, expected: { kind: "select", id: "m0" } },
  { key: "model-m0", onVisibilityToggle: true, expected: { kind: "toggleVisibility", id: "m0" } },
  { key: "model-m1", onVisibilityToggle: false, expected: { kind: "select", id: "m1" } },
  { key: "model-m1", onVisibilityToggle: true, expected: { kind: "toggleVisibility", id: "m1" } },
  { key: "hidden", onVisibilityToggle: false, expected: { kind: "toggleHidden", id: null } },
  { key: "hidden", onVisibilityToggle: true, expected: { kind: "toggleHidden", id: null } },
  { key: "model-gone", onVisibilityToggle: false, expected: null },
])(
  "a click on row $key with the visibility toggle pressed $onVisibilityToggle",
  ({ key, onVisibilityToggle, expected }) => {
    const click = modelListClick(ROWS_WITH_HIDDEN, key, onVisibilityToggle);
    assert.deepEqual(
      click && { kind: click.kind, id: click.kind === "toggleHidden" ? null : click.model.id },
      expected,
    );
  },
);

test.each([
  { widthPx: 300, xPx: 299, zoom: 1, expected: false },
  { widthPx: 300, xPx: 275, zoom: 1, expected: true },
  { widthPx: 300, xPx: 252, zoom: 1, expected: true },
  { widthPx: 300, xPx: 251, zoom: 1, expected: false },
  { widthPx: 300, xPx: 10, zoom: 1, expected: false },
  { widthPx: 600, xPx: 551, zoom: 2, expected: true },
  { widthPx: 600, xPx: 503, zoom: 2, expected: false },
])(
  "a press $xPx of $widthPx window px at zoom $zoom is on the visibility toggle: $expected",
  ({ widthPx, xPx, zoom, expected }) => {
    const event = {
      button: "left",
      click_count: 1,
      position: { x: xPx, y: 5 },
      local_position: { x: xPx, y: 5 },
      bounds: { x: 0, y: 0, width: widthPx, height: 175 },
      modifiers: {},
    } as never;
    assert.equal(pressOnVisibilityToggle(event, zoom), expected);
  },
);

test.each([
  {
    favorites: ["c"],
    hidden: [],
    showHidden: false,
    expected: ["model-c", "model-a", "model-b", "model-d"],
  },
  {
    favorites: ["d", "b"],
    hidden: [],
    showHidden: false,
    expected: ["model-b", "model-d", "model-a", "model-c"],
  },
  {
    favorites: ["d"],
    hidden: ["b", "d"],
    showHidden: true,
    expected: ["model-a", "model-c", "hidden", "model-d", "model-b"],
  },
  {
    favorites: ["zzz"],
    hidden: [],
    showHidden: false,
    expected: ["model-a", "model-b", "model-c", "model-d"],
  },
])(
  "favorites $favorites float to the top in catalog order with hidden $hidden",
  ({ favorites, hidden, showHidden, expected }) => {
    const rows = modelListRows(
      ["a", "b", "c", "d"].map((id) => ({ id, label: id, efforts: [] })),
      new Set(hidden),
      showHidden,
      new Set(favorites),
    );
    assert.deepEqual(
      rows.map((row, index) => modelListRowKey(row, index)),
      expected,
    );
  },
);

test("a click with the favorite star pressed toggles the favorite", () => {
  const click = modelListClick(ROWS_WITH_HIDDEN, "model-m0", false, true);
  assert.deepEqual(click && { kind: click.kind }, { kind: "toggleFavorite" });
});

test.each([
  { widthPx: 300, xPx: 299, expected: true },
  { widthPx: 300, xPx: 276, expected: true },
  { widthPx: 300, xPx: 275, expected: false },
])("a press $xPx of $widthPx is on the favorite star: $expected", ({ widthPx, xPx, expected }) => {
  const event = {
    button: "left",
    click_count: 1,
    position: { x: xPx, y: 5 },
    local_position: { x: xPx, y: 5 },
    bounds: { x: 0, y: 0, width: widthPx, height: 175 },
    modifiers: {},
  } as never;
  assert.equal(pressOnFavoriteToggle(event, 1), expected);
});

test("a press without a local position is never on the visibility toggle", () => {
  const event = { button: "left", click_count: 1, position: { x: 299, y: 5 } } as never;
  assert.equal(pressOnVisibilityToggle(event, 1), false);
});

test.each([
  { count: 0, rows: 0 },
  { count: 5, rows: 5 },
  { count: 6, rows: 6 },
  { count: 470, rows: 470 },
])(
  "the model list hands all $count models to one virtual list of $rows rows at a fixed height",
  ({ count, rows }) => {
    capturedVirtual.current = null;
    const view = agentLaunchOptions("codex", { models: modelRows(count) });
    const list = view.modelList();
    const virtual = capturedVirtual.current as CapturedVirtualList | null;
    assert.ok(virtual);
    assert.equal(virtual.count, rows);
    assert.equal(virtual.sizes, LIST_ITEM.height + LIST_ITEM.gap);
    assert.ok(text(list).includes('["h",[175]]'));
    assert.equal(hasModelScroll(list), true);
    assert.equal(text(list).includes("overflow_y_scroll"), false);
    const tail = virtual.render({ start: Math.max(0, rows - 3), end: rows });
    assert.deepEqual(
      n(tail.length).map((i) => virtual.key(rows - tail.length + i)),
      n(tail.length).map((i) => `model-m${rows - tail.length + i}`),
    );
    assert.doesNotMatch(JSON.stringify(tail.map((row) => nodeOf(row))), /"on_[a-z_]+"/);
  },
);

test.each(["m0", "m1", "m2", "m14"])(
  "selecting %s keeps every model in catalog order, with none pinned to the top",
  (selected) => {
    const models = n(15).map((i) => ({
      id: `m${i}`,
      label: `M${i}`,
      efforts: [],
      fallbackEffort: "",
    }));
    const view = agentLaunchOptions("codex", {
      models,
      values: { ...defaultValues(SPECS.codex), model: selected, effort: "" },
    });
    const rendered = modelRowsText(view);
    const positions = models.map((model) =>
      rendered.indexOf(`"agent-launch-options--model-selection-item-${model.id}"`),
    );
    for (const position of positions) assert.notEqual(position, -1);
    assert.deepEqual(
      positions,
      [...positions].sort((a, b) => a - b),
    );
  },
);

test("every model row, hidden header included, is a plain definite-height div root", () => {
  const models = [
    { id: "m0", label: "M0", efforts: [], fallbackEffort: "" },
    { id: "m1", label: "M1", efforts: [], fallbackEffort: "" },
  ];
  const view = agentLaunchOptions("codex", {
    models,
    hidden: new Set(["m1"]),
    favorites: new Set<string>(),
    showHidden: true,
  });
  const rows = modelRowsOf(view) as Rec[];
  assert.equal(rows.length, 3);
  for (const row of rows) {
    assert.equal(row.n, "div");
    assert.equal(metric(row, "h"), JSON.stringify([LIST_ITEM.height]));
    assert.equal(metric(row, "flex_none"), "[]");
  }
  assert.equal(capturedVirtual.current?.sizes, LIST_ITEM.height + LIST_ITEM.gap);
});

test("the effort list", () => {
  const levels = (count: number) => [
    { id: "m0", label: "M", efforts: n(count).map((i) => `e${i}`), fallbackEffort: "e0" },
  ];
  assert.equal(hasScroll(agentLaunchOptions("pi", { models: levels(5) }).effortList()), false);
  const six = agentLaunchOptions("pi", { models: levels(6) }).effortList();
  assert.equal(hasScroll(six), true);
  assert.ok(text(six).includes('["h",[175]]'));
});

test("a choice list, such as the output styles", () => {
  const view = agentLaunchOptions("claude");
  const names = (count: number) => n(count).map((i) => `s${i}`);
  assert.equal(hasScroll(view.selectList("outputStyle", names(5), "s0", () => {})), false);
  const six = view.selectList("outputStyle", names(6), "s0", () => {});
  assert.equal(hasScroll(six), true);
  assert.ok(text(six).includes('["h",[175]]'));
});

test("the provider list counts None and Add More as rows", () => {
  const record = (name: string) => ({ name, host: "http://h/v1", models: ["x"], iconPath: "" });
  const providers = (count: number) =>
    Object.fromEntries(n(count).map((i) => [`p${i}`, record(`P${i}`)]));
  assert.equal(
    hasScroll(providerListOf(agentLaunchOptions("codex", { providers: providers(3) }))),
    false,
  );
  const six = providerListOf(agentLaunchOptions("codex", { providers: providers(4) }));
  assert.equal(hasScroll(six), true);
  assert.ok(text(six).includes('["h",[175]]'));
});

test("the OpenCode model list with one model keeps the fixed list height and one virtual row", () => {
  const view = agentLaunchOptions("opencode", {
    models: [{ id: "m0", label: "M", efforts: [], fallbackEffort: "" }],
    modelGroup: "free",
  });
  assert.ok(text(view.modelList()).includes('["h",[175]]'));
  assert.equal(capturedVirtual.current?.count, 1);
  assert.ok(sectionsOf(SPECS.opencode).length > 0);
});

test("model group tabs show all, free and paid only when a free model is listed", () => {
  const groups = SPECS.opencode.options.model.groups ?? [];
  const paid = [{ id: "m0", label: "M", efforts: [] as string[], group: "paid" }];
  assert.equal(modelGroupTabs(groups, classifyCatalogModels(paid), "paid"), null);
  assert.equal(modelGroupTabs(groups, null, "paid"), null);
  assert.equal(modelGroupTabs(groups, classifyCatalogModels(null), "paid"), null);
  const tabs = modelGroupTabs(
    groups,
    classifyCatalogModels([...paid, { id: "m1", label: "F", efforts: [] as string[], free: true }]),
    "free",
  );
  assert.deepEqual(
    tabs?.map((tab) => tab.id),
    ["all", "free", "paid"],
  );
  assert.deepEqual(
    tabs?.map((tab) => tab.selected),
    [false, true, false],
  );
  assert.deepEqual(
    tabs?.map((tab) => tab.tooltip),
    ["All models", "Free only", "Paid only"],
  );
});

test("setting the catalog classifies free, paid and other groups once for the view", () => {
  const models = [
    { id: "free-flag", label: "Free Flag", efforts: [], fallbackEffort: "", free: true },
    { id: "free-group", label: "Free Group", efforts: [], fallbackEffort: "", group: "free" },
    { id: "paid-one", label: "Paid", efforts: [], fallbackEffort: "" },
    { id: "omlx-one", label: "Local", efforts: [], fallbackEffort: "", group: "omlx" },
  ];
  const view = agentLaunchOptions("opencode", { models, modelGroup: "all" });
  assert.equal(view.modelClassification.hasFree, true);
  assert.deepEqual(
    view.modelClassification.free.map((model) => model.id),
    ["free-flag", "free-group"],
  );
  assert.deepEqual(
    view.modelClassification.paid.map((model) => model.id),
    ["paid-one"],
  );
  assert.deepEqual(
    view.modelClassification.byGroup["omlx"]?.map((model) => model.id),
    ["omlx-one"],
  );

  view.modelGroup = "free";
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    ["free-flag", "free-group"],
  );
  view.modelGroup = "paid";
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    ["paid-one"],
  );
  view.modelGroup = "omlx";
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    ["omlx-one"],
  );
  view.modelGroup = "all";
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    models.map((model) => model.id),
  );

  const noFree = agentLaunchOptions("opencode", {
    models: [{ id: "paid-only", label: "Paid", efforts: [], fallbackEffort: "" }],
    modelGroup: "paid",
  });
  assert.equal(noFree.modelClassification.hasFree, false);
  assert.equal(
    modelGroupTabs(SPECS.opencode.options.model.groups ?? [], noFree.modelClassification, "paid"),
    null,
  );
});

test("a chosen row is marked by its check only: no list gives it a background, so hover is the only highlight", () => {
  const bgs = (node: unknown) => (text(node).match(/\["bg",/g) ?? []).length;
  const record = { name: "P", host: "http://h/v1", models: ["x"], iconPath: "" };
  const providers = { p0: record };
  assert.equal(
    bgs(providerListOf(agentLaunchOptions("codex", { providers, providerId: "none" }))),
    bgs(providerListOf(agentLaunchOptions("codex", { providers, providerId: "p0" }))),
  );
  const models = [{ id: "m0", label: "M", efforts: ["a", "b"], fallbackEffort: "a" }];
  const chosen = (effort: string) =>
    agentLaunchOptions("pi", {
      models,
      values: { ...defaultValues(SPECS.pi), model: "m0", effort },
    }).effortList();
  assert.equal(bgs(chosen("a")), bgs(chosen("b")));
  const view = agentLaunchOptions("claude");
  const choice = (current: string) =>
    view.selectList("outputStyle", ["s0", "s1"], current, () => {});
  assert.equal(bgs(choice("s0")), bgs(choice("s1")));
  const rows = (id: string) =>
    modelRowsOf(
      agentLaunchOptions("codex", {
        models: [
          { id: "m0", label: "M", efforts: [], fallbackEffort: "" },
          { id: "m1", label: "N", efforts: [], fallbackEffort: "" },
        ],
        values: { ...defaultValues(SPECS.codex), model: id, effort: "" },
      }),
    );
  assert.equal(bgs(rows("m0")), bgs(rows("m1")));
});

test("every list row has the same look, whichever list it is in", () => {
  const record = { name: "P", host: "http://h/v1", models: ["x"], iconPath: "" };
  const models = [
    { id: "m0", label: "M", efforts: ["a", "b"], fallbackEffort: "a" },
    { id: "m1", label: "N", efforts: [], fallbackEffort: "" },
  ];
  const lists = {
    model: modelRowsOf(agentLaunchOptions("codex", { models })),
    effort: agentLaunchOptions("pi", {
      models,
      values: { ...defaultValues(SPECS.pi), model: "m0", effort: "a" },
    }).effortList(),
    choice: agentLaunchOptions("claude").selectList(
      "outputStyle",
      ["default", "eli5"],
      "default",
      () => {},
    ),
    provider: providerListOf(agentLaunchOptions("codex", { providers: { p0: record } })),
  };
  const rowPaddingPx: Record<string, number[]> = { model: [6] };
  for (const [kind, node] of Object.entries(lists)) {
    const rows = rowsIn(node);
    assert.ok(rows.length >= 2, `${kind} has rows`);
    const paddings = rowPaddingPx[kind] ?? [LIST_ITEM.padX];
    for (const row of rows) {
      assert.equal(metric(row, "h"), JSON.stringify([LIST_ITEM.height]), `${kind} height`);
      assert.equal(metric(row, "rounded"), JSON.stringify([LIST_ITEM.radius]), `${kind} radius`);
      assert.ok(paddings.includes(JSON.parse(metric(row, "px"))[0]), `${kind} padding`);
      assert.equal(metric(row, "gap"), JSON.stringify([LIST_ITEM.innerGap]), `${kind} gap`);
      assert.equal(metric(row, "text_size"), JSON.stringify([LIST_ITEM.text]), `${kind} text size`);
    }
  }
});

test.each([
  {
    id: "kilo-auto/free",
    label: "kilo-auto/free",
    free: undefined,
    group: undefined,
    isFree: true,
    resolved: "free",
  },
  {
    id: "vendor/model-197-free",
    label: "vendor/model-197-free",
    free: undefined,
    group: undefined,
    isFree: true,
    resolved: "free",
  },
  {
    id: "vendor/model-free-2",
    label: "vendor/model-free-2",
    free: undefined,
    group: undefined,
    isFree: true,
    resolved: "free",
  },
  {
    id: "vendor/freebuff",
    label: "vendor/freebuff",
    free: undefined,
    group: undefined,
    isFree: false,
    resolved: "paid",
  },
  {
    id: "vendor/freebuff-pro",
    label: "Freebuff Pro",
    free: undefined,
    group: undefined,
    isFree: false,
    resolved: "paid",
  },
  {
    id: "vendor/model-197",
    label: "vendor/model-197",
    free: undefined,
    group: undefined,
    isFree: false,
    resolved: "paid",
  },
  {
    id: "vendor/x",
    label: "Free Model",
    free: undefined,
    group: undefined,
    isFree: true,
    resolved: "free",
  },
  {
    id: "vendor/x",
    label: "vendor/x",
    free: true,
    group: undefined,
    isFree: true,
    resolved: "free",
  },
  {
    id: "kilo/free",
    label: "kilo/free",
    free: false,
    group: undefined,
    isFree: false,
    resolved: "paid",
  },
  { id: "vendor/x", label: "vendor/x", free: true, group: "paid", isFree: false, resolved: "paid" },
  { id: "vendor/x", label: "vendor/x", free: false, group: "free", isFree: true, resolved: "free" },
  { id: "omlx/x", label: "omlx/x", free: true, group: "omlx", isFree: false, resolved: "omlx" },
])(
  "free resolution for $id/$label free=$free group=$group",
  ({ id, label, free, group, isFree, resolved }) => {
    const model = { id, label, efforts: [] as string[], free, group };
    assert.equal(modelIsFree(model), isFree);
    assert.equal(resolvedModelGroup(model), resolved);
    assert.equal(classifyCatalogModels([model]).hasFree, resolved === "free");
  },
);

const kiloModels = [
  "kilo-auto/free",
  "vendor/model-197-free",
  "vendor/freebuff",
  ...n(47).map((i) => `vendor/model-${100 + i}`),
];

function kiloView() {
  const view = agentLaunchOptions("codex", {
    providers: {
      kilo: { name: "Kilo", host: "https://kilo.example/v1", models: kiloModels, iconPath: "" },
      plain: { name: "Plain", host: "https://p.example/v1", models: ["pm1", "pm2"], iconPath: "" },
    },
  });
  view.persistModelSelectionAndVisibility = () => {};
  return view;
}

const plainCx = { notify() {}, stop_propagation() {} } as never;

test("kilo provider models are classified at the state layer with all/free/paid tabs", () => {
  const view = kiloView();
  view.setProvider("kilo", plainCx);
  assert.equal(view.modelClassification.hasFree, true);
  assert.deepEqual(
    view.modelClassification.free.map((model) => model.id),
    ["kilo-auto/free", "vendor/model-197-free"],
  );
  assert.equal(view.shownModels().length, 50);
  assert.deepEqual(
    modelGroupTabs(view.groupOption()?.groups ?? [], view.modelClassification, "free")?.map(
      (tab) => tab.id,
    ),
    ["all", "free", "paid"],
  );
  view.modelGroup = "free";
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    ["kilo-auto/free", "vendor/model-197-free"],
  );
  view.modelGroup = "all";
  view.modelSearch = "model-19";
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    ["vendor/model-197-free"],
  );
  view.modelSearch = "";
  view.setProvider("plain", plainCx);
  assert.equal(view.modelClassification.hasFree, false);
  assert.equal(view.groupOption(), null);
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    ["pm1", "pm2"],
  );
});

test("switching provider scrolls the model list to the top and switching back to none restores cli classification", () => {
  const models = [
    { id: "opencode/a", label: "A", efforts: [], fallbackEffort: "", group: "free", free: true },
    { id: "opencode/b", label: "B", efforts: [], fallbackEffort: "", group: "paid" },
    { id: "omlx/c", label: "C", efforts: [], fallbackEffort: "", group: "omlx" },
  ];
  const view = agentLaunchOptions("opencode", {
    models,
    modelGroup: "omlx",
    providers: {
      kilo: { name: "Kilo", host: "https://k.example/v1", models: kiloModels, iconPath: "" },
    },
  });
  view.persistModelSelectionAndVisibility = () => {};
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    ["omlx/c"],
  );
  const scrollToItem = vi.spyOn(view.modelListScroll, "scroll_to_item");
  view.setProvider("kilo", plainCx);
  assert.equal(view.modelGroup, "all");
  assert.deepEqual(scrollToItem.mock.calls, [[0]]);
  assert.equal(view.shownModels().length, 50);
  view.setProvider("none", plainCx);
  assert.deepEqual(
    view.modelClassification.free.map((model) => model.id),
    ["opencode/a"],
  );
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    ["omlx/c"],
  );
});

test.each([
  { initial: null, expected: "all" },
  { initial: "omlx", expected: "all" },
  { initial: "all", expected: "all" },
  { initial: "free", expected: "free" },
  { initial: "paid", expected: "paid" },
])(
  "switching to a provider defaults group $initial to $expected with that tab selected",
  ({ initial, expected }) => {
    const view = kiloView();
    view.modelGroup = initial;
    view.setProvider("kilo", plainCx);
    assert.equal(view.modelGroup, expected);
    const tabs = modelGroupTabs(
      view.groupOption()?.groups ?? [],
      view.modelClassification,
      view.modelGroup,
    );
    assert.equal(tabs?.find((tab) => tab.selected)?.id, expected);
    if (expected === "all") assert.equal(view.shownModels().length, 50);
    if (expected === "free")
      assert.deepEqual(
        view.shownModels().map((model) => model.id),
        ["kilo-auto/free", "vendor/model-197-free"],
      );
  },
);

test("pi on the none provider with a free catalog and no group defaults to all selected", () => {
  const view = agentLaunchOptions("pi", {
    models: [
      { id: "pi/free-one", label: "Free One", efforts: [], fallbackEffort: "", group: "free" },
      { id: "pi/paid-one", label: "Paid One", efforts: [], fallbackEffort: "", group: "paid" },
    ],
    modelGroup: null,
  });
  view.refreshActiveClassification();
  assert.equal(view.modelGroup, "all");
  const tabs = modelGroupTabs(
    view.groupOption()?.groups ?? [],
    view.modelClassification,
    view.modelGroup,
  );
  assert.equal(tabs?.find((tab) => tab.selected)?.id, "all");
  assert.deepEqual(
    view.shownModels().map((model) => model.id),
    ["pi/free-one", "pi/paid-one"],
  );
});

function modelRows(count: number) {
  return n(count).map((i) => ({ id: `m${i}`, label: `M${i}`, efforts: [], fallbackEffort: "" }));
}

test("the active provider catalog is derived once until its inputs change", () => {
  const view = kiloView();
  view.setProvider("kilo", plainCx);
  assert.equal(view.activeModels(), view.activeModels());
  const before = view.activeModels();
  view.providers = { ...view.providers, kilo: { ...view.providers.kilo, models: [...kiloModels] } };
  assert.notEqual(view.activeModels(), before);
  assert.deepEqual(view.activeModels(), before);
});

function effortView() {
  const view = agentLaunchOptions("codex", {
    models: [{ id: "m0", label: "M", efforts: ["low", "medium", "high"], fallbackEffort: "low" }],
    values: { ...defaultValues(SPECS.codex), model: "m0", effort: "low" },
  });
  view.effortTrackWidthPx = 200;
  view.effortSlidePx = null;
  return view;
}

function slideCx(jobs: Array<(cx: never) => unknown>, sleeps: Array<() => void>) {
  return {
    notify() {},
    stop_propagation() {},
    spawn(job: (cx: never) => unknown) {
      jobs.push(job);
    },
    sleep: () =>
      new Promise<void>((resolve) => {
        sleeps.push(resolve);
      }),
  } as never;
}

const flushMicro = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

test("effort slide interpolates thumb and cover px across ticks to the target stop", async () => {
  const view = effortView();
  assert.equal(view.effortSlidePx, null);
  const jobs: Array<(cx: never) => unknown> = [];
  const sleeps: Array<() => void> = [];
  const cx = slideCx(jobs, sleeps);
  view.beginEffortSlide(cx, "high");
  view.effort = "high";
  assert.equal(view.effortSlidePx, 0);
  const seen: Array<number | null> = [view.effortSlidePx];
  const job = jobs[0] as (cx: never) => Promise<void>;
  const done = job(cx) as unknown as Promise<void>;
  for (;;) {
    const resolve = sleeps.shift();
    if (!resolve) break;
    resolve();
    await flushMicro();
    seen.push(view.effortSlidePx);
  }
  await done;
  const numeric = seen.filter((value): value is number => value != null);
  assert.ok(
    numeric.some((value) => value > 0 && value < 200),
    `intermediate px in ${seen}`,
  );
  assert.ok((numeric.at(-1) ?? 0) > 190 && (numeric.at(-1) ?? 999) < 200, `near target ${seen}`);
  assert.equal(view.effortSlidePx, null);
  assert.equal(view.effortSliding(), false);
});

test("effort slide retargets mid-slide and does not animate on first mount without width", async () => {
  const view = effortView();
  const jobs: Array<(cx: never) => unknown> = [];
  const sleeps: Array<() => void> = [];
  const cx = slideCx(jobs, sleeps);
  view.beginEffortSlide(cx, "high");
  view.effort = "high";
  const first = jobs[0] as (cx: never) => Promise<void>;
  const firstDone = first(cx) as unknown as Promise<void>;
  sleeps.shift()?.();
  await flushMicro();
  assert.ok((view.effortSlidePx ?? -1) > 0 && (view.effortSlidePx ?? 999) < 200);
  view.beginEffortSlide(cx, "low");
  view.effort = "low";
  const second = jobs[1] as (cx: never) => Promise<void>;
  const secondDone = second(cx) as unknown as Promise<void>;
  for (;;) {
    const resolve = sleeps.shift();
    if (!resolve) break;
    resolve();
    await flushMicro();
  }
  await Promise.all([firstDone, secondDone]);
  assert.equal(view.effortSlidePx, null);
  assert.equal(view.effort, "low");

  const unmeasured = effortView();
  unmeasured.effortTrackWidthPx = 0;
  const jobs2: Array<(cx: never) => unknown> = [];
  unmeasured.beginEffortSlide(slideCx(jobs2, []), "high");
  assert.equal(unmeasured.effortSlidePx, null);
  assert.equal(jobs2.length, 0);
});

test("hover tip key is stable while the effort slide runs", () => {
  const view = effortView();
  view.effortSlidePx = 80;
  view.hotTip = effortHotKey("high");
  assert.equal(view.hotTip, "effort-high");
  assert.equal(view.effortSliding(), true);
  view.effortSlidePx = null;
  assert.equal(view.effortSliding(), false);
});
