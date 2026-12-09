import { MAIN_LAYOUT } from "@/app";
import type { LayoutConfigNode } from "@/config/layouts/layout-schema";
import type { AotTree } from "@/vite-plus/inject/devtools/aot-tree";

export function aotFixture(
  layout: LayoutConfigNode = MAIN_LAYOUT,
  callsites: Record<string, string> = {},
): AotTree {
  return { buildId: "test-build", layout, callsites };
}

export function preorderIds(layout: LayoutConfigNode): string[] {
  const id = layout.id ?? layout.type;
  return [id, ...[...(layout.children ?? []), ...(layout.floating ?? [])].flatMap(preorderIds)];
}
