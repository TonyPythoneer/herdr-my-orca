import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { APP_NAME, APP_PREFIX } from "@/settings/definitions/app";
import { MAIN_LAYOUT } from "@/settings/layouts/main";
import { THEMES } from "@/settings/themes/index";
import {
  generateLayoutSvg,
  type LayoutNode,
  type LayoutTheme,
} from "@/vite-plus/tasks/deploy/layout-svg";

const theme = THEMES[`${APP_PREFIX}-dark`];

function nodeById(node: LayoutNode, id: string): LayoutNode | undefined {
  if (node.id === id) return node;
  for (const child of [...(node.children ?? []), ...(node.floating ?? [])]) {
    const found = nodeById(child, id);
    if (found) return found;
  }
  return undefined;
}

test("layout SVG generation is deterministic, identity-aware and uses active stacks", () => {
  const layout = structuredClone(MAIN_LAYOUT) as LayoutNode;
  const initial = generateLayoutSvg(layout, theme, 'Fixture "&" <App>');
  const next = generateLayoutSvg(layout, theme, 'Fixture "&" <App>');
  const svg = initial.toString("utf8");

  assert.deepEqual(initial, next);
  assert.match(svg, /aria-label="Fixture &quot;&amp;&quot; &lt;App&gt; layout preview"/);
  assert.match(svg, /terminal page/);
  assert.match(svg, /right sidebar explorer/);
  assert.match(svg, new RegExp(`fill="${theme.colors!.canvas}"`));

  const stack = nodeById(layout, "main-content");
  assert.ok(stack);
  stack.active = "tasks-page";
  assert.match(generateLayoutSvg(layout, theme, "Fixture").toString(), /tasks page/);
});

test("layout SVG generation rejects invalid geometry, stack references and colors", () => {
  const invalidSize = structuredClone(MAIN_LAYOUT) as LayoutNode;
  const sidebar = nodeById(invalidSize, "left-sidebar");
  assert.ok(sidebar);
  sidebar.size = { px: Number.NaN };
  assert.throws(() => generateLayoutSvg(invalidSize, theme, APP_NAME), /size must be positive/);

  const invalidStack = structuredClone(MAIN_LAYOUT) as LayoutNode;
  const stack = nodeById(invalidStack, "main-content");
  assert.ok(stack);
  stack.active = "missing";
  assert.throws(
    () => generateLayoutSvg(invalidStack, theme, APP_NAME),
    /active stack item is missing/,
  );

  assert.throws(
    () =>
      generateLayoutSvg(
        MAIN_LAYOUT,
        { ...theme, colors: { canvas: 'red"><script>' } } as LayoutTheme,
        APP_NAME,
      ),
    /invalid theme color/,
  );
  assert.throws(
    () =>
      generateLayoutSvg(
        MAIN_LAYOUT,
        { ...theme, colors: { canvas: "#12345" } } as LayoutTheme,
        APP_NAME,
      ),
    /invalid theme color/,
  );
});
