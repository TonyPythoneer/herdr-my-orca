import { describe, expect, test } from "vite-plus/test";
import { MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import type {
  ComponentTreeJsxCallsite,
  ComponentTreeSnapshot,
  ComponentTreeView,
} from "@/vite-plus/inject/observability/component-tree";
import type { ComponentInspection } from "@/vite-plus/inject/observability/component-inspection";
import type { ObservationRecordingSnapshot } from "@/vite-plus/inject/observability/recorder";
import { createDevtoolsModel } from "@/vite-plus/inject/devtools/devtools-model";

const inspection: ComponentInspection = {
  name: "OButton",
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
    name: "OButton",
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
      expected: ['id = "a"  ‹passed›', 'size = "sm"  ‹passed›', 'variant = "ghost"  ‹default›'],
    },
    {
      panel: "styles",
      expected: [
        "selection size=sm variant=ghost",
        "compounds 1",
        "base.radius = 6  ‹app.config›",
        "base.height = 20  ‹variant›",
      ],
    },
    { panel: "items", expected: ['0 = {id: "one"}', "total = 80"] },
    { panel: "slots", expected: ["item = itemSlot"] },
    {
      panel: "form",
      expected: ['branch = "x"', "error branch: Required", "submitting = false"],
    },
  ] as const)("the $panel panel lists $expected", ({ panel, expected }) => {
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
          OButton: "src/app/components/button.tsx",
          OSwitch: "src/app/components/OSwitch.herdr",
        },
      } as never,
    });
    expect(model.registry).toEqual([
      {
        name: "OButton",
        file: "src/app/components/button.tsx",
        uses: 2,
        variants: "variant: solid | ghost; size: sm | md",
      },
      { name: "OSwitch", file: "src/app/components/OSwitch.herdr", uses: 0, variants: "" },
    ]);
  });
});
