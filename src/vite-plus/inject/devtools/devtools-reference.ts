import type {
  ComponentTreeNode,
  ComponentTreeNodeReference,
  ComponentTreeSnapshot,
  ComponentTreeView,
} from "@/vite-plus/inject/observability/component-tree";

const PUBLISHED_HISTORY = 8;

function sameRender(view: ComponentTreeView, reference: ComponentTreeNodeReference): boolean {
  return (
    view.runtimeInstanceId === reference.runtimeInstanceId && view.renderId === reference.renderId
  );
}

function sameSource(view: ComponentTreeView, sourceId: string): ComponentTreeNode[] {
  return view.nodes
    .filter((node) => node.kind !== "unobserved" && node.sourceId === sourceId)
    .sort((left, right) => left.nodeId - right.nodeId);
}

export function publishedTrees(): {
  remember(tree: ComponentTreeSnapshot): void;
  resolve(
    reference: ComponentTreeNodeReference,
    current: ComponentTreeSnapshot,
  ): ComponentTreeNodeReference;
} {
  const trees: ComponentTreeSnapshot[] = [];
  return {
    remember(tree) {
      trees.push(tree);
      trees.splice(0, Math.max(0, trees.length - PUBLISHED_HISTORY));
    },
    resolve(reference, current) {
      if (current.views.some((view) => sameRender(view, reference))) return reference;
      const shown = trees.flatMap((tree) => tree.views).find((view) => sameRender(view, reference));
      const node = shown?.nodes.find((candidate) => candidate.nodeId === reference.nodeId);
      const live = current.views.find(
        (view) => view.runtimeInstanceId === reference.runtimeInstanceId,
      );
      if (!shown || !node || !live) return reference;
      const target =
        node.kind === "unobserved"
          ? undefined
          : sameSource(live, node.sourceId)[
              sameSource(shown, node.sourceId).findIndex(
                (candidate) => candidate.nodeId === node.nodeId,
              )
            ];
      return {
        runtimeInstanceId: live.runtimeInstanceId,
        renderId: live.renderId,
        nodeId: target?.nodeId ?? live.rootId,
      };
    },
  };
}
