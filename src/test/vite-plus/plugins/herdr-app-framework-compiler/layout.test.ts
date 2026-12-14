import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import { parseOxc, type OxcNode } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import * as appDef from "@/settings/definitions/app";
import * as layoutIds from "@/settings/definitions/layout-ids";
import * as modIds from "@/settings/definitions/mod-ids";
import { MAIN_LAYOUT } from "@/settings/layouts/main";
import * as bottomBarRegions from "@/settings/layouts/bottom-bar-regions";
import * as layoutRuntime from "@/settings/layouts/jsx-runtime";
import * as coreModRoles from "@/settings/definitions/core-mod-roles";
import * as bottomStatusBarLayout from "@/settings/ui-settings/bottom-status-bar-layout";
import * as sidebarProjectsLayout from "@/settings/ui-settings/sidebar-projects-layout";
import * as agentSidebar from "@/settings/ui-settings/agent-settings/sidebar";
import { methodArity } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/generate-types";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { compileLayout } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/layout";
import { composeLayout } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/compose-layout";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";

const MODULES: Record<string, Record<string, unknown>> = {
  "@/settings/layouts/jsx-runtime": layoutRuntime as unknown as Record<string, unknown>,
  "@/settings/layouts/jsx-runtime": layoutRuntime as unknown as Record<string, unknown>,
  "@/settings/definitions/core-mod-roles": coreModRoles as unknown as Record<string, unknown>,
  "@/settings/definitions/core-mod-roles": coreModRoles as unknown as Record<string, unknown>,
  "@/settings/definitions/mod-ids": modIds as unknown as Record<string, unknown>,
  "@/settings/definitions/mod-ids": modIds as unknown as Record<string, unknown>,
  "@/settings/layouts/bottom-bar-regions": bottomBarRegions as unknown as Record<string, unknown>,
  "@/settings/layouts/bottom-bar-regions": bottomBarRegions as unknown as Record<string, unknown>,
  "@/settings/ui-settings/bottom-status-bar-layout": bottomStatusBarLayout as unknown as Record<
    string,
    unknown
  >,
  "@/settings/ui-settings/bottom-status-bar-layout": bottomStatusBarLayout as unknown as Record<
    string,
    unknown
  >,
  "@/settings/ui-settings/sidebar-projects-layout": sidebarProjectsLayout as unknown as Record<
    string,
    unknown
  >,
  "@/settings/ui-settings/sidebar-projects-layout": sidebarProjectsLayout as unknown as Record<
    string,
    unknown
  >,
  "@/settings/ui-settings/agent-settings/sidebar": agentSidebar as unknown as Record<
    string,
    unknown
  >,
  "@/settings/ui-settings/agent-settings/sidebar": agentSidebar as unknown as Record<
    string,
    unknown
  >,
  "@/settings/definitions/app": appDef as unknown as Record<string, unknown>,
  "@/settings/definitions/app": appDef as unknown as Record<string, unknown>,
};

function compileOnly(source: string, file: string): string {
  const sfc = parseHerdr(source, file);
  return compileLayout(sfc, { profile: "production", arity: methodArity("") }).code;
}

async function evaluate(code: string): Promise<unknown> {
  const parsed = parseOxc(code, "ts");
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const ast = parsed.program as unknown as { body: OxcNode[] };
  const locals: string[] = [];
  const values: unknown[] = [];
  const ranges: Array<{ start: number; end: number }> = [];
  for (const statement of ast.body) {
    if (statement.type !== "ImportDeclaration") continue;
    ranges.push({ start: statement.start, end: statement.end });
    const specifier = statement.source as { value: string };
    const namespace = MODULES[specifier.value];
    if (!namespace) throw new Error(`unregistered module ${specifier.value}`);
    for (const item of (statement.specifiers as OxcNode[] | undefined) ?? []) {
      const local = item.local as { name: string };
      locals.push(local.name);
      if (item.type === "ImportNamespaceSpecifier") {
        values.push(namespace);
      } else if (item.type === "ImportDefaultSpecifier") {
        values.push(namespace.default);
      } else {
        const imported = item.imported as { name: string };
        values.push(namespace[imported.name]);
      }
    }
  }
  let stripped = code;
  for (const range of [...ranges].sort((a, b) => b.start - a.start)) {
    stripped = stripped.slice(0, range.start) + stripped.slice(range.end);
  }
  const body = stripped.replace(/\bexport\s+default\s+/, "return ");
  const run = new Function(...locals, body) as (...args: unknown[]) => unknown;
  return run(...values);
}

async function load(source: string, file = "main.herdr"): Promise<unknown> {
  return evaluate(compileOnly(source, file));
}

function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof HerdrCompileError) {
      return error.message;
    }
    throw error;
  }
  throw new Error("expected a HerdrCompileError");
}

const MOD_SCRIPT =
  '<script setup lang="ts">import * as MOD_IDS from "@/settings/definitions/mod-ids";</script>\n';

function coreRef(role: string, props?: Record<string, unknown>): Record<string, unknown> {
  return { mod: modIds.MOD__CORE_ID, props: { ...props, role } };
}

test.each([
  {
    name: "HerdrPage becomes stack",
    source:
      MOD_SCRIPT +
      '<template><HerdrPage id="main-content" active="terminal-page">' +
      '<block id="terminal-page" :role="MOD_IDS.MOD__TASKS_ID" /></HerdrPage></template>',
    expected: {
      type: "stack",
      id: "main-content",
      active: "terminal-page",
      children: [
        {
          type: "block",
          id: "terminal-page",
          content: coreRef(modIds.MOD__TASKS_ID),
        },
      ],
    },
  },
  {
    name: "lazy attribute is not a component prop",
    source:
      MOD_SCRIPT +
      '<template><HerdrPage id="main-content" active="tasks-page"><block id="tasks-page"><Tasks :role="MOD_IDS.MOD__TASKS_ID" lazy /></block></HerdrPage></template>',
    expected: {
      type: "stack",
      id: "main-content",
      active: "tasks-page",
      children: [
        {
          type: "block",
          id: "tasks-page",
          content: coreRef(modIds.MOD__TASKS_ID),
        },
      ],
    },
  },
  {
    name: "TerminalPanel becomes terminal block",
    source:
      MOD_SCRIPT +
      '<template><TerminalPanel id="terminal-page" ' +
      ":pane=\"{ gap: 0, radius: 0, background: 'background', lone: false }\" " +
      ":header=\"{ height: 32, position: 'top' }\">" +
      '<template #pane-header><PaneHeader :role="MOD_IDS.MOD__PANE_HEADER_ID" /></template>' +
      "</TerminalPanel></template>",
    expected: {
      type: "block",
      id: "terminal-page",
      content: {
        tab: "active",
        pane: {
          gap: 0,
          radius: 0,
          background: "background",
          lone: false,
          header: {
            content: coreRef(modIds.MOD__PANE_HEADER_ID),
            height: 32,
            position: "top",
          },
        },
      },
    },
  },
  {
    name: "floating block goes to parent floating list",
    source:
      MOD_SCRIPT +
      '<template><row id="body">' +
      '<block id="floating-workspace" floating edge="bottom" align="end" :role="MOD_IDS.MOD__FLOATING_WORKSPACE_ID" />' +
      '<column id="left-sidebar" /></row></template>',
    expected: {
      type: "row",
      id: "body",
      floating: [
        {
          type: "block",
          id: "floating-workspace",
          edge: "bottom",
          align: "end",
          content: coreRef(modIds.MOD__FLOATING_WORKSPACE_ID),
        },
      ],
      children: [{ type: "column", id: "left-sidebar" }],
    },
  },
  {
    name: "h-for over BOTTOM_BAR__LEFT_REGION",
    source:
      '<script setup lang="ts">import { BOTTOM_BAR__LEFT_REGION } from "@/settings/layouts/bottom-bar-regions";</script>\n' +
      '<template><row id="left-region">' +
      '<block h-for="slot in BOTTOM_BAR__LEFT_REGION" :id="slot.id" :role="slot.mod" :size="{ px: slot.px }" />' +
      "</row></template>",
    expected: {
      type: "row",
      id: "left-region",
      children: [
        {
          type: "block",
          id: layoutIds.LAYOUT__BOTTOM_NAVIGATION_ID,
          size: { px: 163 },
          content: coreRef(modIds.MOD__BOTTOM_NAVIGATION_ID),
        },
      ],
    },
  },
  {
    name: "non-core role becomes mod ref",
    source:
      MOD_SCRIPT + '<template><block id="welcome-page" :role="\'custom-welcome\'" /></template>',
    expected: {
      type: "block",
      id: "welcome-page",
      content: { mod: "custom-welcome" },
    },
  },
  {
    name: "component inside block becomes coreModRef content",
    source:
      MOD_SCRIPT +
      '<template><block id="header-tab-bar" :size="{ px: 32 }" window_drag>' +
      '<Tabs :role="MOD_IDS.MOD__HEADER_ID" motion="native" :pinSidebarTerminal="true" />' +
      "</block></template>",
    expected: {
      type: "block",
      id: "header-tab-bar",
      size: { px: 32 },
      window_drag: true,
      content: coreRef(modIds.MOD__HEADER_ID, { motion: "native", pinSidebarTerminal: true }),
    },
  },
])("$name", async ({ source, expected }) => {
  expect(await load(source)).toEqual(expected);
});

test.each([
  {
    name: "block with two Components",
    source:
      MOD_SCRIPT +
      '<template><block id="x"><A :role="MOD_IDS.MOD__TASKS_ID" /><B :role="MOD_IDS.MOD__FILES_ID" /></block></template>',
    text: "a block holds exactly one Component",
  },
  {
    name: "layout Component without role",
    source: MOD_SCRIPT + '<template><block id="x"><Foo /></block></template>',
    text: ":role is required for Components in the layout",
  },
  {
    name: "script imports outside settings and config",
    source:
      '<script setup lang="ts">import { s } from "@/app/stores/s";</script>\n<template><column id="x" /></template>',
    text: "layout expressions may only use constants from src/settings or src/config",
  },
])("$name", ({ source, text }) => {
  const message = messageOf(() => compileOnly(source, "main.herdr"));
  expect(message.startsWith("main.herdr:")).toBe(true);
  expect(message.endsWith(text)).toBe(true);
});

test("main layout equals MAIN_LAYOUT", async () => {
  const layoutSource = readFileSync(
    fileURLToPath(new URL("../../../../app/layouts/main.herdr", import.meta.url)),
    "utf8",
  );
  const appSource = readFileSync(
    fileURLToPath(new URL("../../../../app/main.herdr", import.meta.url)),
    "utf8",
  );
  const composed = composeLayout(
    parseHerdr(appSource, "src/app/main.herdr"),
    parseHerdr(layoutSource, "src/app/layouts/main.herdr"),
  );
  const { code } = compileLayout(composed, { profile: "production", arity: methodArity("") });
  expect(await evaluate(code)).toEqual(MAIN_LAYOUT);
});
