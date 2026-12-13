import { expect, test } from "vite-plus/test";
import {
  createRecorder,
  NOOP_RECORDER,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/recorder";
import { INSPECTION_LIMITS } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import type { AstNodeView } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import {
  compileFixture,
  FIXTURE_SOURCE,
} from "@/test/vite-plus/plugins/herdr-app-framework-compiler/inspection/fixture-compiler";

function findById(view: AstNodeView, id: number): AstNodeView | undefined {
  if (view.id === id) return view;
  for (const child of view.children) {
    const found = findById(child, id);
    if (found) return found;
  }
  return undefined;
}

test.each([
  [0, "ROOT", undefined, 0, 115],
  [1, "ELEMENT", "v_flex", 0, 115],
  [2, "DIRECTIVE", undefined, 8, 16],
  [3, "SIMPLE_EXPRESSION", undefined, 9, 12],
  [4, "SIMPLE_EXPRESSION", undefined, 14, 15],
  [5, "ATTRIBUTE", undefined, 17, 23],
  [6, "TEXT", undefined, 20, 23],
  [7, "ELEMENT", "text", 24, 48],
  [8, "INTERPOLATION", undefined, 30, 41],
  [9, "SIMPLE_EXPRESSION", undefined, 33, 38],
  [10, "ELEMENT", "button_el", 48, 106],
  [11, "DIRECTIVE", undefined, 59, 73],
  [12, "SIMPLE_EXPRESSION", undefined, 65, 72],
  [13, "DIRECTIVE", undefined, 74, 90],
  [14, "SIMPLE_EXPRESSION", undefined, 75, 80],
  [15, "SIMPLE_EXPRESSION", undefined, 82, 89],
  [16, "TEXT", undefined, 91, 94],
] as const)("assigns depth-first id %i to %s %s", (id, kind, tag, start, end) => {
  const { ast } = compileFixture(FIXTURE_SOURCE, createRecorder());
  const node = findById(ast, id);
  expect(node).toBeDefined();
  expect(node!.kind).toBe(kind);
  expect(node!.tag).toBe(tag);
  expect(node!.span).toEqual({ start, end });
});

test("gives ROOT and v_flex different ids although both span [0,115]", () => {
  const { ast } = compileFixture(FIXTURE_SOURCE, createRecorder());
  expect(ast.id).toBe(0);
  expect(findById(ast, 1)?.span).toEqual({ start: 0, end: 115 });
  expect(ast.span).toEqual({ start: 0, end: 115 });
});

test("keeps a node id across context.replaceNode", () => {
  const recorder = createRecorder();
  const { ast } = compileFixture(FIXTURE_SOURCE, recorder);
  const record = recorder.finish().transforms.find((item) => item.pass === "lower-tags");
  expect(record?.nodeId).toBe(1);
  expect(findById(ast, 1)?.tag).toBe("v_flex");
});

test("orders records across both passes", () => {
  const recorder = createRecorder();
  compileFixture(FIXTURE_SOURCE, recorder);
  const { transforms } = recorder.finish();
  const orders = transforms.map((item) => item.order);
  expect(orders).toEqual(orders.map((_value, index) => index));
  const lower = transforms.filter((item) => item.pass === "lower-tags");
  const marked = transforms.filter((item) => item.pass === "mark-events");
  expect(lower.length).toBeGreaterThan(0);
  expect(marked.length).toBeGreaterThan(0);
  expect(Math.max(...lower.map((item) => item.order))).toBeLessThan(
    Math.min(...marked.map((item) => item.order)),
  );
});

test("clips before and after to textChars", () => {
  const recorder = createRecorder();
  recorder.record({
    pass: "lower-tags",
    op: "edit",
    span: { start: 0, end: 10 },
    before: "x".repeat(1000),
    after: "y".repeat(1000),
  });
  const { transforms } = recorder.finish();
  expect(transforms[0]!.before).toHaveLength(INSPECTION_LIMITS.textChars);
  expect(transforms[0]!.after).toHaveLength(INSPECTION_LIMITS.textChars);
});

test("stops at recordsPerModule and reports truncated", () => {
  const recorder = createRecorder({ ...INSPECTION_LIMITS, recordsPerModule: 2 });
  for (let index = 0; index < 3; index += 1) {
    recorder.record({
      pass: "lower-tags",
      op: "edit",
      span: { start: index, end: index + 1 },
      before: "a",
      after: "b",
    });
  }
  const result = recorder.finish();
  expect(result.transforms).toHaveLength(2);
  expect(result.truncated).toBe(true);
});

test("NOOP_RECORDER records nothing", () => {
  expect(NOOP_RECORDER.enabled).toBe(false);
  expect(NOOP_RECORDER.finish()).toEqual({ transforms: [], truncated: false });
});
