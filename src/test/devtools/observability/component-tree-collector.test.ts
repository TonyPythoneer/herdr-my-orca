import { expect, test, vi } from "vite-plus/test";
import { MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import {
  createComponentTreeCollector,
  type ComponentTreeCollector,
} from "@/devtools/observability/component-tree";

const SOURCE = "src/app/example.tsx#L1:C1";
const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 7 };

function collector(options: Parameters<typeof createComponentTreeCollector>[0] = {}) {
  const instance = createComponentTreeCollector({
    sourceFiles: ["src/app/example.tsx"],
    staticIds: ["header--close-tab"],
    idPrefixes: ["header--tab-active-"],
    ...options,
  });
  instance.setRecording(true);
  return instance;
}

function marked(instance: ComponentTreeCollector, builder: object, sourceId: unknown = SOURCE) {
  instance.captureView(view, () =>
    instance.markBuilder(builder, { kind: "div", sourceId: sourceId as string }),
  );
  return builder;
}

test("unapproved sources never mark a builder", () => {
  const instance = collector();
  const results = instance.captureView(view, () => {
    const numeric = {};
    const foreign = {};
    const huge = {};
    const approved = {};
    instance.markBuilder(numeric, { kind: "div", sourceId: 42 as unknown as string });
    instance.markBuilder(foreign, { kind: "div", sourceId: "src/other/x.tsx#L1:C1" });
    instance.markBuilder(huge, { kind: "div", sourceId: `${SOURCE}${"x".repeat(512)}` });
    instance.markBuilder(approved, { kind: "div", sourceId: SOURCE });
    return {
      numeric: instance.hasNativeNode(numeric),
      foreign: instance.hasNativeNode(foreign),
      huge: instance.hasNativeNode(huge),
      approved: instance.hasNativeNode(approved),
    };
  });
  expect(results).toEqual({
    numeric: false,
    foreign: false,
    huge: false,
    approved: true,
  });
});

test("marks outside a capture are ignored", () => {
  const instance = collector();
  const builder = {};
  expect(instance.markBuilder(builder, { kind: "div", sourceId: SOURCE })).toBe(builder);
  instance.markSemanticId(builder, "header--close-tab");
  instance.markJsx(builder, "div", SOURCE);
  instance.markComponent(builder, "Card", SOURCE);
  instance.attachChild(builder, {});
  expect(instance.hasNativeNode(builder)).toBe(false);
  expect(instance.nodeReference(builder)).toBeUndefined();
  expect(instance.nativeSourceId(builder)).toBeUndefined();
});

test("an identity outside the core roles captures nothing", () => {
  const instance = collector();
  const builder = {};
  const result = instance.captureView({ roleId: "not-a-role", runtimeInstanceId: 7 }, () => {
    instance.markBuilder(builder, { kind: "div", sourceId: SOURCE });
    return "done";
  });
  expect(result).toBe("done");
  expect(instance.snapshot().views).toHaveLength(0);
});

test("a full node budget drops extra callsites without failing the render", () => {
  const instance = collector({ limits: { maxNodes: 1 } });
  instance.captureView(view, () => {
    const first = {};
    const second = {};
    instance.markBuilder(first, { kind: "div", sourceId: SOURCE });
    instance.markJsx(first, "div", SOURCE);
    instance.markBuilder(second, { kind: "div", sourceId: SOURCE });
    instance.markJsx(second, "div", SOURCE);
    instance.markComponent(first, "Card", SOURCE);
    return first;
  });
  const snapshotView = instance.snapshot().views[0];
  expect(snapshotView?.droppedJsxCallsites).toBe(2);
  expect(snapshotView?.jsxCallsites).toHaveLength(1);
});

test("an over-budget attachment marks the parent opaque", () => {
  let now = 1000;
  const spy = vi.spyOn(Date, "now").mockImplementation(() => now);
  let instance: ComponentTreeCollector;
  try {
    instance = collector();
    instance.captureView(view, () => {
      const parent = {};
      const child = {};
      instance.markBuilder(parent, { kind: "div", sourceId: SOURCE });
      instance.markBuilder(child, { kind: "div", sourceId: SOURCE });
      now += 100;
      for (let index = 0; index < 130; index++) instance.attachChild(parent, child);
      return parent;
    });
  } finally {
    spy.mockRestore();
  }
  const snapshotView = instance.snapshot().views[0];
  expect(snapshotView?.droppedAttachments).toBeGreaterThanOrEqual(1);
  expect(snapshotView?.nodes[0]?.coverage).toBe("opaque");
});

test("bounds references are validated during and after a capture", () => {
  const instance = collector();
  let reference: { runtimeInstanceId: number; renderId: number; nodeId: number } | undefined;
  instance.captureView(view, () => {
    const builder = {};
    instance.markBuilder(builder, { kind: "div", sourceId: SOURCE });
    reference = instance.nodeReference(builder);
    instance.recordBounds(undefined, { x: 0, y: 0, width: 2, height: 2 });
    instance.recordBounds(reference, { x: "no", y: 0, width: 2, height: 2 });
    instance.recordBounds({ ...reference, nodeId: 99 }, { x: 0, y: 0, width: 2, height: 2 });
    instance.recordBounds(reference, { x: 1, y: 2, width: 3, height: 4 });
    return builder;
  });
  const renderId = reference?.renderId;
  expect(instance.rootIdFor(7, renderId ?? -1)).toBe(1);
  expect(instance.rootIdFor(7, (renderId ?? 0) + 1)).toBeUndefined();
  instance.recordBounds(
    { ...reference, renderId: (renderId ?? 0) + 1 },
    {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    },
  );
  expect(instance.snapshot().views[0]?.nodes[0]?.bounds).toEqual({
    x: 1,
    y: 2,
    width: 3,
    height: 4,
  });
});

test("pending bounds from an older render are discarded", () => {
  const instance = collector();
  let firstRender: { runtimeInstanceId: number; renderId: number; nodeId: number } | undefined;
  instance.captureView(view, () => {
    const builder = {};
    instance.markBuilder(builder, { kind: "div", sourceId: SOURCE });
    firstRender = instance.nodeReference(builder);
    return builder;
  });
  instance.recordBounds(firstRender, { x: 5, y: 5, width: 5, height: 5 });
  instance.captureView(view, () => null);
  const bounds = instance.snapshot().views[0]?.nodes[0]?.bounds;
  expect(bounds).toBeUndefined();
});

test("pending bounds update a node only when they differ", () => {
  const instance = collector();
  let reference: { runtimeInstanceId: number; renderId: number; nodeId: number } | undefined;
  instance.captureView(view, () => {
    const builder = {};
    instance.markBuilder(builder, { kind: "div", sourceId: SOURCE });
    reference = instance.nodeReference(builder);
    instance.recordBounds(reference, { x: 1, y: 1, width: 1, height: 1 });
    return builder;
  });
  const before = instance.snapshot().views[0]?.nodes[0];
  instance.recordBounds(reference, { x: 1, y: 1, width: 1, height: 1 });
  expect(instance.snapshot().views[0]?.nodes[0]).toBe(before);
  instance.recordBounds(reference, { x: 2, y: 2, width: 2, height: 2 });
  expect(instance.snapshot().views[0]?.nodes[0]?.bounds).toEqual({
    x: 2,
    y: 2,
    width: 2,
    height: 2,
  });
});

test("a throwing state reader keeps the render result", () => {
  const instance = collector();
  const result = instance.captureView(
    view,
    () => "kept",
    () => {
      throw new Error("state unavailable");
    },
  );
  expect(result).toBe("kept");
  expect(instance.snapshot().views).toHaveLength(0);
});

test("the oldest view is evicted when the view budget is full", () => {
  const instance = collector({ limits: { maxViews: 1 } });
  instance.captureView({ roleId: MOD__HEADER_ID, runtimeInstanceId: 7 }, () => null);
  instance.captureView({ roleId: MOD__HEADER_ID, runtimeInstanceId: 8 }, () => null);
  const snapshot = instance.snapshot();
  expect(snapshot.droppedViews).toBe(1);
  expect(snapshot.views.map((candidate) => candidate.runtimeInstanceId)).toEqual([8]);
});

test("semantic prefix matches are cached and eventually cleared", () => {
  const instance = collector();
  instance.captureView(view, () => {
    const builder = {};
    instance.markBuilder(builder, { kind: "div", sourceId: SOURCE });
    instance.markSemanticId(builder, "header--tab-active-7");
    instance.markSemanticId(builder, "header--tab-active-7");
    for (let index = 0; index < 4100; index++)
      instance.markSemanticId(builder, `header--tab-active-${index}`);
    instance.markSemanticId(builder, "header--unlisted");
    return builder;
  });
  const node = instance.snapshot().views[0]?.nodes[0];
  expect(node?.kind).toBe("div");
  expect("semanticId" in (node ?? {})).toBe(true);
});

test("picking validates references before recording candidates", () => {
  const instance = collector();
  let reference: { runtimeInstanceId: number; renderId: number; nodeId: number } | undefined;
  instance.captureView(view, () => {
    const builder = {};
    instance.markBuilder(builder, { kind: "div", sourceId: SOURCE });
    reference = instance.nodeReference(builder);
    return builder;
  });
  instance.setPicking(true);
  expect(instance.isPicking()).toBe(true);
  instance.recordHover(undefined, true);
  instance.recordHover({ runtimeInstanceId: 0, renderId: 1, nodeId: 1 }, true);
  instance.recordHover({ ...(reference as never), renderId: 99 }, true);
  expect(instance.snapshot().picker.candidates).toEqual([]);
  instance.recordHover(reference, true);
  expect(instance.snapshot().picker.candidates).toHaveLength(1);
  instance.recordHover(reference, false);
  expect(instance.snapshot().picker.candidates).toHaveLength(0);
  instance.recordHover(reference, true);
  instance.pinHover(undefined);
  instance.pinHover(reference);
  instance.pinHover(reference);
  expect(instance.snapshot().picker.candidates[0]?.pinned).toBe(true);
  instance.recordHover(reference, false);
  expect(instance.snapshot().picker.candidates).toHaveLength(1);
  const throwing = Object.defineProperty(
    { runtimeInstanceId: 7, renderId: reference?.renderId, nodeId: 1 },
    "nodeId",
    {
      get(): number {
        throw new Error("unreadable");
      },
    },
  );
  expect(() => instance.recordHover(throwing, true)).not.toThrow();
  expect(() => instance.pinHover(throwing)).not.toThrow();
  instance.setPicking(false);
  expect(instance.snapshot().picker.candidates).toHaveLength(1);
  instance.clearPickCandidates();
  expect(instance.snapshot().picker.candidates).toEqual([]);
});

test.each([
  { hovers: 1, publishes: 0 },
  { hovers: 100, publishes: 0 },
])("hover never publishes a snapshot ($hovers hovers)", ({ hovers, publishes }) => {
  const instance = collector();
  let reference: { runtimeInstanceId: number; renderId: number; nodeId: number } | undefined;
  instance.captureView(view, () => {
    const builder = {};
    instance.markBuilder(builder, { kind: "div", sourceId: SOURCE });
    instance.markComponent(builder, "Card", SOURCE);
    reference = instance.nodeReference(builder);
    return builder;
  });
  instance.setPicking(true);
  let notified = 0;
  const unsubscribe = instance.subscribe(() => {
    notified += 1;
  });
  for (let index = 0; index < hovers; index++) {
    instance.recordHover(reference, true);
    instance.recordHover(reference, false);
  }
  instance.recordHover(reference, true);
  expect(notified).toBe(publishes);
  expect(instance.snapshot().picker.candidates).toHaveLength(1);
  expect(reference && instance.pickLabel(reference)).toBe("Card");
  instance.pinHover(reference);
  expect(notified).toBe(1);
  unsubscribe();
});

test("the candidate budget drops the oldest unpinned hover", () => {
  const instance = collector();
  const references: Array<{ runtimeInstanceId: number; renderId: number; nodeId: number }> = [];
  for (const runtimeInstanceId of [7, 8, 9]) {
    instance.captureView({ roleId: MOD__HEADER_ID, runtimeInstanceId }, () => {
      let previous: object | undefined;
      let root: object | undefined;
      for (let index = 0; index < 32; index++) {
        const builder = {};
        instance.markBuilder(builder, { kind: "div", sourceId: SOURCE });
        instance.markComponent(builder, `Card${runtimeInstanceId}-${index}`, SOURCE);
        if (previous) instance.attachChild(previous, builder);
        else root = builder;
        previous = builder;
        const reference = instance.nodeReference(builder);
        if (reference) references.push(reference);
      }
      return root;
    });
  }
  instance.setPicking(true);
  for (const reference of references.slice(0, 64)) instance.recordHover(reference, true);
  instance.recordHover(references[64], true);
  const snapshot = instance.snapshot();
  expect(snapshot.picker.candidates).toHaveLength(64);
  expect(snapshot.picker.droppedCandidates).toBe(1);
  expect(snapshot.picker.candidates.some((candidate) => candidate.pinned)).toBe(false);
});
