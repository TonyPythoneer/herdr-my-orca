import { describe, expect, test } from "vite-plus/test";
import { MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import type {
  ComponentTreeJsxCallsite,
  ComponentTreeSnapshot,
  ComponentTreeView,
} from "@/devtools/services/component-tree";
import type { ComponentInspection } from "@/devtools/services/component-inspection";
import type { ObservationRecordingSnapshot } from "@/devtools/services/recorder";
import type { ObservationTraceId } from "@/devtools/models/contracts";
import { applyStateEdit, clockTime, createDevtoolsModel } from "@/devtools/models/devtools-model";

const inspection: ComponentInspection = {
  name: "Button",
  sourceId: "src/app/x.tsx#L1:C9",
  props: { id: '"a"', size: '"sm"' },
  provenance: { id: "passed", size: "passed", variant: "default" },
  styles: {
    selection: { size: "sm", variant: "ghost" },
    compounds: [1],
    variants: { variant: ["solid", "ghost"], size: ["sm", "md"] },
    slots: {
      base: {
        value: { radius: "6", height: "20" },
        layers: { radius: "app.config", height: "variant" },
      },
    },
  },
  items: { "0": '{id: "one"}', total: "80" },
  slots: { item: "itemSlot" },
  form: { state: { branch: '"x"' }, errors: { branch: ["Required"] }, submitting: false },
};

const site = (overrides: Partial<ComponentTreeJsxCallsite> = {}): ComponentTreeJsxCallsite =>
  ({
    instanceId: 1,
    nodeId: 10,
    kind: "component",
    name: "Button",
    sourceId: "src/app/x.tsx#L1:C9",
    inspection,
    ...overrides,
  }) as ComponentTreeJsxCallsite;

const treeView = (sites: ComponentTreeJsxCallsite[]): ComponentTreeView =>
  ({
    roleId: MOD__HEADER_ID,
    runtimeInstanceId: 1,
    renderId: 1,
    rootId: 10,
    nodes: [
      {
        nodeId: 10,
        kind: "div",
        sourceId: "src/app/x.tsx#L2:C1",
        childIds: [],
        coverage: "observed",
      },
    ],
    jsxCallsites: sites,
    droppedNodes: 0,
    droppedAttachments: 0,
    droppedJsxCallsites: 0,
  }) as ComponentTreeView;

const snapshot = (views: ComponentTreeView[]): ComponentTreeSnapshot => ({
  revision: 1,
  views,
  droppedViews: 0,
  picker: { enabled: false, candidates: [], droppedCandidates: 0 },
});

const recording = {
  schemaVersion: 1,
  buildId: "t",
  profile: "debug",
  runtimeId: "t",
  clock: "wall-clock-epoch-ms",
  startedAtMs: 0,
  droppedEvents: 0,
  events: [],
} as ObservationRecordingSnapshot;

const selection = {
  kind: "jsx" as const,
  runtimeInstanceId: 1,
  renderId: 1,
  instanceId: 1,
  nodeId: 10,
  jsxSourceId: "src/app/x.tsx#L1:C9",
};

describe("selected component details", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([treeView([site()])]),
    recording,
    mode: "components",
    query: "",
    selection,
  });

  test.each([
    {
      panel: "props",
      expected: [
        { key: "id", text: '"a"', kind: "string", note: "passed", copyText: '"a"' },
        { key: "size", text: '"sm"', kind: "string", note: "passed", copyText: '"sm"' },
        { key: "variant", text: '"ghost"', kind: "string", note: "default", copyText: '"ghost"' },
      ],
    },
    {
      panel: "styles",
      expected: [
        {
          key: "selection",
          text: "size=sm variant=ghost",
          kind: "other",
          copyText: "size=sm variant=ghost",
        },
        { key: "compounds", text: "[1]", kind: "array", copyText: "[1]" },
        { key: "base.radius", text: "6", kind: "number", note: "app.config", copyText: "6" },
        { key: "base.height", text: "20", kind: "number", note: "variant", copyText: "20" },
      ],
    },
    {
      panel: "items",
      expected: [
        { key: "0", text: '{id: "one"}', kind: "object", copyText: '{id: "one"}' },
        { key: "total", text: "80", kind: "number", copyText: "80" },
      ],
    },
    {
      panel: "slots",
      expected: [{ key: "item", text: "itemSlot", kind: "other", copyText: "itemSlot" }],
    },
    {
      panel: "form",
      expected: [
        { key: "branch", text: '"x"', kind: "string", copyText: '"x"' },
        { key: "error branch", text: "Required", kind: "other", copyText: "Required" },
        { key: "submitting", text: "false", kind: "boolean", copyText: "false" },
      ],
    },
  ] as const)("the $panel panel lists copyable value rows", ({ panel, expected }) => {
    expect(model.details?.[panel]).toEqual(expected);
  });
});

describe("state and registry tabs", () => {
  test("the state tab lists every shared state with its parse result", () => {
    const model = createDevtoolsModel({
      snapshot: snapshot([]),
      recording,
      mode: "state",
      query: "",
      state: [
        { key: "a.key", value: { value: "3" }, parsed: true },
        { key: "b.key", value: { value: '"oops"' }, parsed: false },
      ],
    });
    expect(model.stateRows).toEqual([
      { key: "a.key", value: "3", parsed: true },
      { key: "b.key", value: '"oops"', parsed: false },
    ]);
  });

  test.each([
    {
      name: "collapsed",
      expandedState: new Set<string>(),
      value: "a\n… 1 more line",
      expanded: false,
    },
    {
      name: "expanded",
      expandedState: new Set(["a.key"]),
      value: "a\nb",
      expanded: true,
    },
  ])(
    "the state tab shows a $name value for a truncated row",
    ({ expandedState, value, expanded }) => {
      const model = createDevtoolsModel({
        snapshot: snapshot([]),
        recording,
        mode: "state",
        query: "",
        state: [
          {
            key: "a.key",
            value: { value: "a\n… 1 more line" },
            parsed: true,
            full: "a\nb",
          },
        ],
        expandedState,
      });
      expect(model.stateRows).toEqual([
        { key: "a.key", value, parsed: true, expandable: true, expanded },
      ]);
    },
  );

  test("the registry counts uses from the tree and lists variants", () => {
    const model = createDevtoolsModel({
      snapshot: snapshot([treeView([site(), site({ instanceId: 2 })])]),
      recording,
      mode: "registry",
      query: "",
      aot: {
        buildId: "t",
        layout: { id: "root", type: "column" },
        callsites: {},
        components: {
          Button: "src/app/components/button.tsx",
          Switch: "src/app/components/Switch.herdr",
        },
      } as never,
    });
    expect(model.registry).toEqual([
      {
        name: "Button",
        file: "src/app/components/button.tsx",
        uses: 2,
        variants: "variant: solid | ghost; size: sm | md",
      },
      { name: "Switch", file: "src/app/components/Switch.herdr", uses: 0, variants: "" },
    ]);
  });
});

describe("state timeline", () => {
  const write = (
    sequence: number,
    key: string,
    origin: { cause: string; traceId: string } | { sourceId: string },
  ) => ({
    sequence,
    timestampMs: sequence,
    key,
    sourceId: "sourceId" in origin ? origin.sourceId : "src/app/stores/shared-state.ts",
    ...("cause" in origin
      ? { cause: origin.cause, traceId: origin.traceId as ObservationTraceId }
      : {}),
    changes: `value: ${sequence - 1} → ${sequence}`,
  });
  const click = { cause: "src/app/Sidebar.herdr#onClick · role--sidebar", traceId: "run:t1" };
  const stateWrites = [
    write(1, "a.key", click),
    write(2, "b.key", click),
    write(3, "a.key", { sourceId: "src/app/services/tasks/tasks.ts" }),
    write(4, "a.key", { sourceId: "src/devtools/runtime/debug.ts" }),
  ];
  const timelineModel = (timelineQuery: string) =>
    createDevtoolsModel({
      snapshot: snapshot([]),
      recording,
      mode: "timeline",
      query: "",
      timelineQuery,
      state: [
        { key: "a.key", value: { value: "4" }, parsed: true },
        { key: "b.key", value: { value: "2" }, parsed: true },
        { key: "c.key", value: { value: "0" }, parsed: true },
      ],
      stateWrites,
    });

  test.each([
    {
      query: "",
      expected: [
        {
          id: "4",
          cause: "devtools",
          writes: [{ sequence: 4, key: "a.key", changes: "value: 3 → 4" }],
        },
        {
          id: "3",
          cause: "background · src/app/services/tasks/tasks.ts",
          writes: [{ sequence: 3, key: "a.key", changes: "value: 2 → 3" }],
        },
        {
          id: "2",
          cause: click.cause,
          writes: [
            { sequence: 2, key: "b.key", changes: "value: 1 → 2" },
            { sequence: 1, key: "a.key", changes: "value: 0 → 1" },
          ],
        },
      ],
    },
    {
      query: "B.KEY",
      expected: [
        {
          id: "2",
          cause: click.cause,
          writes: [{ sequence: 2, key: "b.key", changes: "value: 1 → 2" }],
        },
      ],
    },
    {
      query: "sidebar",
      expected: [
        {
          id: "2",
          cause: click.cause,
          writes: [
            { sequence: 2, key: "b.key", changes: "value: 1 → 2" },
            { sequence: 1, key: "a.key", changes: "value: 0 → 1" },
          ],
        },
      ],
    },
    { query: "nothing matches", expected: [] },
  ])("groups writes newest first under their cause for query '$query'", ({ query, expected }) => {
    const groups = timelineModel(query).timeline.map(({ id, cause, writes }) => ({
      id,
      cause,
      writes,
    }));
    expect(groups).toEqual(expected);
  });

  test.each([
    {
      name: "a click with callers",
      extra: {
        cause: click.cause,
        traceId: "run:t9" as ObservationTraceId,
        callers: "toggle ← onClick",
      },
      expected: `${click.cause} → toggle ← onClick`,
    },
    {
      name: "callers without a click",
      extra: { callers: "saveTasks" },
      expected: "saveTasks · src/app/stores/shared-state.ts",
    },
  ])("labels $name", ({ extra, expected }) => {
    const model = createDevtoolsModel({
      snapshot: snapshot([]),
      recording,
      mode: "timeline",
      query: "",
      stateWrites: [
        { ...write(1, "a.key", { sourceId: "src/app/stores/shared-state.ts" }), ...extra },
      ],
    });
    expect(model.timeline[0]?.cause).toBe(expected);
  });

  test("a group shows the local clock time of its newest write", () => {
    const at = new Date(2026, 11, 17, 9, 5, 3).getTime();
    expect(clockTime(at)).toBe("09:05:03");
    const model = createDevtoolsModel({
      snapshot: snapshot([]),
      recording,
      mode: "timeline",
      query: "",
      stateWrites: [{ ...write(1, "a.key", click), timestampMs: at }],
    });
    expect(model.timeline[0]?.time).toBe("09:05:03");
  });

  test("two clicks with the same cause stay in separate groups", () => {
    const secondClick = { ...click, traceId: "run:t2" };
    const model = createDevtoolsModel({
      snapshot: snapshot([]),
      recording,
      mode: "timeline",
      query: "",
      stateWrites: [write(1, "a.key", click), write(2, "a.key", secondClick)],
    });
    expect(model.timeline.map((group) => [group.id, group.cause, group.writes.length])).toEqual([
      ["2", click.cause, 1],
      ["1", click.cause, 1],
    ]);
  });

  test("the state tab names the last writer of each key", () => {
    expect(timelineModel("").stateRows).toEqual([
      { key: "a.key", value: "4", parsed: true, writtenBy: "devtools" },
      { key: "b.key", value: "2", parsed: true, writtenBy: click.cause },
      { key: "c.key", value: "0", parsed: true },
    ]);
  });
});

describe("pinia-style state inspector", () => {
  const state = [
    {
      key: "app.counter",
      value: { value: '{"count":3,"nested":{"label":"hi"},"items":[true,null]}' },
      parsed: true,
    },
    { key: "app.user", value: { value: '{"name":"Tony"}' }, parsed: true },
    { key: "devtools.mode", value: { value: '"state"' }, parsed: true },
  ];
  const inspectorModel = (overrides: Record<string, unknown> = {}) =>
    createDevtoolsModel({
      snapshot: snapshot([]),
      recording,
      mode: "state",
      query: "",
      state,
      ...overrides,
    } as never);

  test.each([
    {
      name: "default selection",
      overrides: {},
      stores: ["app.counter", "devtools.mode", "app.user"],
      selected: "app.counter",
      tree: ["state", "count", "nested", "label", "items", "0", "1"],
    },
    {
      name: "store search",
      overrides: { stateStoreQuery: "user", selectedStateKey: "app.user" },
      stores: ["app.user"],
      selected: "app.user",
      tree: ["state", "name"],
    },
    {
      name: "state search keeps ancestors",
      overrides: { stateQuery: "hi" },
      stores: ["app.counter", "devtools.mode", "app.user"],
      selected: "app.counter",
      tree: ["state", "nested", "label"],
    },
    {
      name: "collapsed subtree",
      overrides: { toggledStatePaths: new Set(['["nested"]']) },
      stores: ["app.counter", "devtools.mode", "app.user"],
      selected: "app.counter",
      tree: ["state", "count", "nested", "items", "0", "1"],
    },
  ])("$name", ({ overrides, stores, selected, tree }) => {
    const model = inspectorModel(overrides);
    expect(model.stateStores.map((store) => store.key)).toEqual(stores);
    expect(model.stateStoreTotal).toBe(state.length);
    expect(model.stateStoreQuery).toBe(
      "stateStoreQuery" in overrides ? overrides.stateStoreQuery : "",
    );
    expect(model.selectedStateKey).toBe(selected);
    expect(model.stateTree.map((node) => node.label)).toEqual(tree);
  });

  test("tree nodes carry kind, value and edit text", () => {
    const model = inspectorModel();
    expect(
      model.stateTree.map(({ label, kind, value, editText, copyText }) => ({
        label,
        kind,
        value,
        editText,
        copyText,
      })),
    ).toEqual([
      {
        label: "state",
        kind: "object",
        value: "Object (3 keys)",
        editText: 'app.counter={"count":3,"nested":{"label":"hi"},"items":[true,null]}',
        copyText:
          '{\n  "count": 3,\n  "nested": {\n    "label": "hi"\n  },\n  "items": [\n    true,\n    null\n  ]\n}',
      },
      {
        label: "count",
        kind: "number",
        value: "3",
        editText: 'app.counter["count"]=3',
        copyText: "3",
      },
      {
        label: "nested",
        kind: "object",
        value: "Object (1 keys)",
        editText: 'app.counter["nested"]={"label":"hi"}',
        copyText: '{\n  "label": "hi"\n}',
      },
      {
        label: "label",
        kind: "string",
        value: '"hi"',
        editText: 'app.counter["nested"]["label"]="hi"',
        copyText: '"hi"',
      },
      {
        label: "items",
        kind: "array",
        value: "Array (2 items)",
        editText: 'app.counter["items"]=[true,null]',
        copyText: "[\n  true,\n  null\n]",
      },
      {
        label: "0",
        kind: "boolean",
        value: "true",
        editText: 'app.counter["items"][0]=true',
        copyText: "true",
      },
      {
        label: "1",
        kind: "null",
        value: "null",
        editText: 'app.counter["items"][1]=null',
        copyText: "null",
      },
    ]);
  });

  test.each([
    { name: "deeply nested", depth: 200, width: 0 },
    { name: "very wide", depth: 0, width: 20000 },
  ])("caps the state tree for $name values", ({ depth, width }) => {
    let value: unknown = width > 0 ? Array.from({ length: width }, (_, index) => index) : 1;
    for (let level = 0; level < depth; level++) value = { a: value };
    const model = inspectorModel({
      state: [{ key: "app.deep", value: { value: JSON.stringify(value) }, parsed: true }],
      selectedStateKey: "app.deep",
      stateQuery: depth > 0 ? "a" : "1",
    });
    expect(model.stateTree.length).toBeLessThanOrEqual(10000);
    expect(Math.max(...model.stateTree.map((node) => node.depth))).toBeLessThanOrEqual(32);
  });

  test.each([
    {
      name: "whole store",
      text: "app.counter=9",
      expected: { key: "app.counter", value: 9 },
    },
    {
      name: "nested field",
      text: 'app.counter["nested"]["label"]="bye"',
      expected: {
        key: "app.counter",
        value: { count: 3, nested: { label: "bye" }, items: [true, null] },
      },
    },
    {
      name: "array item",
      text: 'app.counter["items"][0]=false',
      expected: {
        key: "app.counter",
        value: { count: 3, nested: { label: "hi" }, items: [false, null] },
      },
    },
    {
      name: "unknown store passes through",
      text: "other.key=1",
      expected: { key: "other.key", value: 1 },
    },
  ])("applyStateEdit $name", ({ text, expected }) => {
    expect(applyStateEdit(state, text)).toEqual(expected);
  });
});
