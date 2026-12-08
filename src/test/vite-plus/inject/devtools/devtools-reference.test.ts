import { expect, test } from "vite-plus/test";
import type {
  ComponentTreeNode,
  ComponentTreeSnapshot,
  ComponentTreeView,
} from "@/vite-plus/inject/observability/component-tree";
import { publishedTrees } from "@/vite-plus/inject/devtools/devtools-reference";

function node(nodeId: number, sourceId: string, childIds: number[] = []): ComponentTreeNode {
  return { nodeId, kind: "div", sourceId, childIds, coverage: "opaque" } as ComponentTreeNode;
}

function view(runtimeInstanceId: number, renderId: number, nodes: ComponentTreeNode[]) {
  return {
    roleId: "orca-header",
    runtimeInstanceId,
    renderId,
    rootId: nodes[0]?.nodeId ?? 1,
    nodes,
    jsxCallsites: [],
    droppedNodes: 0,
    droppedAttachments: 0,
    droppedJsxCallsites: 0,
  } as ComponentTreeView;
}

function tree(...views: ComponentTreeView[]): ComponentTreeSnapshot {
  return {
    revision: 1,
    views,
    droppedViews: 0,
    picker: { enabled: false, candidates: [], droppedCandidates: 0 },
  };
}

const shown = tree(view(7, 10, [node(1, "a", [2, 3]), node(2, "row"), node(3, "row")]));
const rerendered = tree(view(7, 12, [node(1, "a", [4, 5]), node(4, "row"), node(5, "row")]));

test.for([
  {
    name: "a reference to the current render is kept",
    reference: { runtimeInstanceId: 7, renderId: 12, nodeId: 5 },
    current: rerendered,
    expected: { runtimeInstanceId: 7, renderId: 12, nodeId: 5 },
  },
  {
    name: "a stale reference maps to the same source and occurrence",
    reference: { runtimeInstanceId: 7, renderId: 10, nodeId: 3 },
    current: rerendered,
    expected: { runtimeInstanceId: 7, renderId: 12, nodeId: 5 },
  },
  {
    name: "a stale reference whose element is gone maps to the view root",
    reference: { runtimeInstanceId: 7, renderId: 10, nodeId: 3 },
    current: tree(view(7, 13, [node(1, "a")])),
    expected: { runtimeInstanceId: 7, renderId: 13, nodeId: 1 },
  },
  {
    name: "a reference that was never published is left alone",
    reference: { runtimeInstanceId: 7, renderId: 9, nodeId: 2 },
    current: rerendered,
    expected: { runtimeInstanceId: 7, renderId: 9, nodeId: 2 },
  },
  {
    name: "a reference to a closed view is left alone",
    reference: { runtimeInstanceId: 7, renderId: 10, nodeId: 2 },
    current: tree(),
    expected: { runtimeInstanceId: 7, renderId: 10, nodeId: 2 },
  },
])("$name", ({ reference, current, expected }) => {
  const published = publishedTrees();
  published.remember(shown);
  expect(published.resolve(reference, current)).toEqual(expected);
});

test("only the most recent published trees are remembered", () => {
  const published = publishedTrees();
  published.remember(shown);
  for (let renderId = 20; renderId < 28; renderId++)
    published.remember(tree(view(7, renderId, [node(1, "a")])));
  const reference = { runtimeInstanceId: 7, renderId: 10, nodeId: 3 };
  expect(published.resolve(reference, rerendered)).toEqual(reference);
});
