import { NodeTypes, type RootNode, type TransformContext } from "@vue/compiler-core";
import {
  INSPECTION_LIMITS,
  type AstNodeView,
  type InspectionLimits,
  type TransformRecord,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";

export interface TransformRecorder {
  readonly enabled: boolean;
  assignIds(root: RootNode): AstNodeView;
  idOf(node: object): number | undefined;
  track(context: TransformContext): void;
  record(entry: Omit<TransformRecord, "order">): void;
  finish(): { transforms: TransformRecord[]; truncated: boolean };
}

type VueNode = {
  type: number;
  tag?: string;
  loc?: { start: { offset: number }; end: { offset: number } };
  props?: unknown;
  value?: unknown;
  arg?: unknown;
  exp?: unknown;
  children?: unknown;
  content?: unknown;
  codegenNode?: unknown;
};

function spanOf(node: VueNode): { start: number; end: number } {
  return {
    start: node.loc?.start.offset ?? 0,
    end: node.loc?.end.offset ?? 0,
  };
}

function kindOf(node: VueNode): string {
  const name = (NodeTypes as unknown as Record<number, string>)[node.type];
  return typeof name === "string" ? name : String(node.type);
}

function isNode(value: unknown): value is VueNode {
  return !!value && typeof value === "object" && "type" in value;
}

function childNodesOf(node: VueNode): VueNode[] {
  const found: VueNode[] = [];
  for (const key of ["props", "value", "arg", "exp", "content", "children"] as const) {
    const field: unknown = node[key];
    if (Array.isArray(field)) {
      for (const child of field) {
        if (isNode(child)) found.push(child);
      }
    } else if (isNode(field)) {
      found.push(field);
    }
  }
  return found;
}

function clipText(text: string, limits: InspectionLimits): string {
  return text.length > limits.textChars ? text.slice(0, limits.textChars) : text;
}

function viewOfNode(node: VueNode, ids: WeakMap<object, number>): AstNodeView {
  const id = ids.get(node);
  if (id === undefined) throw new Error("node has no inspection id");
  const view: AstNodeView = {
    id,
    kind: kindOf(node),
    span: spanOf(node),
    children: childNodesOf(node).map((child) => viewOfNode(child, ids)),
  };
  if (typeof node.tag === "string") view.tag = node.tag;
  return view;
}

export function trackNode(context: TransformContext, ids: WeakMap<object, number>): void {
  const original = context.replaceNode.bind(context);
  context.replaceNode = (node) => {
    const previous = context.currentNode;
    const id = previous ? ids.get(previous as object) : undefined;
    original(node);
    if (id !== undefined) ids.set(node as object, id);
  };
  context.onNodeRemoved = () => undefined;
}

export function createRecorder(limits: InspectionLimits = INSPECTION_LIMITS): TransformRecorder {
  const ids = new WeakMap<object, number>();
  const records: TransformRecord[] = [];
  let nextId = 0;
  let order = 0;
  let truncated = false;

  return {
    enabled: true,
    assignIds(root: RootNode): AstNodeView {
      const seen = new Set<object>();
      const assign = (node: VueNode): void => {
        if (seen.has(node)) return;
        seen.add(node);
        if (!ids.has(node)) ids.set(node, nextId++);
        for (const child of childNodesOf(node)) assign(child);
      };
      assign(root as unknown as VueNode);
      return viewOfNode(root as unknown as VueNode, ids);
    },
    idOf(node: object): number | undefined {
      return ids.get(node);
    },
    track(context: TransformContext): void {
      trackNode(context, ids);
    },
    record(entry: Omit<TransformRecord, "order">): void {
      if (records.length >= limits.recordsPerModule) {
        truncated = true;
        return;
      }
      records.push({
        ...entry,
        order: order++,
        before: clipText(entry.before, limits),
        after: clipText(entry.after, limits),
      });
    },
    finish(): { transforms: TransformRecord[]; truncated: boolean } {
      return { transforms: [...records], truncated };
    },
  };
}

export const NOOP_RECORDER: TransformRecorder = {
  enabled: false,
  assignIds(root: RootNode): AstNodeView {
    return { id: -1, kind: "ROOT", span: { start: 0, end: 0 }, children: [] };
  },
  idOf(): number | undefined {
    return undefined;
  },
  track(): void {},
  record(): void {},
  finish(): { transforms: TransformRecord[]; truncated: boolean } {
    return { transforms: [], truncated: false };
  },
};
