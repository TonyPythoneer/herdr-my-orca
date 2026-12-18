import { expect, test, vi } from "vite-plus/test";
import { MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import { createComponentTreeCollector } from "@/devtools/services/component-tree";
import NativeDevtools, { createDevtoolsModel } from "@/devtools/runtime/native-devtools";
import { createLocalDevtoolsStore } from "@/devtools/stores/local";
import type { DevtoolsActions } from "@/devtools/models/types";

const source = "src/app/Component.tsx#L10:C3";
const otherSource = "src/app/Component.tsx#L20:C3";

function builder() {
  return {
    child() {
      return this;
    },
  };
}

function capture(
  collector: ReturnType<typeof createComponentTreeCollector>,
  runtimeInstanceId: number,
  extraBeforeTarget: number,
) {
  const root = builder();
  const extras = Array.from({ length: extraBeforeTarget }, () => builder());
  const target = builder();
  const other = builder();
  collector.captureView({ roleId: MOD__HEADER_ID, runtimeInstanceId }, () => {
    collector.markBuilder(root, { kind: "v_flex", sourceId: otherSource, opaque: true });
    for (const extra of extras) {
      collector.markBuilder(extra, { kind: "div", sourceId: otherSource, opaque: true });
      collector.attachChild(root, extra);
    }
    collector.markBuilder(target, { kind: "div", sourceId: source, opaque: true });
    collector.markComponent(target, "Target", source);
    collector.attachChild(root, target);
    collector.markBuilder(other, { kind: "div", sourceId: otherSource, opaque: true });
    collector.markComponent(other, "Other", otherSource);
    collector.attachChild(root, other);
    return root;
  });
  const view = collector
    .snapshot()
    .views.find((item) => item.runtimeInstanceId === runtimeInstanceId);
  const callsite = view?.jsxCallsites.find((item) => item.name === "Target");
  return {
    runtimeInstanceId,
    renderId: view?.renderId ?? 0,
    nodeId: callsite?.nodeId ?? 0,
  };
}

function fixture(runtimeInstanceId: number) {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const reference = capture(collector, runtimeInstanceId, 0);
  const highlight = vi.fn();
  const clearHighlights = vi.fn();
  const clearPickHighlight = vi.fn();
  const actions: DevtoolsActions = {
    setOverride: vi.fn(),
    clearOverrides: vi.fn(),
    highlight,
    clearHighlights,
    clearPickHighlight,
    refreshTargets: vi.fn(),
  };
  const inspector = new NativeDevtools(createLocalDevtoolsStore(collector, actions));
  let query = "";
  const input = () => ({
    value: () => query,
    set_value: vi.fn((value: string) => (query = value)),
    focus: vi.fn(),
    release: vi.fn(),
    on: vi.fn(),
  });
  const search = input();
  Reflect.set(inspector, "search", search);
  Reflect.set(inspector, "timelineSearch", input());
  Reflect.set(inspector, "stateStoreSearch", input());
  Reflect.set(inspector, "stateSearch", input());
  Reflect.set(inspector, "stateEdit", input());
  Reflect.set(inspector, "edit", input());
  const focusHandle = { focus: vi.fn(), release: vi.fn() };
  Reflect.set(inspector, "focusHandle", focusHandle);
  const scrollToItem = vi.fn();
  Reflect.set(inspector, "treeScroll", { scroll_to_item: scrollToItem });
  const timers: Array<() => void> = [];
  const cx = {
    notify: vi.fn(),
    stop_propagation: vi.fn(),
    timer: {
      after: (_ms: number, tick: () => void) => {
        timers.push(tick);
        return { cancel: vi.fn(), is_done: () => false };
      },
      every: () => ({ cancel: vi.fn(), is_done: () => false }),
    },
  };
  const call = (name: string, args: unknown[]) =>
    Reflect.apply(Reflect.get(inspector, name) as () => unknown, inspector, args);
  const model = () => call("model", []) as ReturnType<typeof createDevtoolsModel>;
  return {
    collector,
    inspector,
    reference,
    highlight,
    clearHighlights,
    clearPickHighlight,
    search,
    setQuery: (value: string) => (query = value),
    focusHandle,
    scrollToItem,
    timers,
    cx,
    call,
    model,
  };
}

function expectLocked(fx: ReturnType<typeof fixture>) {
  const model = fx.model();
  expect(Reflect.get(fx.inspector, "selection")).toBeDefined();
  expect(model.selectedRow?.label).toBe("Target");
  expect(model.pickedRowId).toBe(model.selectedRow?.id);
  expect(model.rows.some((row) => row.id === model.selectedRow?.id)).toBe(true);
  expect(model.details?.title).toBe("Target");
  expect(fx.clearHighlights).not.toHaveBeenCalled();
  return model;
}

test.for([{ button: "left" }, { button: "right" }])(
  "pick lock by $button click survives refresh, rerender, pulse, search, tab and bridge resend",
  ({ button }) => {
    const runtimeInstanceId = button === "left" ? 901 : 902;
    const fx = fixture(runtimeInstanceId);
    const activateWindow = vi.fn();
    const previousWindow = Reflect.get(globalThis, "window");
    Reflect.set(globalThis, "window", { activate_window: activateWindow });
    try {
      fx.collector.setPicking(true);
      fx.collector.recordHover(fx.reference, true);
      fx.collector.pinHover(fx.reference);
      fx.call("confirmPick", [fx.reference, fx.cx]);
      expectLocked(fx);
      expect(fx.highlight).toHaveBeenCalledWith(fx.reference);
      expect(activateWindow).toHaveBeenCalled();
      expect(fx.focusHandle.focus).toHaveBeenCalled();
      expect(fx.scrollToItem).toHaveBeenCalledWith(expect.any(Number), "center");

      fx.collector.setPicking(true);
      fx.collector.recordHover(fx.reference, true);
      fx.collector.pinHover(fx.reference);
      fx.call("confirmPick", [fx.reference, fx.cx]);
      fx.call("confirmPick", [fx.reference, fx.cx]);
      expectLocked(fx);
      expect(fx.highlight).toHaveBeenCalledOnce();

      for (let round = 0; round < 5; round++) {
        capture(fx.collector, runtimeInstanceId, round % 3);
        fx.inspector.render(fx.cx as never);
        expectLocked(fx);
      }

      while (fx.timers.length > 0) {
        const tick = fx.timers.shift();
        tick?.();
        fx.inspector.render(fx.cx as never);
        expectLocked(fx);
      }
      expect(Reflect.get(fx.inspector, "pickedPulse")).toBe(false);
      expectLocked(fx);

      fx.setQuery("no-such-component");
      fx.inspector.render(fx.cx as never);
      expectLocked(fx);
      fx.setQuery("");
      fx.call("scrollSearchIntoView", []);
      expect(fx.scrollToItem).toHaveBeenLastCalledWith(expect.any(Number), "center");
      expectLocked(fx);

      fx.call("setMode", ["state", fx.cx]);
      fx.inspector.render(fx.cx as never);
      expect(Reflect.get(fx.inspector, "selection")).toBeDefined();
      fx.call("setMode", ["components", fx.cx]);
      fx.inspector.render(fx.cx as never);
      expect(fx.model().details?.title).toBe("Target");
      expect(fx.model().rows.some((row) => row.id === fx.model().selectedRow?.id)).toBe(false);
      fx.call("select", [fx.model().selectedRow?.selection, fx.cx, true]);
      expectLocked(fx);

      fx.call("togglePicking", [fx.cx]);
      capture(fx.collector, runtimeInstanceId, 2);
      fx.inspector.render(fx.cx as never);
      expectLocked(fx);
      fx.call("togglePicking", [fx.cx]);
      expectLocked(fx);

      fx.collector.clearPickCandidates();
      for (let round = 0; round < 3; round++) {
        capture(fx.collector, runtimeInstanceId, round);
        fx.inspector.render(fx.cx as never);
        expectLocked(fx);
      }

      fx.collector.closeView(runtimeInstanceId);
      fx.inspector.render(fx.cx as never);
      expect(Reflect.get(fx.inspector, "selection")).toBeDefined();
      expect(fx.clearHighlights).not.toHaveBeenCalled();
      capture(fx.collector, runtimeInstanceId, 1);
      fx.inspector.render(fx.cx as never);
      expectLocked(fx);
    } finally {
      Reflect.set(globalThis, "window", previousWindow);
      fx.collector.closeView(runtimeInstanceId);
    }
  },
);

test("a stale pinned reference that resolves to no row keeps the locked selection", () => {
  const fx = fixture(903);
  try {
    fx.collector.setPicking(true);
    fx.collector.recordHover(fx.reference, true);
    fx.collector.pinHover(fx.reference);
    fx.call("confirmPick", [fx.reference, fx.cx]);
    expectLocked(fx);
    const selection = Reflect.get(fx.inspector, "selection");
    const stale = { runtimeInstanceId: 903, renderId: 999, nodeId: 999 };
    Reflect.set(fx.inspector, "collector", {
      snapshot: () => ({
        revision: 99,
        views: fx.collector.snapshot().views,
        droppedViews: 0,
        picker: {
          enabled: true,
          candidates: [{ reference: stale, pinned: true }],
          droppedCandidates: 0,
        },
      }),
      subscribe: () => () => undefined,
      setPicking: vi.fn(),
      setRecording: vi.fn(),
      clearPickCandidates: vi.fn(),
    });
    fx.call("confirmPick", [stale, fx.cx]);
    expect(Reflect.get(fx.inspector, "selection")).toEqual(selection);
    expect(fx.clearHighlights).not.toHaveBeenCalled();
  } finally {
    fx.collector.closeView(903);
  }
});

test("explicitly selecting another row is the way the picked marker clears", () => {
  const fx = fixture(904);
  try {
    fx.collector.setPicking(true);
    fx.collector.recordHover(fx.reference, true);
    fx.collector.pinHover(fx.reference);
    fx.call("confirmPick", [fx.reference, fx.cx]);
    expectLocked(fx);
    const other = fx.model().rows.find((row) => row.label === "Other");
    expect(other).toBeDefined();
    if (!other) return;
    fx.call("select", [other.selection, fx.cx]);
    expect(fx.model().selectedRow?.label).toBe("Other");
    expect(fx.model().pickedRowId).toBeUndefined();
    expect(Reflect.get(fx.inspector, "pickedPulse")).toBe(false);
  } finally {
    fx.collector.closeView(904);
  }
});
