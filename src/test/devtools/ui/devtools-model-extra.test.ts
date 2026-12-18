import { expect, test } from "vite-plus/test";
import { MOD__DEVTOOLS_ID, MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import type {
  ComponentTreeJsxCallsite,
  ComponentTreeSnapshot,
  ComponentTreeView,
} from "@/devtools/observability/component-tree";
import type { ObservationRecordingSnapshot } from "@/devtools/observability/recorder";
import type { ObservationEvent, ObservationTarget } from "@/devtools/observability/contracts";
import type { DevtoolsRow, DevtoolsSelection } from "@/devtools/ui/devtools-view.types";
import {
  ancestorKeys,
  createDevtoolsModel,
  matchesQuery,
  sameSelection,
  treeRowOpen,
} from "@/devtools/ui/devtools-model";

type NodeSpec = Record<string, unknown> & { nodeId: number };

const node = (nodeId: number, overrides: NodeSpec = {}): ComponentTreeView["nodes"][number] =>
  ({
    nodeId,
    kind: "div",
    sourceId: `src/app/x.tsx#L${nodeId}:C1`,
    childIds: [],
    coverage: "observed",
    ...overrides,
  }) as ComponentTreeView["nodes"][number];

const callsite = (
  overrides: Partial<ComponentTreeJsxCallsite> & { instanceId: number; nodeId: number },
): ComponentTreeJsxCallsite =>
  ({
    kind: "component",
    sourceId: `src/app/x.tsx#L${overrides.instanceId}:C9`,
    ...overrides,
  }) as ComponentTreeJsxCallsite;

const view = (overrides: Partial<ComponentTreeView> = {}): ComponentTreeView =>
  ({
    roleId: MOD__HEADER_ID,
    runtimeInstanceId: 1,
    renderId: 1,
    rootId: 10,
    nodes: [node(10, { childIds: [11] }), node(11)],
    jsxCallsites: [],
    droppedNodes: 0,
    droppedAttachments: 0,
    droppedJsxCallsites: 0,
    ...overrides,
  }) as ComponentTreeView;

const snapshot = (
  views: readonly ComponentTreeView[],
  picker: Partial<ComponentTreeSnapshot["picker"]> = {},
): ComponentTreeSnapshot =>
  ({
    revision: 1,
    views,
    droppedViews: 0,
    picker: { enabled: false, candidates: [], droppedCandidates: 0, ...picker },
  }) as ComponentTreeSnapshot;

const event = (sequence: number, target: ObservationTarget): ObservationEvent =>
  ({
    sequence,
    timestampMs: sequence,
    kind: "view.render",
    target,
    durationMs: 0,
    outcome: "success",
  }) as ObservationEvent;

const recording = (events: readonly ObservationEvent[]): ObservationRecordingSnapshot =>
  ({
    schemaVersion: 1,
    buildId: "test",
    profile: "debug",
    runtimeId: "test",
    clock: "wall-clock-epoch-ms",
    startedAtMs: 0,
    droppedEvents: 0,
    events,
  }) as ObservationRecordingSnapshot;

test("changed props are starred in the inspected values", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([
      view({
        jsxCallsites: [
          callsite({
            instanceId: 1,
            nodeId: 10,
            props: { label: "one", count: 2 },
            changedProps: ["label"],
          }),
        ],
      }),
    ]),
    recording: recording([]),
    mode: "components",
    query: "",
    selection: {
      kind: "jsx",
      runtimeInstanceId: 1,
      renderId: 1,
      instanceId: 1,
      nodeId: 10,
      jsxSourceId: "src/app/x.tsx#L1:C9",
    },
  });
  expect(model.details?.props).toEqual([
    { key: "label", text: "one", kind: "other", changed: true, copyText: "one" },
    { key: "count", text: "2", kind: "number", copyText: "2" },
  ]);
  expect(model.details?.editTarget).toEqual({ kind: "jsx", sourceId: "src/app/x.tsx#L1:C9" });
});

test("a callsite without a builder node reports an unavailable builder", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([
      view({
        jsxCallsites: [callsite({ instanceId: 2, nodeId: 77 })],
      }),
    ]),
    recording: recording([]),
    mode: "components",
    query: "unavailable",
  });
  const row = model.rows.find(
    (candidate) => candidate.selection.kind === "jsx" && candidate.selection.nodeId === 77,
  );
  expect(row?.description).toContain("Builder unavailable");
  expect(row?.coverage).toBe("unobserved");
  expect(row?.semanticId).toBeUndefined();
});

test("an unobserved builder selection carries no source identity", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([
      view({
        nodes: [node(10, { kind: "unobserved", childIds: [] })],
        jsxCallsites: [],
      }),
    ]),
    recording: recording([]),
    mode: "builders",
    query: "",
    selection: { kind: "builder", runtimeInstanceId: 1, renderId: 1, nodeId: 10 },
  });
  expect(model.details?.builderSourceId).toBeUndefined();
  expect(model.details?.editTarget).toBeUndefined();
  expect(model.details?.builder).toBeUndefined();
});

test("a cyclic child list is walked once", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([
      view({
        nodes: [node(10, { childIds: [11] }), node(11, { childIds: [10] })],
      }),
    ]),
    recording: recording([]),
    mode: "builders",
    query: "",
    expanded: new Set(["div #10@0"]),
  });
  const builderRows = model.rows;
  expect(builderRows).toHaveLength(2);
});

test("undefined child references are skipped", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([
      view({
        nodes: [
          node(10, { childIds: [undefined as unknown as number, 11] }),
          node(11, { childIds: [undefined as unknown as number] }),
        ],
      }),
    ]),
    recording: recording([]),
    mode: "builders",
    query: "",
    expanded: new Set(["div #10@0"]),
  });
  expect(model.rows).toHaveLength(2);
});

test("a root outside the node list still shows its callsites", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([
      view({
        rootId: 99,
        nodes: [node(50)],
        jsxCallsites: [callsite({ instanceId: 3, nodeId: 50 })],
      }),
    ]),
    recording: recording([]),
    mode: "components",
    query: "x.tsx",
  });
  expect(model.rows.some((row) => row.selection.kind === "jsx")).toBe(true);
});

test("tree helpers handle empty keys and queries", () => {
  expect(treeRowOpen({ nodeId: 1 } as DevtoolsRow, new Set())).toBe(false);
  expect([...ancestorKeys(undefined)]).toEqual([]);
  expect(matchesQuery({ group: "g", label: "l" } as DevtoolsRow, "  ")).toBe(true);
});

test("selection equality distinguishes kinds, sources and instances", () => {
  const base = { runtimeInstanceId: 1, renderId: 1, nodeId: 10 } as const;
  const jsx = { ...base, kind: "jsx", instanceId: 1 } as DevtoolsSelection;
  const builder = { ...base, kind: "builder" } as DevtoolsSelection;
  const layout = { ...base, kind: "layout", layoutId: "a" } as DevtoolsSelection;
  expect(sameSelection(jsx, builder)).toBe(false);
  expect(sameSelection(jsx, layout)).toBe(false);
  expect(sameSelection(layout, { ...layout, layoutId: "b" })).toBe(false);
  expect(sameSelection({ ...jsx, instanceId: 2, renderId: 1 } as DevtoolsSelection, jsx)).toBe(
    false,
  );
  expect(
    sameSelection(
      { ...jsx, jsxSourceId: "a", renderId: 2 } as DevtoolsSelection,
      { ...jsx, jsxSourceId: "b", renderId: 3 } as DevtoolsSelection,
    ),
  ).toBe(false);
  expect(
    sameSelection(
      { ...jsx, renderId: 2, builderSourceId: "s", semanticId: "x" } as DevtoolsSelection,
      { ...jsx, renderId: 3, builderSourceId: "s", semanticId: "x" } as DevtoolsSelection,
    ),
  ).toBe(true);
});

test("an unmatched selection leaves the details empty", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([view()]),
    recording: recording([]),
    mode: "components",
    query: "",
    selection: { kind: "builder", runtimeInstanceId: 9, renderId: 9, nodeId: 9 },
  });
  expect(model.details).toBeUndefined();
  expect(model.selectedRow).toBeUndefined();
});

test("event details cover every observed target kind", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([view()]),
    recording: recording([
      event(1, { kind: "task", taskId: 1, sourceId: "src/task.ts" }),
      event(2, {
        kind: "invalidation-callsite",
        sourceId: "src/app/x.ts#L1:C1",
        causeActionId: "save-options",
      }),
      event(3, { kind: "invalidation-callsite", sourceId: "src/app/x.ts#L2:C1" }),
      event(4, { kind: "user-action", actionId: "toggle" }),
      event(5, { kind: "store-action", actionId: "write" }),
      event(6, { kind: "storage-operation", operationId: "read" }),
    ]),
    mode: "events",
    query: "",
  });
  expect(model.events.map((row) => row.detail)).toEqual([
    "src/task.ts",
    "src/app/x.ts#L1:C1 ← save-options",
    "src/app/x.ts#L2:C1",
    "user action",
    "store action",
    "storage operation",
  ]);
});

test("devtools-internal events stay out of the public feed", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([view()]),
    recording: recording([
      event(1, { kind: "task", taskId: 1, sourceId: "src/task.ts" }),
      event(2, {
        kind: "component",
        symbolId: "src/app/devtools/x.tsx#L1:C1",
        callId: 1,
        ownerView: { roleId: MOD__DEVTOOLS_ID, runtimeInstanceId: 2 },
      }),
    ]),
    mode: "events",
    query: "",
  });
  expect(model.events.map((row) => row.sequence)).toEqual([1]);
});

test("a picker candidate on an unobserved node is dropped", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([view({ nodes: [node(10, { kind: "unobserved", childIds: [] })] })], {
      enabled: true,
      candidates: [{ reference: { runtimeInstanceId: 1, renderId: 1, nodeId: 10 }, pinned: false }],
    }),
    recording: recording([]),
    mode: "components",
    query: "",
  });
  expect(model.picker.candidates).toEqual([]);
  expect(model.details).toBeUndefined();
});

test("a single enabled picker candidate previews its named component", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([view()], {
      enabled: true,
      candidates: [{ reference: { runtimeInstanceId: 1, renderId: 1, nodeId: 10 }, pinned: true }],
    }),
    recording: recording([]),
    mode: "components",
    query: "",
  });
  expect(model.picker.candidates).toHaveLength(1);
  expect(model.picker.candidates[0]?.label).toBe("Header");
  expect(model.details?.title).toBe("Header");
  expect(model.details?.builderSourceId).toBe("src/app/x.tsx#L10:C1");
});

test("collecting outside the components mode hides the rows", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([view()]),
    recording: recording([]),
    mode: "builders",
    query: "",
    collecting: true,
  });
  expect(model.rows).toEqual([]);
  expect(model.collecting).toBe(true);
});

test("details state rows carry pretty JSON, kinds and whole-state copy text", () => {
  const model = createDevtoolsModel({
    snapshot: snapshot([
      view({
        state: {
          closed: "false",
          timers: "[\n  1\n]",
          visibilityControllers: '{\n  "sidebar": {\n    "open": true\n  }\n}',
          stop: "[function stop — not JSON-serializable]",
          navAsked: "[undefined — not JSON-serializable]",
          activeTabId: '"tb2"',
          nativeHeaderWidth: "811",
          pressedTabIndex: "null",
        },
        changedState: ["closed"],
      }),
    ]),
    recording: recording([]),
    mode: "builders",
    query: "",
    selection: { kind: "builder", runtimeInstanceId: 1, renderId: 1, nodeId: 10 },
  });
  expect(model.details?.state?.map(({ key, kind, changed }) => ({ key, kind, changed }))).toEqual([
    { key: "closed", kind: "boolean", changed: true },
    { key: "timers", kind: "array", changed: undefined },
    { key: "visibilityControllers", kind: "object", changed: undefined },
    { key: "stop", kind: "function", changed: undefined },
    { key: "navAsked", kind: "undefined", changed: undefined },
    { key: "activeTabId", kind: "string", changed: undefined },
    { key: "nativeHeaderWidth", kind: "number", changed: undefined },
    { key: "pressedTabIndex", kind: "null", changed: undefined },
  ]);
  expect(model.details?.state?.[2]?.text).toContain('"sidebar"');
  expect(model.details?.state?.[2]?.copyText).toBe(model.details?.state?.[2]?.text);
  expect(JSON.parse(model.details?.stateCopyText ?? "{}")).toEqual({
    closed: false,
    timers: [1],
    visibilityControllers: { sidebar: { open: true } },
    stop: "[function stop — not JSON-serializable]",
    navAsked: "[undefined — not JSON-serializable]",
    activeTabId: "tb2",
    nativeHeaderWidth: 811,
    pressedTabIndex: null,
  });
});
