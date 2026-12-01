import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { APP_DEFAULT } from "../../config/definitions/app.js";
import { ORCA_LAYOUT } from "../../config/layouts/orca.js";
import { THEMES } from "../../config/themes/index.js";
import {
  generateLayoutSvg,
  type LayoutNode,
  type LayoutTheme,
} from "../../vite-plus/tasks/deploy/layout-svg.js";

const theme = THEMES[`${APP_DEFAULT.app_prefix}-dark`];

test("layout SVG generation is deterministic, identity-aware and uses active stacks", () => {
  const layout = structuredClone(ORCA_LAYOUT) as LayoutNode;
  const initial = generateLayoutSvg(layout, theme, 'Brain "&" <App>');
  const next = generateLayoutSvg(layout, theme, 'Brain "&" <App>');
  const svg = initial.toString("utf8");

  assert.deepEqual(initial, next);
  assert.match(svg, /aria-label="Brain &quot;&amp;&quot; &lt;App&gt; layout preview"/);
  assert.match(svg, /terminal page/);
  assert.match(svg, /right sidebar explorer/);
  assert.match(svg, new RegExp(`fill="${theme.colors!.canvas}"`));

  const stack = layout.children?.[1].children?.[0].children?.[0].children?.[1].children?.[0];
  assert.ok(stack);
  stack.active = "tasks-page";
  assert.match(generateLayoutSvg(layout, theme, "Brain").toString(), /tasks page/);
});

test("layout SVG generation rejects invalid geometry, stack references and colors", () => {
  const invalidSize = structuredClone(ORCA_LAYOUT) as LayoutNode;
  const sidebar = invalidSize.children?.[1].children?.[0].children?.[0].children?.[0];
  assert.ok(sidebar);
  sidebar.size = { px: Number.NaN };
  assert.throws(() => generateLayoutSvg(invalidSize, theme, "Orca"), /size must be positive/);

  const invalidStack = structuredClone(ORCA_LAYOUT) as LayoutNode;
  const stack = invalidStack.children?.[1].children?.[0].children?.[0].children?.[1].children?.[0];
  assert.ok(stack);
  stack.active = "missing";
  assert.throws(
    () => generateLayoutSvg(invalidStack, theme, "Orca"),
    /active stack item is missing/,
  );

  assert.throws(
    () =>
      generateLayoutSvg(
        ORCA_LAYOUT,
        { ...theme, colors: { canvas: 'red"><script>' } } as LayoutTheme,
        "Orca",
      ),
    /invalid theme color/,
  );
  assert.throws(
    () =>
      generateLayoutSvg(
        ORCA_LAYOUT,
        { ...theme, colors: { canvas: "#12345" } } as LayoutTheme,
        "Orca",
      ),
    /invalid theme color/,
  );
});
