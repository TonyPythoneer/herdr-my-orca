import {
  NodeTypes,
  baseParse,
  transform,
  type ElementNode,
  type NodeTransform,
  type RootNode,
} from "@vue/compiler-core";
import MagicString from "magic-string";
import type {
  AstNodeView,
  EncodedMap,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import type { TransformRecorder } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/recorder";

export const FIXTURE_SOURCE =
  '<v_flex :gap="8" px="2"><text>{{ label }}</text><button_el v-if="enabled" @click="count++">Add</button_el></v_flex>';

function lowerTags(recorder: TransformRecorder, source: string): NodeTransform {
  let tracked = false;
  return (node, context) => {
    if (!tracked) {
      tracked = true;
      recorder.track(context);
    }
    if (node.type !== NodeTypes.ELEMENT) return;
    const element = node as ElementNode;
    const span = { start: element.loc.start.offset, end: element.loc.end.offset };
    const replacement: ElementNode = {
      ...element,
      tag: element.tag.toLowerCase(),
      children: element.children,
      props: element.props,
      loc: element.loc,
      codegenNode: undefined,
    };
    recorder.record({
      pass: "lower-tags",
      op: "replace",
      nodeId: recorder.idOf(element),
      span,
      before: source.slice(span.start, span.end),
      after: `<${replacement.tag}>`,
    });
    context.replaceNode(replacement);
  };
}

function markEvents(recorder: TransformRecorder, source: string): NodeTransform {
  return (node) => {
    if (node.type !== NodeTypes.ELEMENT) return;
    const element = node as ElementNode;
    for (const prop of element.props) {
      if (prop.type === NodeTypes.DIRECTIVE && prop.name === "on") {
        const span = { start: prop.loc.start.offset, end: prop.loc.end.offset };
        recorder.record({
          pass: "mark-events",
          op: "update",
          nodeId: recorder.idOf(element),
          span,
          before: source.slice(span.start, span.end),
          after: "event-handler",
        });
      }
    }
  };
}

function collectElements(node: unknown, found: ElementNode[]): void {
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, found);
    return;
  }
  if (!node || typeof node !== "object") return;
  const record = node as Record<string, unknown>;
  if (record.type === NodeTypes.ELEMENT) found.push(node as ElementNode);
  for (const child of Object.values(record)) collectElements(child, found);
}

export function compileFixture(
  source: string,
  recorder: TransformRecorder,
): { ast: AstNodeView; code: string; map: EncodedMap } {
  const root: RootNode = baseParse(source);
  const ast = recorder.assignIds(root);
  transform(root, { ssr: true, nodeTransforms: [lowerTags(recorder, source)] });
  transform(root, { ssr: true, nodeTransforms: [markEvents(recorder, source)] });
  const elements: ElementNode[] = [];
  collectElements(baseParse(source).children, elements);
  const magic = new MagicString(source);
  for (const element of elements) {
    const start = element.loc.start.offset;
    const tagEnd = start + 1 + element.tag.length;
    magic.overwrite(start, tagEnd, `${element.tag}().children(`);
  }
  const map = magic.generateMap({
    source: "fixture.herdr",
    hires: true,
    includeContent: true,
  }) as unknown as EncodedMap;
  return { ast, code: magic.toString(), map };
}

export function prePassTheme(source: string): { code: string; map: EncodedMap } {
  const magic = new MagicString(source);
  let index = source.indexOf("$theme");
  while (index >= 0) {
    magic.overwrite(index, index + "$theme".length, "__theme");
    index = source.indexOf("$theme", index + 1);
  }
  return {
    code: magic.toString(),
    map: magic.generateMap({
      source: "fixture.herdr",
      hires: true,
      includeContent: true,
    }) as unknown as EncodedMap,
  };
}
