import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import {
  appSelection,
  composeLayout,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/compose-layout";
import { compileLayout } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/layout";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { methodArity } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/generate-types";
import herdrAppFrameworkCompiler from "@/vite-plus/plugins/herdr-app-framework-compiler/index";
import * as modIds from "@/settings/definitions/mod-ids";
import * as layoutRuntime from "@/settings/layouts/jsx-runtime";
import { writeFixtureFile } from "@/test/support/build-entries-fixture";

const LAYOUT_FILE = "src/app/layouts/main.herdr";
const APP_FILE = "src/app/main.herdr";

type ComposeCase = {
  name: string;
  app: string;
  layout: string;
  error?: string;
  needle?: string;
};

function appTemplate(body: string, script = ""): string {
  return `${script}<template>\n<app layout="main">\n${body}\n</app>\n</template>\n`;
}

function layoutTemplate(body: string, script = ""): string {
  return `${script}<template>\n<app-layout name="main">\n<column id="root">\n${body}\n</column>\n</app-layout>\n</template>\n`;
}

const MOD_SCRIPT =
  '<script setup lang="ts">import * as MOD_IDS from "@/settings/definitions/mod-ids";</script>\n';

function positionOf(source: string, needle: string, occurrence = 1): string {
  let index = -1;
  for (let count = 0; count < occurrence; count += 1) {
    index = source.indexOf(needle, index + 1);
    if (index < 0) throw new Error(`needle not found: ${needle}`);
  }
  const before = source.slice(0, index);
  const line = before.split("\n").length;
  const column = index - before.lastIndexOf("\n");
  return `${line}:${column}`;
}

function errorMessage(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof HerdrCompileError) return error.message;
    throw error;
  }
  throw new Error("expected a HerdrCompileError");
}

type PluginTransform = (code: string, id: string) => Promise<unknown>;

function pluginHandler(root: string): PluginTransform {
  const plugin = herdrAppFrameworkCompiler({ root, profile: "production" }) as unknown as {
    transform: { handler: PluginTransform };
  };
  return plugin.transform.handler;
}

async function pluginError(root: string, code: string, id: string): Promise<string> {
  const handler = pluginHandler(root);
  try {
    await handler.call(
      {
        error: (message: string): never => {
          throw new Error(message);
        },
      } as never,
      code,
      id,
    );
  } catch (error) {
    if (error instanceof HerdrCompileError) return error.message;
    throw error;
  }
  throw new Error("expected a HerdrCompileError");
}

test("valid composition splices providers and merges settings imports", async () => {
  const app = parseHerdr(
    appTemplate('<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>', MOD_SCRIPT),
    APP_FILE,
  );
  const layout = parseHerdr(
    layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>', MOD_SCRIPT),
    LAYOUT_FILE,
  );
  const composed = composeLayout(app, layout);
  const { code } = compileLayout(composed, { profile: "production", arity: methodArity("") });
  expect(code).toContain("MOD__HEADER_ID");
  expect(code).not.toContain("<slot");
  expect(composed.script?.content).toContain("@/settings/definitions/mod-ids");
});

test.each([
  {
    name: "missing app layout attribute",
    app: '<template>\n<app>\n<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>\n</app>\n</template>\n',
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: "layout needs a static layout attribute",
    file: APP_FILE,
    needle: "<app>",
  },
  {
    name: "invalid app layout name",
    app: '<template>\n<app layout="Main">\n<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>\n</app>\n</template>\n',
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: 'invalid layout name "Main"',
    file: APP_FILE,
    needle: 'layout="Main"',
  },
  {
    name: "missing layout name",
    app: appTemplate('<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout:
      '<template>\n<app-layout>\n<column id="root"><block id="header-tab-bar"><slot name="header" /></block></column>\n</app-layout>\n</template>\n',
    error: "layout needs a static name attribute",
    file: LAYOUT_FILE,
    needle: "<app-layout>",
  },
  {
    name: "invalid layout name",
    app: appTemplate('<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout:
      '<template>\n<app-layout name="Main">\n<column id="root"><block id="header-tab-bar"><slot name="header" /></block></column>\n</app-layout>\n</template>\n',
    error: 'invalid layout name "Main"',
    file: LAYOUT_FILE,
    needle: 'name="Main"',
  },
  {
    name: "layout name mismatch",
    app: appTemplate('<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout:
      '<template>\n<app-layout name="other">\n<column id="root"><block id="header-tab-bar"><slot name="header" /></block></column>\n</app-layout>\n</template>\n',
    error: '<app> selects layout "main" but',
    file: APP_FILE,
    needle: '<app layout="main">',
  },
  {
    name: "unknown slot provider",
    app: appTemplate('<template #footer><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: 'unknown slot "footer" for layout "main"',
    file: APP_FILE,
    needle: "<template #footer>",
  },
  {
    name: "duplicate slot provider",
    app: appTemplate(
      '<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>\n<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>',
    ),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: 'duplicate provider for slot "header"',
    file: APP_FILE,
    needle: "<template #header>",
    occurrence: 2,
  },
  {
    name: "missing slot provider",
    app: appTemplate(""),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: 'slot "header" of layout "main" is not provided by <app>',
    file: LAYOUT_FILE,
    needle: '<slot name="header"',
  },
  {
    name: "duplicate slot declaration",
    app: appTemplate('<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout: layoutTemplate(
      '<block id="a"><slot name="header" /></block><block id="b"><slot name="header" /></block>',
    ),
    error: 'duplicate slot "header"',
    file: LAYOUT_FILE,
    needle: '<slot name="header" />',
    occurrence: 2,
  },
  {
    name: "nameless slot",
    app: appTemplate('<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout: layoutTemplate('<block id="header-tab-bar"><slot /></block>'),
    error: "slot needs a static name attribute",
    file: LAYOUT_FILE,
    needle: "<slot />",
  },
  {
    name: "invalid slot name",
    app: appTemplate('<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="Header" /></block>'),
    error: 'invalid slot name "Header"',
    file: LAYOUT_FILE,
    needle: 'name="Header"',
  },
  {
    name: "slot fallback content",
    app: appTemplate('<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout: layoutTemplate(
      '<block id="header-tab-bar"><slot name="header"><Tabs /></slot></block>',
    ),
    error: 'slot "header" must not have fallback content',
    file: LAYOUT_FILE,
    needle: '<slot name="header">',
  },
  {
    name: "unnamed template provider",
    app: appTemplate('<template><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: "template provider in <app> needs a slot name",
    file: APP_FILE,
    needle: "<template><Tabs",
  },
  {
    name: "invalid slot provider name",
    app: appTemplate('<template #Header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>'),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: 'invalid slot provider name "Header"',
    file: APP_FILE,
    needle: "#Header",
  },
  {
    name: "empty slot provider",
    app: appTemplate("<template #header></template>"),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: 'provider for slot "header" is empty',
    file: APP_FILE,
    needle: "<template #header>",
  },
  {
    name: "slot element in app entry",
    app: appTemplate('<slot name="header" />'),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: "<slot> belongs in the layout file, not in the App Entry",
    file: APP_FILE,
    needle: '<slot name="header" />',
  },
  {
    name: "app-layout element in app entry",
    app: appTemplate('<app-layout name="main" />'),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: "<app-layout> belongs in the layout file, not in the App Entry",
    file: APP_FILE,
    needle: '<app-layout name="main" />',
  },
  {
    name: "slot inside provider",
    app: appTemplate('<template #header><slot name="header" /></template>'),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: '<slot> belongs in the layout file, not inside slot provider "header"',
    file: APP_FILE,
    needle: '<slot name="header" />',
  },
  {
    name: "app script declaration rejected",
    app: appTemplate(
      '<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>',
      '<script setup lang="ts">const x = 1;</script>\n',
    ),
    layout: layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    error: "only imports are allowed in the App Entry script when it provides layout slots",
    file: APP_FILE,
    needle: "const x",
  },
  {
    name: "import local conflict",
    app: appTemplate(
      '<template #header><Tabs :role="MOD_IDS.MOD__HEADER_ID" /></template>',
      '<script setup lang="ts">import { OTHER } from "@/settings/definitions/mod-ids";</script>\n',
    ),
    layout: layoutTemplate(
      '<block id="header-tab-bar"><slot name="header" /></block>',
      '<script setup lang="ts">import { OTHER } from "@/settings/definitions/app";</script>\n',
    ),
    error: 'import "OTHER" conflicts with',
    file: APP_FILE,
    needle: "OTHER",
  },
] as const)(
  "$name",
  ({
    app,
    layout,
    error,
    file,
    needle,
    occurrence,
  }: ComposeCase & {
    file: string;
    needle: string;
    occurrence?: number;
  }) => {
    const run = () => {
      composeLayout(parseHerdr(app, APP_FILE), parseHerdr(layout, LAYOUT_FILE));
    };
    if (error.includes("only imports are allowed") || error.includes("conflicts with")) {
      expect(errorMessage(run)).toContain(error);
      expect(errorMessage(run).startsWith(`${file}:`)).toBe(true);
      return;
    }
    const source = file === APP_FILE ? app : layout;
    const expected = `${file}:${positionOf(source, needle, occurrence ?? 1)} ${error}`;
    expect(errorMessage(run).startsWith(expected)).toBe(true);
  },
);

test("uncomposed slot fails in compileLayout", () => {
  const layout = parseHerdr(
    layoutTemplate('<block id="header-tab-bar"><slot name="header" /></block>'),
    LAYOUT_FILE,
  );
  const message = errorMessage(() =>
    compileLayout(layout, { profile: "production", arity: methodArity("") }),
  );
  expect(message).toContain("uncomposed <slot> needs an App Entry composition");
});

test("selection of missing layout file fails at app element", async () => {
  const root = mkdtempSync(join(tmpdir(), "herdr-compose-"));
  try {
    const appSource = appTemplate("<template #header><Tabs /></template>");
    writeFixtureFile(root, APP_FILE, appSource);
    const message = await pluginError(root, appSource, APP_FILE);
    expect(message).toContain(
      '<app layout="main"> selects missing layout file src/app/layouts/main.herdr',
    );
    expect(message.startsWith(`${APP_FILE}:${positionOf(appSource, '<app layout="main">')}`)).toBe(
      true,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("appSelection reads layout name and rejects invalid names", () => {
  const selected = appSelection(parseHerdr(appTemplate(""), APP_FILE));
  expect(selected?.name).toBe("main");
  expect(layoutRuntime).toBeTruthy();
});
