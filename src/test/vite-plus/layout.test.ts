import { APP_PREFIX } from "@/settings/definitions/app";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { loadBuildEntries } from "@/vite-plus/tasks/deploy/build-manifests";
import { staticConfigFiles } from "@/vite-plus/tasks/deploy/static-config";
import { SIDEBAR__WIDTH_PX } from "@/settings/ui-settings/agent-settings/sidebar";

type LayoutNode = {
  id?: string;
  type?: string;
  titlebar?: string;
  traffic_lights?: unknown[];
  terminal_menu?: unknown;
  cloned_from?: { name?: string };
  min?: number;
  background?: string;
  children?: LayoutNode[];
  content?: { mod?: string; props?: Record<string, unknown> };
};

const read = (name: string): LayoutNode =>
  JSON.parse(String(staticConfigFiles().get(`layouts/${name}.json`))) as LayoutNode;
const productLayout = read(APP_PREFIX);
const delivered = new Set(loadBuildEntries().map((entry) => entry.output));

const walk = (node: LayoutNode | undefined, visit: (node: LayoutNode) => void): void => {
  if (!node) return;
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
};
const ids = (layout: LayoutNode): string[] => {
  const found: string[] = [];
  walk(layout, (node) => {
    if (node.id) found.push(node.id);
  });
  return found;
};

it("the layout has the column that carries the window chrome on the root", () => {
  for (const [name, layout] of Object.entries({ [APP_PREFIX]: productLayout })) {
    assert.equal(layout.id, "root", name);
    assert.equal(layout.type, "column", name);
    assert.equal(layout.titlebar, "none", name);
    assert.ok(Array.isArray(layout.traffic_lights) && layout.traffic_lights.length === 2, name);
    assert.ok(layout.terminal_menu, `${name}: terminal_menu belongs on the root too`);
  }
});

it("every mod the layout names exists in this repo", () => {
  const missing: string[] = [];
  for (const [name, layout] of Object.entries({ [APP_PREFIX]: productLayout })) {
    walk(layout, (node) => {
      if (!node.content?.mod) return;
      if (!delivered.has(`mods/${node.content.mod}/main.js`))
        missing.push(`${name}: ${node.content.mod}`);
    });
  }
  assert.deepEqual([...new Set(missing)], []);
});

it(`${APP_PREFIX} is the single unified-header layout`, () => {
  assert.equal(productLayout.cloned_from?.name, "main");
  const found = ids(productLayout);
  assert.ok(!found.includes("brand"), "no brand row");
  for (const wrapper of ["left-area", "under", "work-body"])
    assert.ok(!found.includes(wrapper), `no ${wrapper} wrapper`);
  const body = productLayout.children?.find((node) => node.id === "body");
  assert.deepEqual(
    body?.children?.map((node) => node.id),
    ["left-sidebar", "main-content", "right-sidebar"],
    "the sidebars and main content sit directly in body",
  );

  const sidebars: Array<{ id?: string; min?: number; background?: string }> = [];
  const tabs: Array<Record<string, unknown>> = [];
  walk(productLayout, (node) => {
    if (node.id === "left-sidebar" || node.id === "right-sidebar")
      sidebars.push({ id: node.id, min: node.min, background: node.background });
    if (node.content?.props?.role === `${APP_PREFIX}-header`) tabs.push(node.content.props ?? {});
  });
  assert.deepEqual(
    sidebars,
    [
      { id: "left-sidebar", min: SIDEBAR__WIDTH_PX, background: "surface" },
      { id: "right-sidebar", min: 0, background: "surface" },
    ],
    "sidebars keep their Orca width limits over surface",
  );
  assert.deepEqual(tabs, [
    { role: `${APP_PREFIX}-header`, motion: "native", pinSidebarTerminal: true },
  ]);
});

it("retired Skillshare panel is not mounted or packaged", () => {
  assert.ok(!ids(productLayout).includes("skillshare"));
  walk(productLayout, (node) => assert.notEqual(node.content?.mod, "skillshare"));
  assert.ok(!delivered.has("mods/skillshare/main.js"));
});
