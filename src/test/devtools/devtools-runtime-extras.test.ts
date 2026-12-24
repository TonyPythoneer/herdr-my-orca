import { expect, test, vi } from "vitest";
import { callsOf } from "@/test/stubs/gpui-kit";
import { MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import type { CoreRole } from "@/settings/definitions/core-mod-roles";
import { compileSfc } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/compile";
import { getConsoleEntries } from "@/devtools/services/console-capture";
import DebugOrca, {
  clearDevtoolsHighlights,
  clearDevtoolsOverrides,
  highlightDevtoolsSelection,
  debugComponentTree,
  devtoolsActions,
  observeComponent,
  observeLogpoint,
  observeNativeBuilder,
  observeNativeBuilderMethod,
  clearPickHighlight,
  openNativeDevtools,
  outlineDevtoolsLayout,
  overrideJsxProps,
  refreshDevtoolsTargets,
  rescueStuckViews,
  setDevtoolsOverride,
} from "@/devtools/runtime/debug";

const outline = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock("@/devtools/runtime/native-devtools", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, layoutOutline: () => outline.current };
});
vi.mock("@/devtools/services/heap-sampler", () => ({
  startHeapSampler: () => ({ cancel: () => undefined }),
}));
vi.mock("@/devtools/components/pick-highlight", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, windowOutline: () => ({ named: "windowOutline" }) };
});

vi.hoisted(() => {
  vi.stubGlobal("__ORCA_COMPONENT_TREE_OPTIONS__", { sourceFiles: ["src/app/example.tsx"] });
});

debugComponentTree.setRecording(true);
const sourceId = "src/app/example.tsx#L1:C1";

class CaptureProbe extends DebugOrca {
  run(roleId: CoreRole, instanceId: number, render: () => unknown): unknown {
    return this.captureRender(roleId, instanceId, render as never);
  }
}

function recordingBuilder(calls: unknown[][]): object {
  const builder: object = new Proxy(
    {},
    {
      get(_target, key) {
        if (key === "then" || typeof key === "symbol") return undefined;
        return (...args: unknown[]) => {
          calls.push([key, ...args]);
          return builder;
        };
      },
    },
  );
  return builder;
}

test("builder style overrides run on the child when it is attached and on the root", () => {
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 41 };
  const rootCalls: unknown[][] = [];
  const childCalls: unknown[][] = [];
  const probe = new CaptureProbe();
  setDevtoolsOverride({ kind: "builder", sourceId }, "p", 24);
  setDevtoolsOverride({ kind: "builder", sourceId }, "relative", undefined);
  try {
    probe.run(view.roleId, view.runtimeInstanceId, () => {
      const root = observeNativeBuilder(recordingBuilder(rootCalls), "div", sourceId);
      const child = observeNativeBuilder(recordingBuilder(childCalls), "div", sourceId);
      return observeNativeBuilderMethod(root, "child").child(child);
    });
  } finally {
    clearDevtoolsOverrides();
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
  expect(childCalls.filter(([name]) => name === "p" || name === "relative")).toEqual([
    ["p", 24],
    ["relative"],
  ]);
  expect(rootCalls.filter(([name]) => name === "p" || name === "relative")).toEqual([
    ["p", 24],
    ["relative"],
  ]);
});

test("a view with a highlight gets an absolutely positioned box appended to its root", () => {
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 42 };
  const calls: unknown[][] = [];
  debugComponentTree.setHighlight(view.runtimeInstanceId, { x: 5, y: 6, width: 7, height: 8 });
  try {
    new CaptureProbe().run(view.roleId, view.runtimeInstanceId, () =>
      observeNativeBuilder(recordingBuilder(calls), "div", sourceId),
    );
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
  expect(calls.filter(([name]) => name === "child")).toHaveLength(1);
});

test("a throwing render is recorded in the console and rethrown unchanged", () => {
  const failure = new Error("broken view");
  expect(() =>
    new CaptureProbe().run(MOD__HEADER_ID, 43, () => {
      throw failure;
    }),
  ).toThrow(failure);
  expect(getConsoleEntries().at(-1)).toMatchObject({ level: "error" });
  expect(getConsoleEntries().at(-1)?.text).toContain("broken view");
  debugComponentTree.closeView(43);
});

test("logpoints record their value and turn a throwing expression into an error entry", () => {
  observeLogpoint("src/app/example.tsx#L3", () => ({ count: 2 }));
  expect(getConsoleEntries().at(-1)).toMatchObject({
    level: "log",
    text: "src/app/example.tsx#L3 {count}",
  });
  observeLogpoint("src/app/example.tsx#L4", () => {
    throw new Error("missing value");
  });
  expect(getConsoleEntries().at(-1)).toMatchObject({ level: "error" });
});

type MoveHandler = (event: unknown, cx: unknown) => void;

function boundsBuilder(
  windowHandlers: MoveHandler[],
  localHandlers: MoveHandler[],
  attached: unknown[] = [],
  withChild = true,
): object {
  const builder: Record<string, unknown> = {
    on_window_mouse_move(handler: MoveHandler) {
      windowHandlers.push(handler);
      return builder;
    },
    on_mouse_move(handler: MoveHandler) {
      localHandlers.push(handler);
      return builder;
    },
  };
  if (withChild)
    builder.child = (value: unknown) => {
      attached.push(value);
      return builder;
    };
  return builder;
}

function selectionRender(runtimeInstanceId: number, leafHasChild: boolean) {
  const windowHandlers: MoveHandler[] = [];
  const localHandlers: MoveHandler[] = [];
  const leafAttached: unknown[] = [];
  const rootAttached: unknown[] = [];
  const render = () =>
    new CaptureProbe().run(MOD__HEADER_ID, runtimeInstanceId, () => {
      const root = observeNativeBuilder(
        boundsBuilder(windowHandlers, localHandlers, rootAttached),
        "div",
        sourceId,
      );
      const leaf = observeNativeBuilder(
        boundsBuilder(windowHandlers, localHandlers, leafAttached, leafHasChild),
        "div",
        sourceId,
      );
      return observeNativeBuilderMethod(root, "child").child(leaf);
    });
  return { render, windowHandlers, localHandlers, leafAttached, rootAttached };
}

test("a selected element gets an outline inside it on the next render", () => {
  const { render, windowHandlers, leafAttached } = selectionRender(44, true);
  vi.stubGlobal("window", { refresh: vi.fn() });
  try {
    render();
    const renderId = debugComponentTree.snapshot().views[0]?.renderId ?? 0;
    highlightDevtoolsSelection({ runtimeInstanceId: 44, renderId, nodeId: 2 });
    highlightDevtoolsSelection({ runtimeInstanceId: 44, renderId, nodeId: 2 });
    render();
    expect(leafAttached).toHaveLength(1);
    expect(windowHandlers).toHaveLength(0);
    expect(debugComponentTree.highlightFor(44)).toBeUndefined();
    clearDevtoolsHighlights();
    render();
    expect(leafAttached).toHaveLength(1);
  } finally {
    clearDevtoolsHighlights();
    vi.unstubAllGlobals();
    vi.stubGlobal("__ORCA_COMPONENT_TREE_OPTIONS__", { sourceFiles: ["src/app/example.tsx"] });
    debugComponentTree.closeView(44);
  }
});

test.each(["div", "GpuiBaseButton"])(
  "adds the selected %s outline before its parent consumes it",
  (kind) => {
    const id = 102;
    const addedChildren: unknown[] = [];
    const probe = new CaptureProbe();
    const render = () =>
      probe.run(MOD__HEADER_ID, id, () => {
        let mounted = false;
        const leaf = observeNativeBuilder(
          {
            child(value: unknown) {
              if (mounted) throw new Error(`element ${kind} was already added to a parent`);
              addedChildren.push(value);
              return this;
            },
          },
          kind,
          sourceId,
        );
        const root = observeNativeBuilder(
          {
            child(value: unknown) {
              if (value === leaf) mounted = true;
              return this;
            },
          },
          "div",
          sourceId,
        );
        return observeNativeBuilderMethod(root, "child").child(leaf);
      });
    try {
      render();
      const renderId = renderIdFor(id);
      expect(renderId).toBeGreaterThan(0);
      highlightDevtoolsSelection({ runtimeInstanceId: id, renderId, nodeId: 1 });
      render();
      expect(addedChildren).toHaveLength(1);
    } finally {
      clearDevtoolsHighlights();
      debugComponentTree.closeView(id);
    }
  },
);

test("a selected element without children falls back to window-wide bounds", () => {
  const { render, windowHandlers, localHandlers } = selectionRender(45, false);
  const refresh = vi.fn();
  vi.stubGlobal("window", { refresh });
  try {
    render();
    expect(windowHandlers).toHaveLength(0);
    expect(localHandlers).toHaveLength(2);
    const renderId =
      debugComponentTree.snapshot().views.find((view) => view.runtimeInstanceId === 45)?.renderId ??
      0;
    highlightDevtoolsSelection({ runtimeInstanceId: 45, renderId, nodeId: 2 });
    expect(refresh).not.toHaveBeenCalled();
    render();
    expect(windowHandlers).toHaveLength(2);
    const position = { x: 500, y: 500 };
    windowHandlers[0]?.({ position, bounds: { x: 30, y: 40, width: 10, height: 5 } }, {});
    windowHandlers[1]?.({ position, bounds: { x: 10, y: 20, width: 200, height: 100 } }, {});
    expect(debugComponentTree.highlightFor(45)).toEqual({ x: 20, y: 20, width: 10, height: 5 });
  } finally {
    clearDevtoolsHighlights();
    vi.unstubAllGlobals();
    vi.stubGlobal("__ORCA_COMPONENT_TREE_OPTIONS__", { sourceFiles: ["src/app/example.tsx"] });
    debugComponentTree.closeView(45);
  }
});

test("a selected element without children uses captured bounds on its first render", () => {
  const id = 101;
  const { render, rootAttached } = selectionRender(id, false);
  try {
    render();
    const renderId = renderIdFor(id);
    expect(renderId).toBeGreaterThan(0);
    const reference = { runtimeInstanceId: id, renderId, nodeId: 2 };
    debugComponentTree.recordBounds(
      { ...reference, nodeId: 1 },
      { x: 10, y: 20, width: 200, height: 100 },
    );
    debugComponentTree.recordBounds(reference, { x: 30, y: 40, width: 10, height: 5 });

    highlightDevtoolsSelection(reference);
    render();

    expect(debugComponentTree.highlightFor(id)).toEqual({
      x: 20,
      y: 20,
      width: 10,
      height: 5,
    });
    expect(rootAttached).toHaveLength(3);
  } finally {
    clearDevtoolsHighlights();
    debugComponentTree.closeView(id);
  }
});

test("pick mode frames the named component and ignores elements that do not contain the pointer", () => {
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 45 };
  const windowHandlers: MoveHandler[] = [];
  debugComponentTree.setPicking(true);
  try {
    debugComponentTree.captureView(view, () => {
      const root = observeNativeBuilder(boundsBuilder([], windowHandlers), "div", sourceId);
      const near = observeComponent(
        "NearCard",
        sourceId,
        observeNativeBuilder(boundsBuilder([], windowHandlers), "div", sourceId),
      );
      const far = observeNativeBuilder(boundsBuilder([], windowHandlers), "div", sourceId);
      return observeNativeBuilderMethod(
        observeNativeBuilderMethod(root, "child").child(near),
        "child",
      ).child(far);
    });
    const cx = { notify: vi.fn() };
    const position = { x: 15, y: 15 };
    windowHandlers[0]?.({ position, bounds: { x: 0, y: 0, width: 100, height: 100 } }, cx);
    windowHandlers[1]?.({ position, bounds: { x: 10, y: 10, width: 20, height: 20 } }, cx);
    windowHandlers[2]?.({ position, bounds: { x: 60, y: 60, width: 5, height: 5 } }, cx);
    expect(debugComponentTree.highlightFor(45)).toEqual({
      x: 10,
      y: 10,
      width: 20,
      height: 20,
      label: "NearCard",
    });
  } finally {
    debugComponentTree.setPicking(false);
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test("Pick resolves the current bounds after a render even if the pointer stays still", () => {
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 104 };
  const reportBounds = (targetSize: number) => {
    const handlers: MoveHandler[] = [];
    debugComponentTree.captureView(view, () => {
      const root = observeNativeBuilder(boundsBuilder([], handlers), "div", sourceId);
      const leaf = observeComponent(
        "LeafCard",
        sourceId,
        observeNativeBuilder(boundsBuilder([], handlers), "div", sourceId),
      );
      return observeNativeBuilderMethod(root, "child").child(leaf);
    });
    const cx = { notify: vi.fn() };
    const position = { x: 15, y: 15 };
    handlers[0]?.({ position, bounds: { x: 0, y: 0, width: 100, height: 100 } }, cx);
    handlers[1]?.(
      { position, bounds: { x: 10, y: 10, width: targetSize, height: targetSize } },
      cx,
    );
  };
  debugComponentTree.setPicking(true);
  try {
    reportBounds(10);
    expect(debugComponentTree.highlightFor(view.runtimeInstanceId)).toMatchObject({ width: 10 });
    reportBounds(30);
    expect(debugComponentTree.highlightFor(view.runtimeInstanceId)).toMatchObject({ width: 30 });
  } finally {
    debugComponentTree.setPicking(false);
    clearPickHighlight();
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test("refreshing DevTools targets asks every live view to render, until it closes", () => {
  const after = vi.fn((_ms: number, handler: () => void) => handler());
  const { probe: view, cx } = probeWithTimer(after);
  refreshDevtoolsTargets();
  expect(after).toHaveBeenCalledTimes(1);
  expect(cx.notify).toHaveBeenCalledTimes(1);
  void view.close(cx as never);
  refreshDevtoolsTargets();
  expect(after).toHaveBeenCalledTimes(1);
});

test("with DevTools closed the wrappers hand back the native receiver untouched", () => {
  debugComponentTree.setRecording(false);
  try {
    const builder = { child: vi.fn(), id: vi.fn() };
    expect(observeNativeBuilderMethod(builder, "child")).toBe(builder);
    expect(observeNativeBuilder(builder, "div", sourceId)).toBe(builder);
  } finally {
    debugComponentTree.setRecording(true);
  }
});

test("a view whose captured render never finishes is rescued and rendered without capture", () => {
  const { probe: view, cx, pending } = probeWithTimer();
  const spy = vi.spyOn(debugComponentTree, "captureView");
  try {
    let rescued = -1;
    view.run(MOD__HEADER_ID, 77, () => {
      rescued = rescueStuckViews();
      return observeNativeBuilder({ child: vi.fn() }, "div", sourceId);
    });
    expect(rescued).toBe(1);
    pending.shift()?.();
    expect(cx.notify).toHaveBeenCalledOnce();
    expect(spy).toHaveBeenCalledOnce();
    view.run(MOD__HEADER_ID, 77, () => ({ child: vi.fn() }));
    expect(spy).toHaveBeenCalledOnce();
    view.run(MOD__HEADER_ID, 78, () => ({ child: vi.fn() }));
    expect(rescueStuckViews()).toBe(0);
    expect(spy).toHaveBeenCalledTimes(2);
  } finally {
    spy.mockRestore();
    void view.close(cx as never);
    debugComponentTree.closeView(77);
    debugComponentTree.closeView(78);
  }
});

test("selecting re-renders the target view without capture and keeps only one highlight", () => {
  const { probe, cx } = probeWithTimer();
  const attached: unknown[] = [];
  const run = (runtimeInstanceId: number, leafHasChild = true) =>
    probe.run(MOD__HEADER_ID, runtimeInstanceId, () => {
      const root = observeNativeBuilder(boundsBuilder([], []), "div", sourceId);
      const leaf = observeNativeBuilder(
        boundsBuilder([], [], attached, leafHasChild),
        "div",
        sourceId,
      );
      return observeNativeBuilderMethod(root, "child").child(leaf);
    });
  const windowHandlers: MoveHandler[] = [];
  const fallback = () =>
    probe.run(MOD__HEADER_ID, 91, () => {
      const root = observeNativeBuilder(boundsBuilder(windowHandlers, []), "div", sourceId);
      const leaf = observeNativeBuilder(
        boundsBuilder(windowHandlers, [], [], false),
        "div",
        sourceId,
      );
      return observeNativeBuilderMethod(root, "child").child(leaf);
    });
  const renderIdOf = (id: number) =>
    debugComponentTree.snapshot().views.find((view) => view.runtimeInstanceId === id)?.renderId ??
    0;
  try {
    run(90);
    fallback();
    highlightDevtoolsSelection({ runtimeInstanceId: 91, renderId: renderIdOf(91), nodeId: 2 });
    fallback();
    const position = { x: 500, y: 500 };
    windowHandlers[0]?.({ position, bounds: { x: 30, y: 40, width: 10, height: 5 } }, {});
    windowHandlers[1]?.({ position, bounds: { x: 10, y: 20, width: 200, height: 100 } }, {});
    expect(debugComponentTree.highlightFor(91)).toBeDefined();

    const spy = vi.spyOn(debugComponentTree, "captureView");
    highlightDevtoolsSelection({ runtimeInstanceId: 90, renderId: renderIdOf(90), nodeId: 2 });
    expect(debugComponentTree.highlightFor(91)).toBeUndefined();
    run(90);
    expect(spy).not.toHaveBeenCalled();
    expect(attached).toHaveLength(1);
    spy.mockRestore();
  } finally {
    clearDevtoolsHighlights();
    void probe.close(cx as never);
    debugComponentTree.closeView(90);
    debugComponentTree.closeView(91);
  }
});

test.each([
  { phase: "event", expectedTimers: 0 },
  { phase: "render", expectedTimers: 1 },
])("a DevTools request in $phase invalidates the selected view", ({ phase, expectedTimers }) => {
  const targetNotify = vi.fn();
  const inspectorNotify = vi.fn();
  let currentNotify = targetNotify;
  const pending: Array<() => void> = [];
  const ambient = {
    phase: () => phase,
    timer: {
      after: (_ms: number, run: (taskCx: { notify(): void }) => void) => {
        const notify = currentNotify;
        pending.push(() => run({ notify }));
      },
    },
  };
  const cx = {
    ...ambient,
    notify: () => currentNotify(),
    spawn: (run: (owner: typeof ambient & { notify(): void }) => void) =>
      run({ ...ambient, notify: currentNotify }),
  };
  const view = new CaptureProbe();
  view.init(undefined, cx as never);
  try {
    view.run(MOD__HEADER_ID, 100, () =>
      observeNativeBuilder(recordingBuilder([]), "div", sourceId),
    );
    const renderId = renderIdFor(100);
    expect(renderId).toBeGreaterThan(0);

    currentNotify = inspectorNotify;
    highlightDevtoolsSelection({ runtimeInstanceId: 100, renderId, nodeId: 1 });

    expect(pending).toHaveLength(expectedTimers);
    expect(targetNotify).toHaveBeenCalledTimes(1 - expectedTimers);
    for (const run of pending) run();
    expect(targetNotify).toHaveBeenCalledOnce();
    expect(inspectorNotify).not.toHaveBeenCalled();

    targetNotify.mockClear();
    pending.length = 0;
    highlightDevtoolsSelection({ runtimeInstanceId: 100, renderId, nodeId: 1 });
    expect(pending).toHaveLength(0);
    expect(targetNotify).not.toHaveBeenCalled();
    expect(inspectorNotify).not.toHaveBeenCalled();
  } finally {
    void view.close(cx as never);
    clearDevtoolsHighlights();
    debugComponentTree.closeView(100);
  }
});

function probeWithTimer(after?: (ms: number, run: () => void) => void) {
  const pending: Array<() => void> = [];
  const every: Array<() => void> = [];
  const owner = {
    notify: vi.fn(),
    phase: () => "render",
    timer: {
      after:
        after ??
        ((_ms: number, run: () => void) => {
          pending.push(run);
          return { cancel: vi.fn() };
        }),
      every: (_ms: number, run: () => void) => {
        every.push(run);
        return { is_done: () => false, cancel: vi.fn() };
      },
    },
  };
  const cx = {
    ...owner,
    spawn: (run: (taskCx: typeof owner) => void) => run(owner),
  };
  const probe = new CaptureProbe();
  probe.init(undefined, cx as never);
  return { probe, cx, pending, every };
}

const renderIdFor = (id: number) =>
  debugComponentTree.snapshot().views.find((view) => view.runtimeInstanceId === id)?.renderId ?? 0;

test("the selection outline is attached after the selected builder's own children", () => {
  const id = 111;
  const { probe, cx } = probeWithTimer();
  const attached: unknown[] = [];
  const sourceId = "src/app/example.tsx#L1:C1";
  const run = () =>
    probe.run(MOD__HEADER_ID, id, () => {
      const root = observeNativeBuilder(boundsBuilder([], [], attached), "h_flex", sourceId);
      Reflect.apply(Reflect.get(root, "child") as (value: unknown) => object, root, ["tab"]);
      return root as never;
    });
  try {
    run();
    attached.length = 0;
    highlightDevtoolsSelection({ runtimeInstanceId: id, renderId: renderIdFor(id), nodeId: 1 });
    run();
    expect(attached).toHaveLength(2);
    expect(attached[0]).toBe("tab");
    expect(callsOf(attached[1] as object)).toEqual([
      ["absolute", []],
      ["inset_0", []],
      ["border_2", []],
      ["border_color", ["#3b82f6"]],
    ]);
  } finally {
    clearDevtoolsHighlights();
    void probe.close(cx as never);
  }
});

test("selecting a component built with fluent calls outlines its root on the next render", () => {
  const id = 110;
  const { probe, cx } = probeWithTimer();
  const attached: object[] = [];
  const { code } = compileSfc(
    'import { h_flex } from "gpui-base";\nfunction Header() { return h_flex().gap(2); }',
    "src/app/example.tsx",
    { profile: "debug", layout: false, arity: new Map() },
  );
  const Header = new Function(
    "h_flex",
    "__orcaObserveNativeBuilder",
    code.replace(/^import[^\n]+\n/gm, "") + "\nreturn Header;",
  )(() => {
    const builder = { ...boundsBuilder([], [], attached), gap: () => builder };
    return builder;
  }, observeNativeBuilder);
  const componentSource = "src/app/example.tsx#L2:C1";
  const run = () =>
    probe.run(MOD__HEADER_ID, id, () => observeComponent("Header", componentSource, Header()));
  try {
    run();
    const view = debugComponentTree.snapshot().views.find((item) => item.runtimeInstanceId === id);
    expect(view).toMatchObject({
      nodes: [{ nodeId: 1, kind: "h_flex", sourceId: "src/app/example.tsx#L2:C28" }],
      jsxCallsites: [{ nodeId: 1, kind: "component", name: "Header", sourceId: componentSource }],
    });
    expect(attached).toHaveLength(0);
    highlightDevtoolsSelection({ runtimeInstanceId: id, renderId: renderIdFor(id), nodeId: 1 });
    run();
    expect(attached).toHaveLength(1);
    expect(attached.map(callsOf)).toEqual([
      [
        ["absolute", []],
        ["inset_0", []],
        ["border_2", []],
        ["border_color", ["#3b82f6"]],
      ],
    ]);
  } finally {
    clearDevtoolsHighlights();
    void probe.close(cx as never);
    debugComponentTree.closeView(id);
  }
});

test("a plain render queued before DevTools closes does not skip the next capture", () => {
  const { probe, cx } = probeWithTimer();
  const run = () =>
    probe.run(MOD__HEADER_ID, 93, () => {
      const root = observeNativeBuilder(boundsBuilder([], []), "div", sourceId);
      const leaf = observeNativeBuilder(boundsBuilder([], []), "div", sourceId);
      return observeNativeBuilderMethod(root, "child").child(leaf);
    });
  try {
    run();
    highlightDevtoolsSelection({ runtimeInstanceId: 93, renderId: renderIdFor(93), nodeId: 2 });
    debugComponentTree.setRecording(false);
    run();
    debugComponentTree.setRecording(true);
    const spy = vi.spyOn(debugComponentTree, "captureView");
    run();
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  } finally {
    debugComponentTree.setRecording(true);
    clearDevtoolsHighlights();
    void probe.close(cx as never);
    debugComponentTree.closeView(93);
  }
});

test("picking hides a leaf selection and leaving pick mode clears the pick box", () => {
  const { probe, cx } = probeWithTimer();
  const windowHandlers: MoveHandler[] = [];
  const run = () =>
    probe.run(MOD__HEADER_ID, 94, () => {
      const root = observeNativeBuilder(boundsBuilder(windowHandlers, []), "div", sourceId);
      const leaf = observeNativeBuilder(
        boundsBuilder(windowHandlers, [], [], false),
        "div",
        sourceId,
      );
      return observeNativeBuilderMethod(root, "child").child(leaf);
    });
  try {
    run();
    highlightDevtoolsSelection({ runtimeInstanceId: 94, renderId: renderIdFor(94), nodeId: 2 });
    debugComponentTree.setPicking(true);
    run();
    expect(windowHandlers).toHaveLength(0);
    debugComponentTree.setPicking(false);
    run();
    expect(windowHandlers).toHaveLength(2);
    const position = { x: 500, y: 500 };
    windowHandlers[0]?.({ position, bounds: { x: 30, y: 40, width: 10, height: 5 } }, {});
    windowHandlers[1]?.({ position, bounds: { x: 10, y: 20, width: 200, height: 100 } }, {});
    expect(debugComponentTree.highlightFor(94)).toBeDefined();
    clearPickHighlight();
    expect(debugComponentTree.highlightFor(94)).toBeUndefined();
  } finally {
    debugComponentTree.setPicking(false);
    clearDevtoolsHighlights();
    void probe.close(cx as never);
    debugComponentTree.closeView(94);
  }
});

test("leaving pick mode without hovering restores the selected view outline", () => {
  const { probe, cx, pending } = probeWithTimer();
  const id = 103;
  const children: unknown[] = [];
  const render = () =>
    probe.run(MOD__HEADER_ID, id, () =>
      observeNativeBuilder(boundsBuilder([], [], children), "div", sourceId),
    );
  try {
    render();
    const renderId = renderIdFor(id);
    expect(renderId).toBeGreaterThan(0);
    highlightDevtoolsSelection({ runtimeInstanceId: id, renderId, nodeId: 1 });
    debugComponentTree.setPicking(true);
    render();
    expect(children).toEqual([]);
    pending.length = 0;

    debugComponentTree.setPicking(false);
    clearPickHighlight();

    expect(pending).toHaveLength(1);
    pending.shift()?.();
    expect(cx.notify).toHaveBeenCalledOnce();
    render();
    expect(children).toHaveLength(1);
  } finally {
    debugComponentTree.setPicking(false);
    void probe.close(cx as never);
    clearDevtoolsHighlights();
    debugComponentTree.closeView(id);
  }
});

test("the selection outline lands on the captured node even after an unattached sibling", () => {
  const { probe, cx } = probeWithTimer();
  const orphanAttached: unknown[] = [];
  const leafAttached: unknown[] = [];
  const run = () =>
    probe.run(MOD__HEADER_ID, 95, () => {
      const root = observeNativeBuilder(boundsBuilder([], []), "div", sourceId);
      observeNativeBuilder(boundsBuilder([], [], orphanAttached), "div", sourceId);
      const leaf = observeNativeBuilder(boundsBuilder([], [], leafAttached), "div", sourceId);
      return observeNativeBuilderMethod(root, "child").child(leaf);
    });
  try {
    run();
    const view = debugComponentTree.snapshot().views.find((item) => item.runtimeInstanceId === 95);
    const leafNode = view?.nodes.find((node) => node.nodeId !== view.rootId);
    expect(leafNode).toBeDefined();
    highlightDevtoolsSelection({
      runtimeInstanceId: 95,
      renderId: renderIdFor(95),
      nodeId: leafNode?.nodeId ?? 0,
    });
    run();
    expect(leafAttached).toHaveLength(1);
    expect(orphanAttached).toHaveLength(0);
  } finally {
    clearDevtoolsHighlights();
    void probe.close(cx as never);
    debugComponentTree.closeView(95);
  }
});

test.each(["GpuiBaseHoverCard", "GpuiBasePopover"])(
  "outlines the visible %s trigger before mounting it",
  (kind) => {
    const { probe, cx } = probeWithTimer();
    const surfaceCalls: unknown[][] = [];
    const triggerCalls: unknown[][] = [];
    const run = () =>
      probe.run(MOD__HEADER_ID, 109, () => {
        let mounted = false;
        const surface = observeNativeBuilder(
          {
            child(child: unknown) {
              surfaceCalls.push(["child", child]);
              return this;
            },
            trigger(trigger: unknown) {
              mounted = true;
              surfaceCalls.push(["trigger", trigger]);
              return this;
            },
          },
          kind,
          sourceId,
        );
        const trigger = observeNativeBuilder(
          {
            child(child: unknown) {
              if (mounted) throw new Error("The trigger already has a parent");
              triggerCalls.push(["child", child]);
              return this;
            },
          },
          "div",
          sourceId,
        );
        return observeNativeBuilderMethod(surface, "trigger").trigger(trigger);
      });
    try {
      run();
      highlightDevtoolsSelection({ runtimeInstanceId: 109, renderId: renderIdFor(109), nodeId: 1 });
      run();
      expect(triggerCalls.filter(([method]) => method === "child")).toHaveLength(1);
      expect(surfaceCalls.some(([method]) => method === "child")).toBe(false);
      expect(surfaceCalls.filter(([method]) => method === "trigger")).toHaveLength(2);
    } finally {
      clearDevtoolsHighlights();
      void probe.close(cx as never);
      debugComponentTree.closeView(109);
    }
  },
);

test.each(["GpuiBaseHoverCard", "GpuiBasePopover"])(
  "outlines the %s trigger passed as a JSX prop before mounting it",
  (kind) => {
    const { probe, cx } = probeWithTimer();
    const triggerCalls: unknown[][] = [];
    const run = () =>
      probe.run(MOD__HEADER_ID, 110, () => {
        let mounted = false;
        const trigger = observeNativeBuilder(
          {
            child(child: unknown) {
              if (mounted) throw new Error("The trigger already has a parent");
              triggerCalls.push(["child", child]);
              return this;
            },
          },
          "div",
          "src/app/example.tsx#L2:C1",
        );
        const props = overrideJsxProps(sourceId, [["trigger", trigger]]);
        const surface = {
          child() {
            return this;
          },
          trigger(_value: unknown) {
            mounted = true;
            return this;
          },
        };
        const triggerValue = props.find(([key]) => key === "trigger")?.[1];
        return observeNativeBuilder(surface.trigger(triggerValue), kind, sourceId);
      });
    try {
      run();
      const view = debugComponentTree
        .snapshot()
        .views.find((item) => item.runtimeInstanceId === 110);
      const surfaceNode = view?.nodes.find((node) => node.kind === kind);
      highlightDevtoolsSelection({
        runtimeInstanceId: 110,
        renderId: renderIdFor(110),
        nodeId: surfaceNode?.nodeId ?? 0,
      });
      run();
      expect(triggerCalls).toHaveLength(1);
    } finally {
      clearDevtoolsHighlights();
      void probe.close(cx as never);
      debugComponentTree.closeView(110);
    }
  },
);

test("the next render of any view retries a view whose render never finished", () => {
  const { probe, cx, pending } = probeWithTimer();
  const other = probeWithTimer();
  debugComponentTree.setRecording(false);
  try {
    probe.run(MOD__HEADER_ID, 96, () => ({ child: vi.fn() }));
    expect(() =>
      probe.run(MOD__HEADER_ID, 96, () => {
        other.probe.run(MOD__HEADER_ID, 97, () => ({ child: vi.fn() }));
        return { child: vi.fn() };
      }),
    ).not.toThrow();
    expect(pending).toHaveLength(1);
    pending[0]?.();
    expect(cx.notify).toHaveBeenCalledOnce();
  } finally {
    debugComponentTree.setRecording(true);
    void probe.close(cx as never);
    void other.probe.close(other.cx as never);
  }
});

test("clearing a view root selection removes its outline on render", () => {
  const { probe, cx } = probeWithTimer();
  const rootAttached: unknown[] = [];
  const run = (runtimeInstanceId: number) =>
    probe.run(MOD__HEADER_ID, runtimeInstanceId, () =>
      observeNativeBuilder(boundsBuilder([], [], rootAttached), "div", sourceId),
    );
  try {
    run(98);
    highlightDevtoolsSelection({ runtimeInstanceId: 98, renderId: renderIdFor(98), nodeId: 1 });
    run(98);
    expect(rootAttached).toHaveLength(1);
    clearDevtoolsHighlights();
    run(98);
    expect(rootAttached).toHaveLength(1);
  } finally {
    clearDevtoolsHighlights();
    void probe.close(cx as never);
    debugComponentTree.closeView(98);
  }
});

test("a collector that fails while reporting its state is treated as idle", () => {
  const recording = vi.spyOn(debugComponentTree, "isRecording").mockImplementation(() => {
    throw new Error("state");
  });
  const capturing = vi.spyOn(debugComponentTree, "capturing").mockImplementation(() => {
    throw new Error("state");
  });
  try {
    const builder = { child: vi.fn() };
    expect(observeNativeBuilder(builder, "div", sourceId)).toBe(builder);
    expect(observeComponent("Header", sourceId, 5)).toBe(5);
  } finally {
    recording.mockRestore();
    capturing.mockRestore();
  }
});

test("pick keeps the smallest named component containing the pointer", () => {
  const handlers: MoveHandler[] = [];
  const id = 140;
  debugComponentTree.setPicking(true);
  try {
    debugComponentTree.captureView({ roleId: MOD__HEADER_ID, runtimeInstanceId: id }, () => {
      const root = observeNativeBuilder(boundsBuilder([], handlers), "div", sourceId);
      const big = observeComponent(
        "BigCard",
        sourceId,
        observeNativeBuilder(boundsBuilder([], handlers), "div", sourceId),
      );
      const small = observeComponent(
        "SmallCard",
        sourceId,
        observeNativeBuilder(boundsBuilder([], handlers), "div", sourceId),
      );
      return observeNativeBuilderMethod(
        observeNativeBuilderMethod(root, "child").child(big),
        "child",
      ).child(small);
    });
    const cx = { notify: vi.fn() };
    const position = { x: 15, y: 15 };
    handlers[0]?.({ position, bounds: { x: 0, y: 0, width: 100, height: 100 } }, cx);
    handlers[1]?.({ position, bounds: { x: 0, y: 0, width: 50, height: 50 } }, cx);
    handlers[2]?.({ position, bounds: { x: 10, y: 10, width: 20, height: 20 } }, cx);
    expect(debugComponentTree.highlightFor(id)).toEqual({
      x: 10,
      y: 10,
      width: 20,
      height: 20,
      label: "SmallCard",
    });
  } finally {
    debugComponentTree.setPicking(false);
    debugComponentTree.closeView(id);
  }
});

test("pick ignores an element whose root node is not known yet", () => {
  const handlers: MoveHandler[] = [];
  const id = 141;
  const spy = vi.spyOn(debugComponentTree, "rootIdFor").mockReturnValue(undefined);
  debugComponentTree.setPicking(true);
  try {
    debugComponentTree.captureView({ roleId: MOD__HEADER_ID, runtimeInstanceId: id }, () =>
      observeNativeBuilder(boundsBuilder([], handlers), "div", sourceId),
    );
    handlers[0]?.(
      { position: { x: 5, y: 5 }, bounds: { x: 0, y: 0, width: 10, height: 10 } },
      { notify: vi.fn() },
    );
    expect(debugComponentTree.highlightFor(id)).toBeUndefined();
  } finally {
    spy.mockRestore();
    debugComponentTree.setPicking(false);
    debugComponentTree.closeView(id);
  }
});

test("a stale or repeated bounds event leaves the outline untouched", () => {
  const id = 142;
  const { probe, cx } = probeWithTimer();
  const windowHandlers: MoveHandler[] = [];
  const render = () =>
    probe.run(MOD__HEADER_ID, id, () => {
      const root = observeNativeBuilder(boundsBuilder(windowHandlers, []), "div", sourceId);
      const leaf = observeNativeBuilder(
        boundsBuilder(windowHandlers, [], [], false),
        "div",
        sourceId,
      );
      return observeNativeBuilderMethod(root, "child").child(leaf);
    });
  const position = { x: 500, y: 500 };
  const target = { x: 30, y: 40, width: 10, height: 5 };
  const root = { x: 10, y: 20, width: 200, height: 100 };
  try {
    render();
    highlightDevtoolsSelection({ runtimeInstanceId: id, renderId: renderIdFor(id), nodeId: 2 });
    render();
    windowHandlers[0]?.({ position, bounds: target }, {});
    windowHandlers[1]?.({ position, bounds: root }, {});
    expect(debugComponentTree.highlightFor(id)).toEqual({ x: 20, y: 20, width: 10, height: 5 });
    windowHandlers[0]?.({ position, bounds: target }, {});
    windowHandlers[1]?.({ position, bounds: root }, {});
    expect(debugComponentTree.highlightFor(id)).toEqual({ x: 20, y: 20, width: 10, height: 5 });
    clearDevtoolsHighlights();
    windowHandlers[0]?.({ position, bounds: target }, {});
    expect(debugComponentTree.highlightFor(id)).toBeUndefined();
  } finally {
    clearDevtoolsHighlights();
    void probe.close(cx as never);
    debugComponentTree.closeView(id);
  }
});

test("re-selecting the picked view clears its pick box on the next render", () => {
  const id = 143;
  const { probe, cx } = probeWithTimer();
  const handlers: MoveHandler[] = [];
  const render = () =>
    probe.run(MOD__HEADER_ID, id, () => {
      const root = observeNativeBuilder(boundsBuilder([], handlers), "div", sourceId);
      const leaf = observeNativeBuilder(boundsBuilder([], handlers), "div", sourceId);
      return observeNativeBuilderMethod(root, "child").child(leaf);
    });
  try {
    debugComponentTree.setPicking(true);
    render();
    const cx0 = { notify: vi.fn() };
    const position = { x: 15, y: 15 };
    handlers[0]?.({ position, bounds: { x: 0, y: 0, width: 100, height: 100 } }, cx0);
    handlers[1]?.({ position, bounds: { x: 10, y: 10, width: 20, height: 20 } }, cx0);
    expect(debugComponentTree.highlightFor(id)).toBeDefined();
    debugComponentTree.setPicking(false);
    highlightDevtoolsSelection({ runtimeInstanceId: id, renderId: renderIdFor(id), nodeId: 1 });
    render();
    expect(debugComponentTree.highlightFor(id)).toBeUndefined();
  } finally {
    debugComponentTree.setPicking(false);
    clearDevtoolsHighlights();
    void probe.close(cx as never);
    debugComponentTree.closeView(id);
  }
});

test("a failed plain render clears its pending marker", () => {
  const { probe, cx } = probeWithTimer();
  const spy = vi.spyOn(debugComponentTree, "withoutCapture").mockImplementation(() => {
    throw new Error("plain render failed");
  });
  debugComponentTree.setRecording(false);
  try {
    expect(() => probe.run(MOD__HEADER_ID, 144, () => ({ child: vi.fn() }))).toThrow(
      "plain render failed",
    );
  } finally {
    debugComponentTree.setRecording(true);
    spy.mockRestore();
    void probe.close(cx as never);
  }
});

test("style overrides ignore builders from another source file", () => {
  const { probe, cx } = probeWithTimer();
  setDevtoolsOverride({ kind: "builder", sourceId }, "p", 1);
  try {
    expect(() =>
      probe.run(MOD__HEADER_ID, 145, () =>
        observeNativeBuilder(recordingBuilder([]), "div", "src/app/other.tsx#L1:C1"),
      ),
    ).not.toThrow();
  } finally {
    clearDevtoolsOverrides();
    void probe.close(cx as never);
    debugComponentTree.closeView(145);
  }
});

test("jsx props without listeners or with a primitive value pass through", () => {
  const { probe, cx } = probeWithTimer();
  const plain = [["label", "x"]] as const;
  try {
    probe.run(MOD__HEADER_ID, 146, () => {
      expect(overrideJsxProps(sourceId, plain)).toBe(plain);
      return { child: vi.fn() };
    });
    debugComponentTree.setPicking(true);
    expect(overrideJsxProps(sourceId, "label" as never)).toBe("label");
  } finally {
    debugComponentTree.setPicking(false);
    void probe.close(cx as never);
    debugComponentTree.closeView(146);
  }
});

test("outlining a layout boxes the hosted view and stops once cleared", () => {
  const id = 147;
  const { probe, cx, every, pending } = probeWithTimer();
  const attached: unknown[] = [];
  outline.current = { rect: { x: 1, y: 2, width: 3, height: 4 }, origin: { x: 0, y: 0 } };
  const run = () =>
    probe.run(MOD__HEADER_ID, id, () =>
      observeNativeBuilder(boundsBuilder([], [], attached), "div", sourceId),
    );
  try {
    run();
    attached.length = 0;
    outlineDevtoolsLayout("main");
    outlineDevtoolsLayout("main");
    expect(every).toHaveLength(1);
    run();
    expect(attached).toHaveLength(1);
    pending.length = 0;
    outline.current = { rect: { x: 1, y: 2, width: 30, height: 4 }, origin: { x: 0, y: 0 } };
    every[0]?.();
    expect(pending).toHaveLength(1);
    clearDevtoolsHighlights();
    pending.length = 0;
    every[0]?.();
    expect(pending).toHaveLength(0);
  } finally {
    outline.current = undefined;
    clearDevtoolsHighlights();
    void probe.close(cx as never);
    debugComponentTree.closeView(id);
  }
});

test("runtime actions report a warmup window and open the native window once", () => {
  expect(devtoolsActions.warmupMs()).toBeGreaterThanOrEqual(0);
  expect(() => openNativeDevtools()).not.toThrow();
  const probe = new CaptureProbe();
  expect(
    (probe as unknown as { createRole(role: string): unknown }).createRole("other"),
  ).toBeUndefined();
});

test("jsx overrides merge into the props and leave primitives alone", () => {
  const { probe, cx } = probeWithTimer();
  setDevtoolsOverride({ kind: "jsx", sourceId }, "label", "patched");
  try {
    probe.run(MOD__HEADER_ID, 150, () => {
      expect(
        overrideJsxProps(sourceId, [
          ["label", "x"],
          ["size", 1],
        ]),
      ).toEqual([
        ["label", "patched"],
        ["size", 1],
      ]);
      return { child: vi.fn() };
    });
  } finally {
    clearDevtoolsOverrides();
    void probe.close(cx as never);
    debugComponentTree.closeView(150);
  }
});

test("picking passes a primitive builder through the pointer guard", () => {
  const { probe, cx } = probeWithTimer();
  debugComponentTree.setPicking(true);
  try {
    probe.run(MOD__HEADER_ID, 151, () => observeNativeBuilder("text" as never, "div", sourceId));
    expect(debugComponentTree.isPicking()).toBe(true);
  } finally {
    debugComponentTree.setPicking(false);
    void probe.close(cx as never);
    debugComponentTree.closeView(151);
  }
});

test("an outlined view without an outline or a child method keeps its root", () => {
  const id = 152;
  const { probe, cx } = probeWithTimer();
  const attached: unknown[] = [];
  outline.current = undefined;
  try {
    probe.run(MOD__HEADER_ID, id, () =>
      observeNativeBuilder(boundsBuilder([], [], attached), "div", sourceId),
    );
    outlineDevtoolsLayout("main");
    expect(
      probe.run(MOD__HEADER_ID, id, () =>
        observeNativeBuilder(boundsBuilder([], [], attached), "div", sourceId),
      ),
    ).toBeDefined();
    outline.current = { rect: { x: 0, y: 0, width: 1, height: 1 }, origin: { x: 0, y: 0 } };
    expect(
      probe.run(MOD__HEADER_ID, id, () => observeNativeBuilder({ gap: vi.fn() }, "div", sourceId)),
    ).toBeDefined();
    expect(attached).toHaveLength(0);
  } finally {
    outline.current = undefined;
    void probe.close(cx as never);
    debugComponentTree.closeView(id);
    outlineDevtoolsLayout("main");
  }
});

function pickHoverScenario(id: number) {
  const handlers: MoveHandler[] = [];
  const rootAttached: unknown[] = [];
  const probe = new CaptureProbe();
  const render = () =>
    probe.run(MOD__HEADER_ID, id, () => {
      const root = observeNativeBuilder(boundsBuilder([], handlers, rootAttached), "div", sourceId);
      const card = observeComponent(
        "PickCard",
        sourceId,
        observeNativeBuilder(boundsBuilder([], handlers), "div", sourceId),
      );
      return observeNativeBuilderMethod(root, "child").child(card);
    });
  debugComponentTree.setPicking(true);
  render();
  const cx = { notify: vi.fn() };
  const position = { x: 15, y: 15 };
  handlers[0]?.({ position, bounds: { x: 0, y: 0, width: 100, height: 100 } }, cx);
  handlers[1]?.({ position, bounds: { x: 10, y: 10, width: 20, height: 20 } }, cx);
  return { render, rootAttached };
}

test.each(["left", "right"])(
  "clicking the blue pick frame with %s locks the component",
  (button) => {
    const id = button === "left" ? 160 : 161;
    try {
      const { render, rootAttached } = pickHoverScenario(id);
      expect(debugComponentTree.highlightFor(id)).toMatchObject({ label: "PickCard" });
      render();
      const overlay = rootAttached.at(-1) as object;
      const frame = callsOf(overlay).find(([name]) => name === "child")?.[1][0] as object;
      const frameDown = callsOf(frame).filter(([name]) => name === "on_mouse_down");
      expect(frameDown.map(([, args]) => args[0])).toEqual(["left", "right"]);
      const overlayDown = callsOf(overlay).filter(([name]) => name === "on_mouse_down");
      expect(overlayDown.map(([, args]) => args[0])).toEqual(["left", "right"]);
      const stopPropagation = vi.fn();
      const swallow = overlayDown[0]?.[1][1] as MoveHandler;
      swallow({}, { stop_propagation: stopPropagation });
      expect(stopPropagation).toHaveBeenCalledOnce();
      expect(debugComponentTree.isPicking()).toBe(true);
      const handler = frameDown.find(([, args]) => args[0] === button)?.[1][1] as MoveHandler;
      const seqBefore = devtoolsActions.lastPick()?.seq ?? 0;
      handler({}, { stop_propagation: stopPropagation });
      handler({}, { stop_propagation: stopPropagation });
      const frameUp = callsOf(frame).filter(([name]) => name === "on_mouse_up");
      const frameClick = callsOf(frame).filter(([name]) => name === "on_click");
      for (const [, args] of [...frameUp, ...frameClick])
        (args[args.length - 1] as MoveHandler)({}, { stop_propagation: stopPropagation });
      expect(debugComponentTree.isPicking()).toBe(false);
      expect(devtoolsActions.lastPick()?.seq).toBe(seqBefore + 1);
      expect(devtoolsActions.lastPick()?.reference.runtimeInstanceId).toBe(id);
    } finally {
      debugComponentTree.setPicking(false);
      clearDevtoolsHighlights();
      debugComponentTree.closeView(id);
    }
  },
);

test("pick guard survives a plain render and mutes the underlying click", () => {
  const id = 162;
  try {
    pickHoverScenario(id);
    const mouseDown = vi.fn(() => builder);
    const click = vi.fn(() => builder);
    const builder: Record<string, unknown> = { on_mouse_down: mouseDown, on_click: click };
    debugComponentTree.withoutCapture(() => observeNativeBuilder(builder, "div", sourceId));
    expect(mouseDown.mock.calls.map(([button]) => button)).toEqual(["left", "right"]);
    (builder.on_click as () => unknown)();
    expect(click).not.toHaveBeenCalled();
    const stopPropagation = vi.fn();
    const handler = mouseDown.mock.calls[0]?.[1] as unknown as MoveHandler;
    const otherHandler = mouseDown.mock.calls[1]?.[1] as unknown as MoveHandler;
    const seqBefore = devtoolsActions.lastPick()?.seq ?? 0;
    handler({}, { stop_propagation: stopPropagation });
    otherHandler({}, { stop_propagation: stopPropagation });
    handler({}, { stop_propagation: stopPropagation });
    expect(stopPropagation).toHaveBeenCalledTimes(3);
    expect(debugComponentTree.isPicking()).toBe(false);
    expect(devtoolsActions.lastPick()?.seq).toBe(seqBefore + 1);
    expect(devtoolsActions.lastPick()?.reference.runtimeInstanceId).toBe(id);
  } finally {
    debugComponentTree.setPicking(false);
    clearDevtoolsHighlights();
    debugComponentTree.closeView(id);
  }
});

test("pick overlay ships only in the debug entry, never production", async () => {
  const { readFileSync } = await import("node:fs");
  const config = readFileSync("src/vite-plus/tasks/deploy/pack.ts", "utf8");
  expect(config).toContain("NATIVE_ORCA_ENTRIES[buildProfile]");
  expect(config).not.toContain("src/devtools/");
  const profile = readFileSync("src/vite-plus/config/build-profile.ts", "utf8");
  expect(profile).toContain('production: "src/app/runtime/native-orca.ts"');
  expect(profile).toContain('debug: "src/devtools/runtime/debug.ts"');
  const productionEntry = readFileSync("src/app/runtime/native-orca.ts", "utf8");
  expect(productionEntry).not.toContain("pick-highlight");
  expect(productionEntry).not.toContain("pinPickOverlay");
  const debugEntry = readFileSync("src/devtools/runtime/debug.ts", "utf8");
  expect(debugEntry).toContain("pinPickOverlay");
});
