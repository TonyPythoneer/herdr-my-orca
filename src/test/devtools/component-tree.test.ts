import {
  div,
  View,
  type AsyncContext,
  type Context,
  type MouseButtonEvent,
  type MouseMoveEvent,
  type NativeElement,
} from "gpui-kit";
import { expect, test, vi } from "vite-plus/test";
import { compileSfc } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/compile";
import { applyNativeProps } from "@/app/runtime/elements";
import { MOD__DEVTOOLS_ID, MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import type { CoreRole } from "@/settings/definitions/core-mod-roles";
import {
  getObservationRecording,
  observeComponentRender,
  subscribeObservationRecording,
} from "@/devtools/services/recorder";
import {
  HEADER__TAB_ACTIVE_ID_PREFIX,
  HEADER__TAB_BAR_LIST_ID,
} from "@/settings/definitions/ui-ids/header-ids";
import DebugOrca, {
  debugComponentTree,
  devtoolsActions,
  observeAppendChild,
  observeNativeBuilder,
  observeNativeBuilderId,
  observeNativeBuilderMethod,
  overrideJsxProps,
  refreshDevtoolsTargets,
} from "@/devtools/runtime/debug";
import { createComponentTreeCollector } from "@/devtools/services/component-tree";
import { createDevtoolsModel } from "@/devtools/models/devtools-model";
import NativeDevtools from "@/devtools/runtime/native-devtools";
import type { CoreRoleView } from "@/app/runtime/native-orca";

vi.mock("@/devtools/services/heap-sampler", () => ({
  startHeapSampler: () => ({ cancel: () => undefined }),
}));

vi.hoisted(() => {
  vi.stubGlobal("__ORCA_COMPONENT_TREE_OPTIONS__", {
    sourceFiles: ["src/app/example.tsx"],
    staticIds: ["header--tab-bar-list"],
    idPrefixes: ["header--tab-active-"],
  });
});

const roleId = MOD__HEADER_ID;
debugComponentTree.setRecording(true);
const sourceId = "src/app/example.tsx#L1:C1";
const childSourceId = "src/app/example.tsx#L2:C1";

type JsxSource = { fileName: string; lineNumber: number; columnNumber: number };

function jsxDEV(
  component: string | ((props: object) => ReturnType<typeof div>),
  props: object,
  _key?: unknown,
  _isStaticChildren?: boolean,
  source?: JsxSource,
): ReturnType<typeof div> {
  const builder = typeof component === "string" ? div() : component(props);
  if (source)
    debugComponentTree.markJsx(
      builder,
      typeof component === "string" ? component : "component",
      `${source.fileName}#L${source.lineNumber}:C${source.columnNumber}`,
      props,
    );
  return builder;
}

test("retains only linked builder metadata from native child and children calls", () => {
  const view = { roleId, runtimeInstanceId: 1 };
  const parent = {
    child(_child: unknown) {
      return this;
    },
    children(_children: unknown) {
      return this;
    },
    id(_id: unknown) {
      return this;
    },
  };
  try {
    const output = debugComponentTree.captureView(view, () => {
      const root = observeNativeBuilder(parent, "div", sourceId);
      observeNativeBuilder({ privateLabel: "disconnected secret" }, "div", sourceId);
      const child = observeNativeBuilder({}, "span", sourceId);
      const other = observeNativeBuilder({}, "p", sourceId);
      const next = observeNativeBuilderMethod(root, "child").child(child);
      observeNativeBuilderId(next).id(HEADER__TAB_ACTIVE_ID_PREFIX + "private terminal");
      return observeNativeBuilderMethod(next, "children").children([other, "private text"]);
    });

    expect(output).toBe(parent);
    const nodes = debugComponentTree.snapshot().views[0]?.nodes;
    expect(nodes).toMatchObject([
      {
        kind: "div",
        childIds: [3, 4],
        semanticId: HEADER__TAB_ACTIVE_ID_PREFIX,
        coverage: "opaque",
      },
      { kind: "span", childIds: [] },
      { kind: "p", childIds: [] },
    ]);
    expect(JSON.stringify(nodes)).not.toContain("private");
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test("counts captured and dropped nodes when the collector limit is reached", ({ expect }) => {
  const collector = createComponentTreeCollector({
    sourceFiles: ["src/app/example.tsx"],
    limits: { maxNodes: 4 },
  });
  collector.captureView({ roleId, runtimeInstanceId: 91 }, () => {
    const nodes = Array.from({ length: 10 }, () =>
      collector.markBuilder({}, { kind: "div", sourceId }),
    );
    for (let index = 0; index < nodes.length - 1; index++)
      collector.attachChild(nodes[index], nodes[index + 1]);
    return nodes[0];
  });
  const view = collector.snapshot().views.find((item) => item.runtimeInstanceId === 91);
  expect(view).toBeDefined();
  expect(view!.nodes.length + view!.droppedNodes).toBe(10);
});

test("a failed attachment preserves the thrown error and the last successful render", () => {
  const view = { roleId, runtimeInstanceId: 2 };
  const exception = new Error("native render failed");
  const parent = {
    child() {
      throw exception;
    },
  };
  try {
    debugComponentTree.captureView(view, () => observeNativeBuilder({}, "div", sourceId));
    const previous = debugComponentTree.snapshot();
    expect(() =>
      debugComponentTree.captureView(view, () =>
        observeNativeBuilderMethod(observeNativeBuilder(parent, "div", sourceId), "child").child(
          {},
        ),
      ),
    ).toThrow(exception);
    expect(debugComponentTree.snapshot()).toBe(previous);
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test("records finite move bounds without consuming input and ignores old events after closing", () => {
  const view = { roleId, runtimeInstanceId: 3 };
  const moveHandlers: Array<
    (event: Pick<MouseMoveEvent, "bounds">, cx: Pick<Context, "stop_propagation">) => void
  > = [];
  const observerFailure = new Error("from the native registration");
  const order: string[] = [];
  const builder = {
    on_mouse_move(handler: (typeof moveHandlers)[number]) {
      moveHandlers.push(handler);
      return this;
    },
  };
  const failed = {
    on_mouse_move() {
      throw observerFailure;
    },
  };
  const bounds = { x: 1, y: 2, width: 3, height: 4 };
  try {
    debugComponentTree.captureView(view, () => {
      expect(observeNativeBuilder(failed, "div", sourceId)).toBe(failed);
      expect(observeNativeBuilder(builder, "div", sourceId)).toBe(builder);
      builder.on_mouse_move(() => order.push("product"));
      return builder;
    });
    const cx = { stop_propagation: vi.fn() };
    for (const handler of moveHandlers) handler({ bounds }, cx);
    expect(order).toEqual(["product"]);
    expect(cx.stop_propagation).not.toHaveBeenCalled();
    expect(debugComponentTree.snapshot().views[0]?.nodes[0]?.bounds).toEqual(bounds);
    debugComponentTree.closeView(view.runtimeInstanceId);
    const closed = debugComponentTree.snapshot();
    moveHandlers[0]?.({ bounds: { ...bounds, width: 5 } }, cx);
    expect(debugComponentTree.snapshot()).toBe(closed);
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test("devtools bounds tracking keeps the product move and hover handlers when the host keeps one handler per event", () => {
  const view = { roleId, runtimeInstanceId: 34 };
  const slots: Record<string, (...args: never[]) => void> = {};
  const builder = {
    on_mouse_move(handler: (...args: never[]) => void) {
      slots.on_mouse_move = handler;
      return this;
    },
    on_hover(handler: (...args: never[]) => void) {
      slots.on_hover = handler;
      return this;
    },
  };
  const product = { move: vi.fn(), hover: vi.fn() };
  const bounds = { x: 1, y: 2, width: 3, height: 4 };
  const cx = { notify: vi.fn(), stop_propagation: vi.fn() };

  try {
    debugComponentTree.setPicking(true);
    debugComponentTree.captureView(view, () =>
      observeNativeBuilder(
        applyNativeProps(
          builder,
          overrideJsxProps(sourceId, [
            ["on_mouse_move", product.move],
            ["on_hover", product.hover],
          ]),
        ),
        "div",
        sourceId,
      ),
    );
    (slots.on_mouse_move as (event: unknown, cx: unknown) => void)({ bounds }, cx);
    (slots.on_hover as (hovered: boolean, cx: unknown) => void)(true, cx);
    expect(product.move).toHaveBeenCalledWith({ bounds }, cx);
    expect(product.hover).toHaveBeenCalledWith(true, cx);
    expect(debugComponentTree.snapshot().views[0]?.nodes[0]?.bounds).toEqual(bounds);
  } finally {
    debugComponentTree.setPicking(false);
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test("a binding left by a failed element is not used by an unrelated builder", () => {
  const view = { roleId, runtimeInstanceId: 35 };
  const registered: string[] = [];
  const unrelated = {
    on_mouse_move() {
      registered.push("on_mouse_move");
      return this;
    },
  };
  try {
    debugComponentTree.captureView(view, () => {
      overrideJsxProps("src/app/failed.tsx#L1:C1", [["on_mouse_move", () => undefined]]);
      return observeNativeBuilder(unrelated, "div", sourceId);
    });
    expect(registered).toEqual(["on_mouse_move"]);
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test("builders rendered outside pick mode skip the pick handlers", () => {
  const view = { roleId, runtimeInstanceId: 33 };
  const registered: string[] = [];
  const builder = {
    on_mouse_move() {
      registered.push("on_mouse_move");
      return this;
    },
    on_hover() {
      registered.push("on_hover");
      return this;
    },
    on_mouse_down() {
      registered.push("on_mouse_down");
      return this;
    },
  };
  try {
    debugComponentTree.captureView(view, () => observeNativeBuilder(builder, "div", sourceId));
    expect(registered).toEqual(["on_mouse_move"]);
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test("pick mode locks on left or right click, ends picking and mutes product pointer actions", () => {
  const view = { roleId, runtimeInstanceId: 31 };
  const mouseDownHandlers: Array<{
    button: string;
    handler: (event: MouseButtonEvent, cx: Context) => void;
  }> = [];
  const registered: string[] = [];
  const builder = {
    on_mouse_move() {
      return this;
    },
    on_hover() {
      return this;
    },
    on_mouse_down(button: string, handler: (event: MouseButtonEvent, cx: Context) => void) {
      mouseDownHandlers.push({ button, handler });
      return this;
    },
    on_click() {
      registered.push("on_click");
      return this;
    },
    on_mouse_up() {
      registered.push("on_mouse_up");
      return this;
    },
    on_mouse_down_out() {
      registered.push("on_mouse_down_out");
      return this;
    },
    on_item_click() {
      registered.push("on_item_click");
      return this;
    },
    on_item_secondary_click() {
      registered.push("on_item_secondary_click");
      return this;
    },
    on_token_click() {
      registered.push("on_token_click");
      return this;
    },
    on_link_click() {
      registered.push("on_link_click");
      return this;
    },
  };
  const cx = { stop_propagation: vi.fn() } as unknown as Context;
  const click: MouseButtonEvent = {
    button: "right",
    click_count: 1,
    position: { x: 1, y: 2 },
    modifiers: { shift: false, control: false, alt: false, platform: false, function: false },
  };
  const before = devtoolsActions.lastPick()?.seq ?? 0;

  try {
    debugComponentTree.setPicking(true);
    debugComponentTree.captureView(view, () => observeNativeBuilder(builder, "div", sourceId));
    builder.on_click();
    builder.on_mouse_up();
    builder.on_mouse_down_out();
    builder.on_item_click();
    builder.on_item_secondary_click();
    builder.on_token_click();
    builder.on_link_click();
    builder.on_mouse_down("left", () => undefined);
    builder.on_mouse_down("right", () => undefined);
    expect(registered).toEqual([]);
    expect(mouseDownHandlers.map(({ button }) => button)).toEqual(["left", "right"]);
    const renderId = debugComponentTree
      .snapshot()
      .views.find((item) => item.runtimeInstanceId === view.runtimeInstanceId)?.renderId;

    mouseDownHandlers[0]?.handler(click, cx);
    expect(cx.stop_propagation).toHaveBeenCalledTimes(1);
    expect(debugComponentTree.isPicking()).toBe(false);
    expect(devtoolsActions.lastPick()).toEqual({
      seq: before + 1,
      reference: { runtimeInstanceId: view.runtimeInstanceId, renderId, nodeId: 1 },
    });

    mouseDownHandlers[0]?.handler(click, cx);
    expect(devtoolsActions.lastPick()?.seq).toBe(before + 1);
  } finally {
    debugComponentTree.setPicking(false);
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test.for([
  {
    picking: true,
    expected: [
      ["px", 2],
      ["on_hover", "hover"],
    ],
  },
  {
    picking: false,
    expected: [
      ["px", 2],
      ["on_hover", "hover"],
      ["on_click", "click"],
      ["on_mouse_down", ["left", "down"]],
      ["on_mouse_up", ["left", "up"]],
      ["on_mouse_down_out", "down-out"],
      ["on_item_click", "item"],
      ["on_item_secondary_click", "item-secondary"],
      ["on_token_click", "token"],
      ["on_link_click", "link"],
    ],
  },
])(
  "JSX pointer actions are muted only while picking: picking $picking",
  ({ picking, expected }) => {
    const props = [
      ["px", 2],
      ["on_hover", "hover"],
      ["on_click", "click"],
      ["on_mouse_down", ["left", "down"]],
      ["on_mouse_up", ["left", "up"]],
      ["on_mouse_down_out", "down-out"],
      ["on_item_click", "item"],
      ["on_item_secondary_click", "item-secondary"],
      ["on_token_click", "token"],
      ["on_link_click", "link"],
    ] as const;
    try {
      debugComponentTree.setPicking(picking);
      expect(overrideJsxProps(sourceId, props)).toEqual(expected);
    } finally {
      debugComponentTree.setPicking(false);
    }
  },
);

test.for([
  { name: "null", value: null, method: undefined },
  { name: "false", value: false, method: undefined },
  { name: "an element", value: "child", method: "child" },
  { name: "an array", value: ["a", "b"], method: "children" },
])("observeAppendChild attaches $name with $method", ({ value, method }) => {
  const calls: Array<[string, unknown]> = [];
  const el = {
    child(argument: unknown) {
      calls.push(["child", argument]);
      return this;
    },
    children(argument: unknown) {
      calls.push(["children", argument]);
      return this;
    },
  };
  expect(observeAppendChild(el as unknown as NativeElement, value)).toBe(el);
  expect(calls).toEqual(method ? [[method, value]] : []);
});

test("distinct JSX component instances can share a callsite and keep proven links", () => {
  const view = { roleId, runtimeInstanceId: 4 };
  const source = { fileName: "src/app/example.tsx", lineNumber: 10, columnNumber: 4 };
  const root = {
    children(_children: unknown) {
      return this;
    },
    id(_id: unknown) {
      return this;
    },
  };
  const component = () => Object.assign(div(), { then: undefined });
  try {
    debugComponentTree.captureView(view, () => {
      const parent = observeNativeBuilder(root, "div", sourceId);
      observeNativeBuilderId(parent).id(HEADER__TAB_BAR_LIST_ID);
      return observeNativeBuilderMethod(parent, "children").children([
        jsxDEV(component, {}, undefined, false, source),
        jsxDEV(component, {}, undefined, false, source),
      ]);
    });
    expect(debugComponentTree.snapshot().views[0]).toMatchObject({
      nodes: [
        { kind: "div", childIds: [2, 3], semanticId: HEADER__TAB_BAR_LIST_ID },
        { kind: "unobserved", nodeId: 2, coverage: "unobserved" },
        { kind: "unobserved", nodeId: 3, coverage: "unobserved" },
      ],
      jsxCallsites: [
        { instanceId: 1, nodeId: 2, kind: "component", sourceId: "src/app/example.tsx#L10:C4" },
        { instanceId: 2, nodeId: 3, kind: "component", sourceId: "src/app/example.tsx#L10:C4" },
      ],
    });
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test("publishes from the debug view entry and removes the capture when the role closes", () => {
  const exception = new Error("view render failed");
  const closed = vi.fn();
  const root = Object.assign(div(), { then: undefined });
  let failing = false;
  class TestView extends DebugOrca {
    protected initRole() {
      this.role = {
        render: () => {
          const result = observeNativeBuilder(root, "div", sourceId);
          if (failing) throw exception;
          return result;
        },
        close: closed,
      };
    }
  }
  const view = new TestView();
  const cx = {} as Context;
  const asyncCx = { spawn: (run: (cx: AsyncContext) => void) => run(asyncCx) } as AsyncContext;
  view.init({ role: roleId }, asyncCx);
  try {
    expect(view.render(cx)).toBe(root);
    const previous = debugComponentTree.snapshot();
    expect(previous.views[0]).toMatchObject({ roleId, nodes: [{ kind: "div", sourceId }] });
    failing = true;
    expect(() => view.render(cx)).toThrow(exception);
    expect(debugComponentTree.snapshot()).toBe(previous);
  } finally {
    view.close(asyncCx);
  }
  expect(closed).toHaveBeenCalledWith(asyncCx);
  expect(debugComponentTree.snapshot().views).toEqual([]);
});

test.each([
  {
    name: "a plain render before any refresh is not collected",
    refresh: false,
    kinds: [],
    notifications: 0,
  },
  {
    name: "the first render after an explicit refresh collects the native tree",
    refresh: true,
    kinds: ["div", "span"],
    notifications: 1,
  },
])(
  "the DevTools role collects its own tree only on explicit refresh: $name",
  ({ refresh, kinds, notifications }) => {
    const parent = {
      child() {
        return this;
      },
    };
    const child = {};
    class TestView extends DebugOrca {
      protected initRole() {
        this.role = {
          render: () =>
            observeNativeBuilderMethod(
              observeNativeBuilder(parent, "div", sourceId),
              "child",
            ).child(observeNativeBuilder(child, "span", childSourceId)),
        };
      }
    }
    const view = new TestView();
    const cx = {} as Context;
    const asyncCx = { spawn: (run: (cx: AsyncContext) => void) => run(asyncCx) } as AsyncContext;
    const listener = vi.fn();
    const unsubscribe = debugComponentTree.subscribe(listener);
    view.init({ role: MOD__DEVTOOLS_ID }, asyncCx);
    try {
      if (refresh) refreshDevtoolsTargets();
      const eventCount = getObservationRecording().events.length;
      view.render(cx);
      expect(getObservationRecording().events).toHaveLength(eventCount);
      const collected = debugComponentTree.snapshot().views;
      expect(collected.map((item) => item.roleId)).toEqual(refresh ? [MOD__DEVTOOLS_ID] : []);
      expect(collected.flatMap((item) => item.nodes.map((node) => node.kind))).toEqual(kinds);
      const afterFirstRender = debugComponentTree.snapshot();

      view.render(cx);
      expect(debugComponentTree.snapshot()).toBe(afterFirstRender);
      expect(listener).toHaveBeenCalledTimes(notifications);
    } finally {
      unsubscribe();
      view.close(asyncCx);
    }
    expect(debugComponentTree.snapshot().views).toEqual([]);
  },
);

test.each([
  { name: "DevTools", viewRole: MOD__DEVTOOLS_ID, recorded: 0 },
  { name: "another mod", viewRole: MOD__HEADER_ID, recorded: 2 },
])("component renders in the $name role record $recorded events", ({ viewRole, recorded }) => {
  const root = Object.assign(div(), { then: undefined });
  class TestView extends DebugOrca {
    protected initRole() {
      this.role = {
        render: () =>
          observeComponentRender("src/devtools/runtime/native-devtools.tsx#L1:C1", () =>
            observeNativeBuilder(root, "div", sourceId),
          ),
      };
    }
  }
  const view = new TestView();
  const cx = {} as Context;
  const asyncCx = { spawn: (run: (cx: AsyncContext) => void) => run(asyncCx) } as AsyncContext;
  const lastSequence = () => getObservationRecording().events.at(-1)?.sequence ?? 0;
  view.init({ role: viewRole }, asyncCx);
  const listener = vi.fn();
  const unsubscribe = subscribeObservationRecording(listener);
  try {
    refreshDevtoolsTargets();
    const before = lastSequence();
    expect(view.render(cx)).toBe(root);
    expect(lastSequence() - before).toBe(recorded);
    expect(listener).toHaveBeenCalledTimes(recorded);
  } finally {
    unsubscribe();
    view.close(asyncCx);
  }
});

test("the DevTools view is listed outside the layout in the Components tab", () => {
  const root = Object.assign(div(), { then: undefined });
  class TestView extends DebugOrca {
    protected initRole() {
      this.role = { render: () => observeNativeBuilder(root, "div", sourceId) };
    }
  }
  const view = new TestView();
  const cx = {} as Context;
  const asyncCx = { spawn: (run: (cx: AsyncContext) => void) => run(asyncCx) } as AsyncContext;
  view.init({ role: MOD__DEVTOOLS_ID }, asyncCx);
  try {
    refreshDevtoolsTargets();
    view.render(cx);
    const model = createDevtoolsModel({
      snapshot: debugComponentTree.snapshot(),
      recording: getObservationRecording(),
      mode: "components",
      query: "Devtools",
    });
    expect(model.rows.slice(-2).map(({ label, depth }) => ({ label, depth }))).toEqual([
      { label: "OutsideLayout", depth: 0 },
      { label: "Devtools", depth: 1 },
    ]);
  } finally {
    view.close(asyncCx);
  }
});

test("the DevTools Builders tab lists its own native tags with their nesting", () => {
  const parent = {
    child() {
      return this;
    },
  };
  const child = {};
  class TestView extends DebugOrca {
    protected initRole() {
      this.role = {
        render: () =>
          observeNativeBuilderMethod(observeNativeBuilder(parent, "div", sourceId), "child").child(
            observeNativeBuilder(child, "span", childSourceId),
          ),
      };
    }
  }
  const view = new TestView();
  const cx = {} as Context;
  const asyncCx = { spawn: (run: (cx: AsyncContext) => void) => run(asyncCx) } as AsyncContext;
  view.init({ role: MOD__DEVTOOLS_ID }, asyncCx);
  try {
    refreshDevtoolsTargets();
    view.render(cx);
    const model = createDevtoolsModel({
      snapshot: debugComponentTree.snapshot(),
      recording: getObservationRecording(),
      mode: "builders",
      query: "span",
    });
    expect(model.rows.map(({ label, depth }) => ({ label, depth }))).toEqual([
      { label: "div #1", depth: 0 },
      { label: "span #2", depth: 1 },
    ]);
  } finally {
    view.close(asyncCx);
  }
});

test("the DevTools view captures its own tree once per refresh and not on its own renders", () => {
  const root = Object.assign(div(), { then: undefined });
  class TestView extends DebugOrca {
    protected initRole() {
      this.role = { render: () => observeNativeBuilder(root, "div", sourceId) };
    }
  }
  const view = new TestView();
  const cx = {} as Context;
  const asyncCx = { spawn: (run: (cx: AsyncContext) => void) => run(asyncCx) } as AsyncContext;
  const inspectorCaptured = () =>
    debugComponentTree.snapshot().views.some((candidate) => candidate.roleId === MOD__DEVTOOLS_ID);
  const publishes = () => debugComponentTree.snapshot().revision;
  view.init({ role: MOD__DEVTOOLS_ID }, asyncCx);
  try {
    refreshDevtoolsTargets();
    view.render(cx);
    expect(inspectorCaptured()).toBe(true);
    const firstRevision = publishes();
    view.render(cx);
    expect(publishes()).toBe(firstRevision);
    refreshDevtoolsTargets();
    view.render(cx);
    expect(publishes()).toBeGreaterThan(firstRevision);
  } finally {
    view.close(asyncCx);
  }
});

test.for([
  { name: "inside the main app", props: { role: MOD__DEVTOOLS_ID }, outlines: true },
  {
    name: "in the separate DevTools window",
    props: { role: MOD__DEVTOOLS_ID, remote: true },
    outlines: false,
  },
])("creates the debug DevTools role $name", ({ props, outlines }) => {
  class RoleFactory extends DebugOrca {
    create(role: CoreRole): CoreRoleView | undefined {
      return this.createRole(role);
    }
  }
  const host = globalThis as typeof globalThis & { __herdrProps?: () => unknown };
  const previous = host.__herdrProps;
  host.__herdrProps = () => props;
  try {
    const created = new RoleFactory().create(MOD__DEVTOOLS_ID);
    expect(created).toBeInstanceOf(NativeDevtools);
    expect(created).not.toBeInstanceOf(View);
    expect(Reflect.get(Reflect.get(created ?? {}, "source") ?? {}, "layoutOutlines")).toBe(
      outlines,
    );
  } finally {
    host.__herdrProps = previous;
  }
});

test("sfc tags and function components associate with the original observed builder", () => {
  const view = { roleId, runtimeInstanceId: 5 };
  const location = (lineNumber: number) => ({
    fileName: "src/app/example.tsx",
    lineNumber,
    columnNumber: 1,
  });
  const nativeResult = Object.assign(div(), { then: undefined });
  const inner = () => observeNativeBuilder(nativeResult, "div", sourceId);
  const outer = () => {
    const renderInner = () => jsxDEV(inner, {}, undefined, false, location(10));
    renderInner();
    return renderInner();
  };
  try {
    debugComponentTree.captureView(view, () => jsxDEV(outer, {}, undefined, false, location(11)));
    expect(debugComponentTree.snapshot().views[0]).toMatchObject({
      nodes: [{ nodeId: 1, kind: "div", sourceId }],
      jsxCallsites: [
        { instanceId: 1, nodeId: 1, kind: "component", sourceId: "src/app/example.tsx#L10:C1" },
        { instanceId: 2, nodeId: 1, kind: "component", sourceId: "src/app/example.tsx#L10:C1" },
        { instanceId: 3, nodeId: 1, kind: "component", sourceId: "src/app/example.tsx#L11:C1" },
      ],
    });
    debugComponentTree.captureView(view, () =>
      Object.assign(jsxDEV("span", {}, undefined, false, location(12)), { then: undefined }),
    );
    expect(debugComponentTree.snapshot().views[0]).toMatchObject({
      nodes: [{ nodeId: 1, kind: "unobserved", coverage: "unobserved" }],
      jsxCallsites: [
        { instanceId: 1, nodeId: 1, kind: "span", sourceId: "src/app/example.tsx#L12:C1" },
      ],
    });
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

function fakeBuilder(): object {
  const builder: object = new Proxy(
    {},
    {
      get(_target, key) {
        if (key === "then" || typeof key === "symbol") return undefined;
        if (key === "when")
          return (condition: unknown, branch: (element: object) => object) =>
            condition ? branch(builder) : builder;
        return () => builder;
      },
    },
  );
  return builder;
}

function instrumentedRender(source: string): (...args: unknown[]) => unknown {
  const { code: output } = compileSfc(source, "src/app/example.tsx", {
    profile: "debug",
    layout: false,
    arity: new Map(),
  });
  const bindings =
    output.match(/import \{ ([^}]+) \} from "@\/devtools\/runtime\/debug";/)?.[1] ?? "";
  const helpers = Object.fromEntries(
    bindings.split(", ").map((binding) => binding.split(" as ").reverse()),
  );
  const runtime: Record<string, unknown> = {
    observeNativeBuilder,
    observeNativeBuilderId,
    observeNativeBuilderMethod,
  };
  const execute = new Function(
    "div",
    "h_flex",
    ...Object.keys(helpers),
    output.replace(/^import[^\n]+\n/gm, "") + "\nreturn render;",
  );
  return execute(fakeBuilder, fakeBuilder, ...Object.values(helpers).map((name) => runtime[name]));
}

test("instrumented styling chains, callbacks, variables and mapped children publish their edges", () => {
  const view = { roleId, runtimeInstanceId: 31 };
  const render = instrumentedRender(
    [
      'import { div } from "gpui-kit";',
      'import { h_flex } from "gpui-base";',
      "function render(items, flag) {",
      "  const panel = div().relative().mt(4).pt(7).child(h_flex());",
      "  panel.children(items.map(() => div()));",
      "  return panel.when(flag, (el) => el.child(div())).when(flag, (el) => el.child(h_flex()));",
      "}",
    ].join("\n"),
  );
  try {
    debugComponentTree.captureView(view, () => render([1, 2], true));
    expect(debugComponentTree.snapshot().views[0]?.nodes).toMatchObject([
      { nodeId: 1, kind: "div", childIds: [2, 3, 4, 5, 6], coverage: "opaque" },
      { nodeId: 2, kind: "h_flex", childIds: [] },
      { nodeId: 3, kind: "div", childIds: [] },
      { nodeId: 4, kind: "div", childIds: [] },
      { nodeId: 5, kind: "div", childIds: [] },
      { nodeId: 6, kind: "h_flex", childIds: [] },
    ]);
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});

test.for([
  ["a string", "text"],
  ["a number", 7],
  ["undefined", undefined],
  ["null", null],
] as const)("debug attachment observers pass %s receivers through unchanged", ([, receiver]) => {
  expect(observeNativeBuilderMethod(receiver, "child")).toBe(receiver);
  expect(observeNativeBuilderId(receiver)).toBe(receiver);
});

test("debug attachment observers call non-builder objects natively and record nothing", () => {
  const view = { roleId, runtimeInstanceId: 32 };
  const calls: unknown[] = [];
  const plain = {
    child(argument: unknown) {
      calls.push(argument);
      return plain;
    },
  };
  try {
    const output = debugComponentTree.captureView(view, () => {
      const root = observeNativeBuilder(fakeBuilder(), "div", sourceId);
      expect(observeNativeBuilderMethod(plain, "child").child(root)).toBe(plain);
      return root;
    });
    expect(calls).toEqual([output]);
    expect(debugComponentTree.snapshot().views[0]?.nodes).toMatchObject([
      { nodeId: 1, kind: "div", childIds: [] },
    ]);
  } finally {
    debugComponentTree.closeView(view.runtimeInstanceId);
  }
});
