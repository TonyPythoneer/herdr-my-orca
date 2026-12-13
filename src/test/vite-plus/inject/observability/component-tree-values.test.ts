import { expect, test, vi } from "vite-plus/test";
import { MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import { createComponentTreeCollector } from "@/vite-plus/inject/observability/component-tree";

const sourceId = "src/app/Component.tsx#L1:C1";

function builder(): object {
  return {
    child() {
      return this;
    },
  };
}

test("stores the style chain, JSX props with changed keys and view state with changed fields", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 7 };
  const render = (title: string, count: number) =>
    collector.captureView(
      view,
      () => {
        const root = builder();
        collector.markBuilder(root, { kind: "div", sourceId, style: ".p(16).gap(4)" });
        collector.markJsx(root, "component", sourceId, { title, children: ["hidden"] });
        return root;
      },
      () => ({ count, label: "fixed" }),
    );

  render("First", 1);
  render("Second", 1);
  render("Second", 2);
  const published = collector.snapshot().views[0];
  expect(published?.nodes[0]).toMatchObject({ style: ".p(16).gap(4)" });
  expect(published?.jsxCallsites[0]).toMatchObject({
    props: { title: '"Second"' },
    changedProps: [],
  });
  expect(published?.state).toEqual({ count: "2", label: '"fixed"' });
  expect(published?.changedState).toEqual(["count"]);
});

test("reports changed props per occurrence of a repeated callsite", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 8 };
  const render = (labels: readonly string[]) =>
    collector.captureView(view, () => {
      const root = builder();
      collector.markBuilder(root, { kind: "div", sourceId });
      for (const label of labels) {
        const row = builder();
        collector.markBuilder(row, { kind: "div", sourceId });
        collector.markJsx(row, "component", sourceId, { label });
        collector.attachChild(root, row);
      }
      return root;
    });
  render(["a", "b"]);
  render(["a", "c"]);
  expect(collector.snapshot().views[0]?.jsxCallsites.map((site) => site.changedProps)).toEqual([
    [],
    ["label"],
  ]);
});

test("highlights are kept per view and removed when the view closes", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const bounds = { x: 1, y: 2, width: 3, height: 4 };
  collector.setHighlight(9, bounds);
  expect(collector.highlightFor(9)).toEqual(bounds);
  collector.setHighlight(9, undefined);
  expect(collector.highlightFor(9)).toBeUndefined();
  collector.setHighlight(9, bounds);
  collector.closeView(9);
  expect(collector.highlightFor(9)).toBeUndefined();
});

test("reports the native source of a builder only while its render is captured", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 10 };
  const root = builder();
  let inside: string | undefined;
  collector.captureView(view, () => {
    collector.markBuilder(root, { kind: "div", sourceId });
    inside = collector.nativeSourceId(root);
    return root;
  });
  expect(inside).toBe(sourceId);
  expect(collector.nativeSourceId(root)).toBeUndefined();
});

test("pointer bounds are stored without notifying listeners and appear in the next snapshot", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 11 };
  const root = builder();
  collector.captureView(view, () => {
    collector.markBuilder(root, { kind: "div", sourceId });
    return root;
  });
  const renderId = collector.snapshot().views[0]?.renderId ?? 0;
  const listener = vi.fn();
  const stop = collector.subscribe(listener);
  const bounds = { x: 1, y: 2, width: 3, height: 4 };
  collector.recordBounds({ runtimeInstanceId: 11, renderId, nodeId: 1 }, bounds);
  collector.recordBounds({ runtimeInstanceId: 11, renderId: renderId + 1, nodeId: 1 }, bounds);
  stop();
  expect(listener).not.toHaveBeenCalled();
  expect(collector.snapshot().views[0]?.nodes[0]?.bounds).toEqual(bounds);
});

test("component markers attach only to builders observed in the current render", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 12 };
  const root = builder();
  collector.captureView(view, () => {
    collector.markBuilder(root, { kind: "div", sourceId });
    collector.markComponent(root, "header", sourceId);
    collector.markComponent({ plain: true }, "data", sourceId);
    collector.markComponent("text", "label", sourceId);
    collector.markComponent(root, "header", "outside/allowed.ts#L1:C1");
    return root;
  });
  collector.markComponent(root, "late", sourceId);
  expect(collector.snapshot().views[0]?.jsxCallsites).toEqual([
    { instanceId: 1, nodeId: 1, kind: "component", sourceId, name: "header" },
  ]);
});

test("the outermost component marker on a builder replaces inner helper markers", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 14 };
  const root = builder();
  collector.captureView(view, () => {
    collector.markBuilder(root, { kind: "div", sourceId });
    collector.markJsx(root, "div", sourceId);
    collector.markComponent(root, "box", sourceId);
    collector.markComponent(root, "frame", sourceId);
    collector.markComponent(root, "IconButton", sourceId);
    return root;
  });
  expect(collector.snapshot().views[0]?.jsxCallsites.map(({ kind, name }) => [kind, name])).toEqual(
    [
      ["div", undefined],
      ["component", "IconButton"],
    ],
  );
});

test("recording can be turned off, which keeps the last views and skips capture", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 13 };
  const render = () =>
    collector.captureView(view, () => {
      const root = builder();
      collector.markBuilder(root, { kind: "div", sourceId });
      expect(collector.capturing()).toBe(collector.isRecording());
      return root;
    });
  render();
  const captured = collector.snapshot().views;
  expect(captured).toHaveLength(1);
  collector.setRecording(false);
  render();
  expect(collector.snapshot().views).toEqual(captured);
  collector.setRecording(true);
  render();
  expect(collector.snapshot().views[0]?.renderId).not.toBe(captured[0]?.renderId);
  expect(collector.capturing()).toBe(false);
});

test("a capture that runs past its time budget stops recording and reports the drops", () => {
  const collector = createComponentTreeCollector({ sourceFiles: ["src/app/Component.tsx"] });
  const view = { roleId: MOD__HEADER_ID, runtimeInstanceId: 14 };
  let now = 1_000;
  const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
  try {
    collector.captureView(view, () => {
      const root = builder();
      collector.markBuilder(root, { kind: "div", sourceId });
      now += 25;
      for (let index = 0; index < 300; index++) {
        const child = builder();
        collector.markBuilder(child, { kind: "div", sourceId });
        collector.attachChild(root, child);
      }
      return root;
    });
  } finally {
    clock.mockRestore();
  }
  const published = collector.snapshot().views[0];
  expect(published?.nodes.length).toBeLessThan(301);
  expect(published?.droppedNodes).toBeGreaterThan(0);
});
