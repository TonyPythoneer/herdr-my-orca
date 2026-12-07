import { expect, test, vi } from "vitest";
import { MOD__HEADER_ID } from "@/config/definitions/mod-ids";
import {
  HEADER__NEW_TAB_MENU_TRIGGER_ID,
  HEADER__TAB_ACTIVE_ID_PREFIX,
  HEADER__TAB_ID_PREFIX,
} from "@/config/definitions/ui-ids/header-ids";
import { createComponentTreeCollector } from "@/observability/component-tree";

const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 1 };
const sourceId = "src/ui/example.tsx#L5:C2";
const childSourceId = "src/ui/example.tsx#L9:C3";

function createCollector(limits?: { maxViews?: number; maxNodes?: number; maxDepth?: number }) {
  return createComponentTreeCollector({
    sourceFiles: ["src/ui/example.tsx"],
    staticIds: [HEADER__NEW_TAB_MENU_TRIGGER_ID],
    idPrefixes: [HEADER__TAB_ID_PREFIX, HEADER__TAB_ACTIVE_ID_PREFIX],
    limits,
  });
}

test.each([
  {
    name: "only publishes builders connected by proven attachments to the returned root",
    root: "first",
    child: "second",
    expected: [
      { nodeId: 2, sourceId, childIds: [3], coverage: "observed" },
      { nodeId: 3, sourceId, childIds: [], coverage: "observed" },
    ],
  },
  {
    name: "drops disconnected builders even when they were created first",
    root: "disconnected",
    child: undefined,
    expected: [{ nodeId: 1, sourceId: childSourceId, childIds: [], coverage: "observed" }],
  },
  {
    name: "marks unobserved attachments as opaque without inferring ancestry",
    root: "first",
    child: "unobserved",
    expected: [{ nodeId: 2, sourceId, childIds: [], coverage: "opaque" }],
  },
  {
    name: "uses an unobserved placeholder when the returned root has no metadata",
    root: "unobserved",
    child: undefined,
    expected: [{ nodeId: 0, childIds: [], coverage: "unobserved" }],
  },
] as const)("$name", ({ root, child, expected }) => {
  const collector = createCollector();
  const builders = { disconnected: {}, first: {}, second: {}, unobserved: {} };

  const result = collector.captureView(view, () => {
    collector.markBuilder(builders.disconnected, { kind: "div", sourceId: childSourceId });
    collector.markBuilder(builders.first, { kind: "div", sourceId });
    collector.markBuilder(builders.second, { kind: "div", sourceId });
    if (child) collector.attachChild(builders.first, builders[child]);
    return builders[root];
  });

  expect(result).toBe(builders[root]);
  const snapshot = collector.snapshot().views[0];
  expect(snapshot?.rootId).toBe(expected[0].nodeId);
  expect(snapshot?.nodes).toMatchObject(expected);
});

test("associates a component callsite with its returned builder without losing children", () => {
  const collector = createCollector();

  collector.captureView(view, () => {
    const root = collector.markBuilder({}, { kind: "div", sourceId });
    const child = collector.markBuilder({}, { kind: "span", sourceId });
    collector.attachChild(root, child);
    return collector.markBuilder(root, { kind: "component", sourceId: childSourceId });
  });

  expect(collector.snapshot().views[0]?.nodes).toMatchObject([
    { nodeId: 1, kind: "component", sourceId: childSourceId, childIds: [2] },
    { nodeId: 2, kind: "span", sourceId, childIds: [] },
  ]);
});

test.each(["failure", "replacement", "close", "superseded", "closed during render"] as const)(
  "%s preserves the correct view lifecycle",
  (outcome) => {
    const collector = createCollector();
    const root = {};
    const error = new Error("render failed");
    const first = () => collector.markBuilder(root, { kind: "div", sourceId });
    const second = () => collector.markBuilder({}, { kind: "button", sourceId: childSourceId });
    collector.captureView(view, first);
    const original = collector.snapshot();

    switch (outcome) {
      case "failure": {
        const failedRender = () =>
          collector.captureView(view, () => {
            second();
            throw error;
          });
        expect(failedRender).toThrow(error);
        expect(collector.snapshot()).toBe(original);
        break;
      }
      case "replacement":
        collector.captureView(view, second);
        expect(collector.snapshot().views).toMatchObject([
          { runtimeInstanceId: 1, renderId: 2, nodes: [{ sourceId: childSourceId }] },
        ]);
        break;
      case "close":
        collector.closeView(1);
        expect(collector.snapshot().views).toEqual([]);
        break;
      case "superseded":
        collector.captureView(view, () => {
          const staleRoot = first();
          collector.captureView(view, second);
          return staleRoot;
        });
        expect(collector.snapshot().views).toMatchObject([
          { runtimeInstanceId: 1, renderId: 3, nodes: [{ sourceId: childSourceId }] },
        ]);
        break;
      case "closed during render":
        collector.captureView(view, () => {
          const staleRoot = second();
          collector.closeView(1);
          return staleRoot;
        });
        expect(collector.snapshot().views).toEqual([]);
        break;
    }
  },
);

test("a rejected asynchronous render preserves the prior snapshot and rejection", async () => {
  const collector = createCollector();
  collector.captureView(view, () => collector.markBuilder({}, { kind: "div", sourceId }));
  const original = collector.snapshot();
  const error = new Error("async render failed");
  const render = async () => {
    collector.markBuilder({}, { kind: "button", sourceId: childSourceId });
    throw error;
  };

  const result: unknown = Reflect.apply(collector.captureView, collector, [view, render]);
  const immediate = collector.snapshot();

  await expect(result).rejects.toBe(error);
  expect(immediate).toBe(original);
  expect(collector.snapshot()).toBe(original);
});

test.each(["plain object", "get-only Proxy"] as const)(
  "a %s thenable preserves the prior snapshot without calling then",
  (kind) => {
    const collector = createCollector();
    collector.captureView(view, () => collector.markBuilder({}, { kind: "div", sourceId }));
    const original = collector.snapshot();
    const then = vi.fn((_: unknown, reject: (error: Error) => void) => {
      reject(new Error("async render failed"));
    });
    const thenable =
      kind === "plain object"
        ? { then }
        : new Proxy({}, { get: (_, key) => (key === "then" ? then : undefined) });
    const render = () =>
      collector.markBuilder(thenable, { kind: "button", sourceId: childSourceId });

    const result: unknown = Reflect.apply(collector.captureView, collector, [view, render]);

    expect(result).toBe(thenable);
    expect(then).not.toHaveBeenCalled();
    expect(collector.snapshot()).toBe(original);
  },
);

test("closing a view while inspecting its render result prevents publication", () => {
  const collector = createCollector();
  collector.captureView(view, () => collector.markBuilder({}, { kind: "div", sourceId }));
  const builder = {
    get then(): undefined {
      collector.closeView(view.runtimeInstanceId);
      return undefined;
    },
  };

  const result = collector.captureView(view, () =>
    collector.markBuilder(builder, { kind: "button", sourceId: childSourceId }),
  );

  expect(result).toBe(builder);
  expect(collector.snapshot()).toMatchObject({ revision: 2, views: [] });
});

test.each([
  {
    name: "node capacity",
    limits: { maxNodes: 2 },
    expectedNodes: [
      { nodeId: 1, childIds: [2], coverage: "opaque" },
      { nodeId: 2, childIds: [], coverage: "opaque" },
    ],
    droppedNodes: 1,
  },
  {
    name: "depth capacity",
    limits: { maxDepth: 1 },
    expectedNodes: [{ nodeId: 1, childIds: [], coverage: "opaque" }],
    droppedNodes: 2,
  },
])("reports when $name cuts the returned tree", ({ limits, expectedNodes, droppedNodes }) => {
  const collector = createCollector(limits);

  collector.captureView(view, () => {
    const root = collector.markBuilder({}, { kind: "div", sourceId });
    const child = collector.markBuilder({}, { kind: "div", sourceId });
    const leaf = collector.markBuilder({}, { kind: "div", sourceId });
    collector.attachChild(root, child);
    collector.attachChild(root, leaf);
    collector.attachChild(child, leaf);
    return root;
  });

  expect(collector.snapshot().views[0]).toMatchObject({ droppedNodes, nodes: expectedNodes });
});

test("evicts the least recently rendered view at capacity", () => {
  const collector = createCollector({ maxViews: 2 });
  const render = () => collector.markBuilder({}, { kind: "div", sourceId });

  for (const runtimeInstanceId of [1, 2, 1, 3]) {
    collector.captureView({ ...view, runtimeInstanceId }, render);
  }

  expect(collector.snapshot()).toMatchObject({
    droppedViews: 1,
    views: [
      { runtimeInstanceId: 1, renderId: 3 },
      { runtimeInstanceId: 3, renderId: 4 },
    ],
  });
});

test("caps stored attachments and reports the omitted link", () => {
  const collector = createCollector({ maxNodes: 3 });

  collector.captureView(view, () => {
    const root = collector.markBuilder({}, { kind: "div", sourceId });
    const child = collector.markBuilder({}, { kind: "div", sourceId });
    const leaf = collector.markBuilder({}, { kind: "div", sourceId });
    collector.attachChild(root, child);
    collector.attachChild(root, child);
    collector.attachChild(child, root);
    collector.attachChild(child, child);
    collector.attachChild(child, leaf);
    return root;
  });

  expect(collector.snapshot().views[0]).toMatchObject({
    droppedAttachments: 1,
    nodes: [
      { nodeId: 1, childIds: [2], coverage: "observed" },
      { nodeId: 2, childIds: [], coverage: "opaque" },
    ],
  });
});

test("cuts cyclic attachments without publishing impossible ancestry", () => {
  const collector = createCollector();

  collector.captureView(view, () => {
    const root = collector.markBuilder({}, { kind: "div", sourceId });
    const child = collector.markBuilder({}, { kind: "div", sourceId });
    collector.attachChild(root, child);
    collector.attachChild(child, root);
    return root;
  });

  expect(collector.snapshot().views[0]?.nodes).toMatchObject([
    { nodeId: 1, childIds: [2], coverage: "observed" },
    { nodeId: 2, childIds: [], coverage: "opaque" },
  ]);
});

test.each([
  {
    input: { x: -1, y: 0, width: 30, height: 15 },
    expected: { x: -1, y: 0, width: 30, height: 15 },
  },
  { input: { x: 0, y: 0, width: 0, height: 0 }, expected: { x: 0, y: 0, width: 0, height: 0 } },
  { input: { x: NaN, y: 0, width: 30, height: 15 }, expected: undefined },
  { input: { x: 0, y: Infinity, width: 30, height: 15 }, expected: undefined },
  { input: { x: 0, y: 0, width: -1, height: 15 }, expected: undefined },
  { input: { x: "file", y: 0, width: 30, height: 15 }, expected: undefined },
  { input: { x: 0, y: 0, width: 30 }, expected: undefined },
])("validates bounds $input", ({ input, expected }) => {
  const collector = createCollector();
  const builder = {};
  const ref = collector.captureView(view, () => {
    collector.markBuilder(builder, { kind: "div", sourceId });
    const ref = collector.nodeReference(builder);
    collector.recordBounds(ref, input);
    expect(collector.nodeReference(builder)).toEqual(ref);
    return builder;
  });

  expect(ref).toBe(builder);
  expect(collector.snapshot().views[0]?.nodes[0]?.bounds).toEqual(expected);
});

test("publishes late bounds only for a current view, render and node", () => {
  const collector = createCollector();
  const builder = {};
  const bounds = { x: 1, y: 2, width: 3, height: 4 };
  const render = () => {
    collector.markBuilder(builder, { kind: "div", sourceId });
    return builder;
  };
  collector.captureView(view, render);
  const ref = collector.snapshot().views[0];
  const stale = { runtimeInstanceId: 1, renderId: 1, nodeId: 1 };
  collector.captureView(view, render);
  const current = { runtimeInstanceId: 1, renderId: 2, nodeId: 1 };
  const beforeBounds = collector.snapshot();

  collector.recordBounds(stale, bounds);
  collector.recordBounds({ ...current, nodeId: 2 }, bounds);
  expect(collector.snapshot()).toBe(beforeBounds);

  collector.recordBounds(current, { ...bounds, label: "private" });
  expect(collector.snapshot().views[0]?.nodes[0]?.bounds).toEqual(bounds);
  expect(ref?.nodes[0]?.bounds).toBeUndefined();

  collector.closeView(1);
  const afterClose = collector.snapshot();
  collector.recordBounds(current, bounds);
  expect(collector.snapshot()).toBe(afterClose);
  expect(collector.nodeReference(builder)).toBeUndefined();
});

test.each([
  { semanticId: HEADER__NEW_TAB_MENU_TRIGGER_ID, expected: HEADER__NEW_TAB_MENU_TRIGGER_ID },
  { semanticId: "header--tab-private-project", expected: HEADER__TAB_ID_PREFIX },
  { semanticId: "header--tab-active-private-project", expected: HEADER__TAB_ACTIVE_ID_PREFIX },
  { semanticId: "/private/user/repo", expected: undefined },
  { semanticId: { toString: () => "private-project" }, expected: undefined },
])("copies only approved semantic IDs or prefixes for $semanticId", ({ semanticId, expected }) => {
  const collector = createCollector();

  collector.captureView(view, () => {
    const input = {
      kind: "button",
      sourceId,
      semanticId,
      label: "private-label",
      text: "private-text",
    };
    return collector.markBuilder({ props: { title: "private-project" } }, input);
  });

  const snapshot = collector.snapshot();
  expect(snapshot.views[0]?.nodes[0]?.semanticId).toBe(expected);
  expect(JSON.stringify(snapshot)).not.toContain("private");
});

test.each([
  { kind: "secret-provider", src: sourceId },
  { kind: "div", src: "/private/user/repo/src/ui/example.tsx#L5:C2" },
  { kind: "div", src: "src/ui/secret-provider.tsx#L5:C2" },
  { kind: "div", src: "src/ui/../ui/example.tsx#L5:C2" },
  { kind: "div", src: "src/ui/example.tsx#L-5:C2" },
  { kind: "div", src: "src/ui/example.tsx#L5:C2\n" },
])("drops unapproved node kinds or source IDs", ({ kind, src }) => {
  const collector = createCollector();

  collector.captureView(view, () => collector.markBuilder({}, { kind, sourceId: src }));

  expect(collector.snapshot().views[0]?.nodes).toEqual([
    { nodeId: 0, kind: "unobserved", childIds: [], coverage: "unobserved" },
  ]);
});

test("publishes frozen metadata copies and isolates subscriber failures", () => {
  const collector = createCollector();
  const listener = vi.fn();
  const brokenListener = vi.fn(() => {
    throw new Error("inspector closed");
  });
  collector.subscribe(brokenListener);
  const unsubscribe = collector.subscribe(listener);
  const originalBounds = { x: 1, y: 2, width: 3, height: 4 };
  const builder = {};
  collector.captureView(view, () => {
    collector.markBuilder(builder, { kind: "div", sourceId });
    collector.recordBounds(collector.nodeReference(builder), originalBounds);
    return builder;
  });
  const snapshot = collector.snapshot();
  const tree = snapshot.views[0];
  const node = tree?.nodes[0];

  for (const value of [
    snapshot,
    snapshot.views,
    tree,
    tree?.nodes,
    node,
    node?.childIds,
    node?.bounds,
  ]) {
    expect(value).toBeDefined();
    expect(Object.isFrozen(value)).toBe(true);
  }
  originalBounds.x = 55;
  expect(node?.bounds?.x).toBe(1);
  expect(snapshot.revision).toBe(1);
  expect(listener).toHaveBeenCalledOnce();
  unsubscribe();
  collector.closeView(1);
  expect(collector.snapshot().revision).toBe(2);
  expect(brokenListener).toHaveBeenCalledTimes(2);
  expect(listener).toHaveBeenCalledOnce();
});

test("pick mode publishes current hover candidates and rejects them after render replacement", () => {
  const collector = createCollector();
  const root = {};
  collector.captureView(view, () => collector.markBuilder(root, { kind: "div", sourceId }));
  const firstView = collector.snapshot().views[0];
  const reference = {
    runtimeInstanceId: view.runtimeInstanceId,
    renderId: firstView!.renderId,
    nodeId: firstView!.rootId,
  };

  const setPicking = Reflect.get(collector, "setPicking");
  const recordHover = Reflect.get(collector, "recordHover");
  const pinHover = Reflect.get(collector, "pinHover");
  expect(typeof setPicking).toBe("function");
  expect(typeof recordHover).toBe("function");
  expect(typeof pinHover).toBe("function");
  if (
    typeof setPicking !== "function" ||
    typeof recordHover !== "function" ||
    typeof pinHover !== "function"
  )
    return;

  let privateGetterReads = 0;
  const privateReference = Object.defineProperty(
    { ...reference, text: "private text", builder: {} },
    "privateValue",
    {
      get() {
        privateGetterReads++;
        throw new Error("private data must not be read");
      },
    },
  );
  Reflect.apply(setPicking, collector, [true]);
  Reflect.apply(recordHover, collector, [privateReference, true]);
  expect(Reflect.get(collector.snapshot(), "picker")).toEqual({
    enabled: true,
    candidates: [{ reference, pinned: false }],
    droppedCandidates: 0,
  });
  expect(JSON.stringify(collector.snapshot())).not.toContain("private text");
  expect(privateGetterReads).toBe(0);

  Reflect.apply(pinHover, collector, [reference]);
  Reflect.apply(recordHover, collector, [reference, false]);
  expect(Reflect.get(collector.snapshot(), "picker")).toEqual({
    enabled: true,
    candidates: [{ reference, pinned: true }],
    droppedCandidates: 0,
  });

  collector.captureView(view, () => collector.markBuilder({}, { kind: "span", sourceId }));
  expect(Reflect.get(collector.snapshot(), "picker")).toEqual({
    enabled: true,
    candidates: [],
    droppedCandidates: 0,
  });
  Reflect.apply(recordHover, collector, [reference, true]);
  expect(Reflect.get(collector.snapshot(), "picker")).toEqual({
    enabled: true,
    candidates: [],
    droppedCandidates: 0,
  });

  const currentView = collector.snapshot().views[0];
  const currentReference = {
    runtimeInstanceId: view.runtimeInstanceId,
    renderId: currentView!.renderId,
    nodeId: currentView!.rootId,
  };
  Reflect.apply(recordHover, collector, [currentReference, true]);
  expect(() =>
    collector.captureView(view, () => {
      collector.markBuilder({}, { kind: "button", sourceId });
      throw new Error("replaced render failed");
    }),
  ).toThrow("replaced render failed");
  expect(Reflect.get(collector.snapshot(), "picker")).toEqual({
    enabled: true,
    candidates: [],
    droppedCandidates: 0,
  });
  expect(collector.snapshot().views[0]?.renderId).toBe(currentView?.renderId);

  Reflect.apply(setPicking, collector, [false]);
  expect(Reflect.get(collector.snapshot(), "picker")).toEqual({
    enabled: false,
    candidates: [],
    droppedCandidates: 0,
  });
});

test("evicting a view also clears its pinned pick candidates", () => {
  const collector = createCollector({ maxViews: 1 });
  const firstView = { roleId: MOD__HEADER_ID, runtimeInstanceId: 1 };
  const secondView = { roleId: MOD__HEADER_ID, runtimeInstanceId: 2 };
  const firstRoot = {};
  collector.captureView(firstView, () =>
    collector.markBuilder(firstRoot, { kind: "div", sourceId }),
  );
  const view = collector.snapshot().views[0];
  const reference = { runtimeInstanceId: 1, renderId: view!.renderId, nodeId: view!.rootId };
  collector.setPicking(true);
  collector.recordHover(reference, true);
  collector.pinHover(reference);

  collector.captureView(secondView, () => collector.markBuilder({}, { kind: "div", sourceId }));

  expect(collector.snapshot().picker.candidates).toEqual([]);
});

test("bounds pick candidates and reports candidates dropped at capacity", () => {
  const collector = createCollector();
  const root = {};
  const children = Array.from({ length: 65 }, () => ({}));
  collector.captureView(view, () => {
    collector.markBuilder(root, { kind: "div", sourceId });
    for (const child of children) {
      collector.markBuilder(child, { kind: "button", sourceId });
      collector.attachChild(root, child);
    }
    return root;
  });
  const captured = collector.snapshot().views[0];
  expect(captured?.nodes).toHaveLength(66);
  if (!captured) return;

  collector.setPicking(true);
  const pinnedNode = captured.nodes[1];
  if (!pinnedNode) return;
  const pinnedReference = {
    runtimeInstanceId: view.runtimeInstanceId,
    renderId: captured.renderId,
    nodeId: pinnedNode.nodeId,
  };
  collector.recordHover(pinnedReference, true);
  collector.pinHover(pinnedReference);
  for (const node of captured.nodes.slice(1))
    collector.recordHover(
      {
        runtimeInstanceId: view.runtimeInstanceId,
        renderId: captured.renderId,
        nodeId: node.nodeId,
      },
      true,
    );

  expect(collector.snapshot().picker.candidates).toHaveLength(64);
  expect(collector.snapshot().picker.candidates[0]).toMatchObject({
    reference: { nodeId: pinnedNode.nodeId },
    pinned: true,
  });
  expect(collector.snapshot().picker.droppedCandidates).toBe(1);
});

test("semantic IDs update only an already observed builder without changing provenance", () => {
  const collector = createCollector();
  const root = {};
  const replacement = {};

  collector.captureView(view, () => {
    collector.markBuilder(root, { kind: "div", sourceId });
    collector.markBuilder(replacement, { kind: "span", sourceId: childSourceId });
    collector.attachChild(root, replacement);
    collector.markSemanticId(replacement, HEADER__NEW_TAB_MENU_TRIGGER_ID);
    collector.markSemanticId({}, HEADER__NEW_TAB_MENU_TRIGGER_ID);
    return root;
  });

  expect(collector.snapshot().views[0]?.nodes).toMatchObject([
    { kind: "div", sourceId, semanticId: undefined, childIds: [2] },
    { kind: "span", sourceId: childSourceId, semanticId: HEADER__NEW_TAB_MENU_TRIGGER_ID },
  ]);
});

test("observation errors preserve native builder identity and successful render results", () => {
  const collector = createCollector();
  const builder = {};
  const input = {
    get kind(): string {
      throw new Error("unreadable");
    },
    sourceId,
  };

  const result = collector.captureView(view, () => collector.markBuilder(builder, input));

  expect(result).toBe(builder);
  expect(collector.snapshot().views[0]?.nodes[0]?.coverage).toBe("unobserved");
});

test.each([
  { roleId: "private-view", runtimeInstanceId: 2 },
  {
    get roleId(): string {
      throw new Error("unreadable view");
    },
    runtimeInstanceId: 2,
  },
])("isolates renders with unapproved or unreadable identities", (unobservedView) => {
  const collector = createCollector();
  const opaque = {};

  collector.captureView(view, () => {
    const root = collector.markBuilder({}, { kind: "div", sourceId });
    const result = collector.captureView(unobservedView, () =>
      collector.markBuilder(opaque, { kind: "div", sourceId: childSourceId }),
    );
    expect(result).toBe(opaque);
    collector.attachChild(root, result);
    return root;
  });

  expect(collector.snapshot().views).toMatchObject([
    { runtimeInstanceId: 1, nodes: [{ sourceId, childIds: [], coverage: "opaque" }] },
  ]);
});

test("caps JSX callsites and publishes only associations to reachable builders", () => {
  const collector = createCollector({ maxNodes: 3 });
  const root = {};
  const unused = {};
  const invalid = "src/ui/secret-provider.tsx#L5:C2";
  const another = "src/ui/example.tsx#L10:C1";
  collector.captureView(view, () => {
    collector.markJsx(unused, "component", another);
    collector.markJsx(root, "component", invalid);
    collector.markJsx(root, "sensitiveComponentName", sourceId);
    collector.markJsx(root, "span", sourceId);
    collector.markJsx(root, "component", childSourceId);
    collector.markJsx(root, "component", another);
    return collector.markBuilder(root, { kind: "div", sourceId });
  });

  const captured = collector.snapshot().views[0];
  expect(captured).toMatchObject({
    nodes: [{ nodeId: 2, kind: "div", sourceId, coverage: "observed" }],
    jsxCallsites: [
      { instanceId: 2, nodeId: 2, kind: "span", sourceId },
      { instanceId: 3, nodeId: 2, kind: "component", sourceId: childSourceId },
    ],
    droppedJsxCallsites: 1,
  });
  expect(Object.isFrozen(captured?.jsxCallsites)).toBe(true);
  expect(Object.isFrozen(captured?.jsxCallsites[0])).toBe(true);
});
