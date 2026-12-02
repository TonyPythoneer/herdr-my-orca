import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { APP_NAME, APP_PREFIX } from "../../config/definitions/app.js";
import { MAIN_LAYOUT } from "../../config/layouts/main.js";
import { THEMES } from "../../config/themes/index.js";
import {
  generateLayoutSvg,
  type LayoutNode,
  type LayoutTheme,
} from "../../vite-plus/tasks/deploy/layout-svg.js";

const theme = THEMES[`${APP_PREFIX}-dark`];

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

  const stack = layout.children?.[1].children?.[0].children?.[0].children?.[1].children?.[0];
  assert.ok(stack);
  stack.active = "tasks-page";
  assert.match(generateLayoutSvg(layout, theme, "Fixture").toString(), /tasks page/);
});

test("layout SVG generation rejects invalid geometry, stack references and colors", () => {
  const invalidSize = structuredClone(MAIN_LAYOUT) as LayoutNode;
  const sidebar = invalidSize.children?.[1].children?.[0].children?.[0].children?.[0];
  assert.ok(sidebar);
  sidebar.size = { px: Number.NaN };
  assert.throws(() => generateLayoutSvg(invalidSize, theme, APP_NAME), /size must be positive/);

  const invalidStack = structuredClone(MAIN_LAYOUT) as LayoutNode;
  const stack = invalidStack.children?.[1].children?.[0].children?.[0].children?.[1].children?.[0];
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
