import { afterEach, test, vi } from "vite-plus/test";
import ProviderList from "@/app/overlays/agent-launch-options/ProviderList.herdr";
import assert from "node:assert/strict";
import { SPECS, defaultValues, sectionsOf } from "@/app/services/agent/agent-launch";
import { LIST_ITEM, scrolls, viewportHeight } from "@/app/components/list-viewport";
import {
  agentLaunchOptionsView,
  installHost,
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
  };
});

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };

const t = THEME;
const text = textOf;
const n = (count: number): number[] => Array.from({ length: count }, (_value, i) => i);
const hasScroll = (node: unknown): boolean =>
  text(node).includes("overflow_y_scroll") && text(node).includes("Scrollbar");

function agentLaunchOptions(key: AgentLaunchOptionsKey, over: Record<string, unknown> = {}) {
  installHost({ props: () => ({ key, space: "s1" }) });
  return agentLaunchOptionsView(key, {
    values: { ...defaultValues(SPECS[key]), model: "m0", effort: "" },
    editors: {},
    models: [],
    hidden: new Set(),
    providerId: "none",
    providers: {},
    open: null,
    modelGroup: null,
    groupOpen: false,
    showHidden: false,
    styles: ["default"],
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
    litellmEnabled: view.litellmEnabled,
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

test("the model list", () => {
  const rows = (count: number) =>
    n(count).map((i) => ({ id: `m${i}`, label: `M${i}`, efforts: [], fallbackEffort: "" }));
  const five = agentLaunchOptions("codex", { models: rows(5) });
  assert.equal(hasScroll(five.modelList()), false);
  const six = agentLaunchOptions("codex", { models: rows(6) });
  assert.equal(hasScroll(six.modelList()), true);
  assert.ok(text(six.modelList()).includes('["h",[175]]'));
  const hidden = agentLaunchOptions("codex", { models: rows(6), hidden: new Set(["m5"]) });
  assert.ok(text(hidden.modelList()).includes('["h",[175]]'));
});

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
    const rendered = text(view.modelList());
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

test("a checklist scrolls when it has more than five items", () => {
  const codex = agentLaunchOptions("codex", {
    values: { ...defaultValues(SPECS.codex), codexOff: [] },
  });
  assert.ok(text(codex.checkboxGroup("codexOff")).includes('["h",[175]]'), "twelve items");
  const pi = agentLaunchOptions("pi", { values: { ...defaultValues(SPECS.pi), off: [] } });
  assert.ok(text(pi.checkboxGroup("off")).includes('["h",[175]]'), "eight items");
  assert.equal(
    "list" in SPECS.codex.options.codexOff,
    false,
    "the row count is not a spec field any more",
  );
});

test("the OpenCode group list has four entries, so it is as tall as its rows", () => {
  const view = agentLaunchOptions("opencode", {
    models: [{ id: "m0", label: "M", efforts: [], fallbackEffort: "" }],
    modelGroup: "free",
    groupOpen: true,
  });
  assert.equal(hasScroll(view.modelList()), false);
  assert.ok(sectionsOf(SPECS.opencode).length > 0);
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
    agentLaunchOptions("codex", {
      models: [
        { id: "m0", label: "M", efforts: [], fallbackEffort: "" },
        { id: "m1", label: "N", efforts: [], fallbackEffort: "" },
      ],
      values: { ...defaultValues(SPECS.codex), model: id, effort: "" },
    }).modelList();
  assert.equal(bgs(rows("m0")), bgs(rows("m1")));
});

test("every list row has the same look, whichever list it is in", () => {
  const record = { name: "P", host: "http://h/v1", models: ["x"], iconPath: "" };
  const models = [
    { id: "m0", label: "M", efforts: ["a", "b"], fallbackEffort: "a" },
    { id: "m1", label: "N", efforts: [], fallbackEffort: "" },
  ];
  const lists = {
    model: agentLaunchOptions("codex", { models }).modelList(),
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
    checklist: agentLaunchOptions("codex").checkboxGroup("codexOff"),
    group: agentLaunchOptions("opencode", {
      models,
      modelGroup: "free",
      groupOpen: true,
    }).modelListFooter(),
  };
  const rowPaddingPx: Record<string, number[]> = { model: [0], group: [LIST_ITEM.padX, 6] };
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
