import assert from "node:assert/strict";
import {
  APP_DEFAULT,
  appModIds,
  assertUniqueAppOutputs,
  deriveAppModuleName,
  type AppConfig,
} from "../../../config/definitions/app.js";
import * as layoutIds from "../../../config/definitions/layout-ids.js";
import * as modIds from "../../../config/definitions/mod-ids.js";
import { assertAgentLaunchSpecs } from "../../../config/definitions/agent-launch-specs.js";
import { PROGRAMS } from "../../../config/programs.js";
import { SETTINGS } from "../../../config/settings.js";
import { ORCA_LAYOUT } from "../../../config/layouts/orca.js";
import { KEYS } from "../../../config/keys.js";
import { THEMES } from "../../../config/themes/index.js";
import { generateLayoutSvg, type LayoutTheme } from "./layout-svg.js";

export type LayoutNode = {
  id?: string;
  children?: readonly LayoutNode[];
  floating?: readonly LayoutNode[];
  content?: { mod?: string; [key: string]: unknown };
  [key: string]: unknown;
};

type ConfigFiles = {
  files: Map<string, Buffer>;
  inputs: Set<string>;
};

const structuralLayoutIds = new Set([
  "root",
  "body",
  "left-area",
  "under",
  "left-sidebar",
  "nav",
  "work-body",
  "bottom-bar",
]);

function appProductName(app: AppConfig, name: string): string {
  return name === APP_DEFAULT.app_prefix || name.startsWith(`${APP_DEFAULT.app_prefix}-`)
    ? `${app.app_prefix}${name.slice(APP_DEFAULT.app_prefix.length)}`
    : name;
}

function remapLayoutNode(node: LayoutNode, app: AppConfig): LayoutNode {
  return {
    ...node,
    ...(node.content?.mod
      ? {
          content: {
            ...node.content,
            mod: deriveAppModuleName(app, node.content.mod),
          },
        }
      : {}),
    ...(node.children
      ? { children: node.children.map((child) => remapLayoutNode(child, app)) }
      : {}),
    ...(node.floating
      ? { floating: node.floating.map((child) => remapLayoutNode(child, app)) }
      : {}),
  };
}

function layoutFor(app: AppConfig): LayoutNode {
  return {
    ...ORCA_LAYOUT,
    preview: `layouts/${app.app_prefix}.svg`,
    theme: appProductName(app, ORCA_LAYOUT.theme),
    terminal_menu: deriveAppModuleName(app, ORCA_LAYOUT.terminal_menu),
    children: ORCA_LAYOUT.children.map((child) => remapLayoutNode(child, app)),
  };
}

function keySectionName(section: string, app: AppConfig): string {
  return section === `layout:${APP_DEFAULT.app_prefix}` ? `layout:${app.app_prefix}` : section;
}

function keyCommandName(command: string, app: AppConfig): string {
  if (command.startsWith("mod.open:"))
    return `mod.open:${deriveAppModuleName(app, command.slice("mod.open:".length))}`;
  return deriveAppModuleName(app, command);
}

function serialize(value: unknown): Buffer {
  return Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
}

export function assertLayoutReferences(
  layout: LayoutNode,
  app: AppConfig,
  themes: Set<string>,
): void {
  const ids = new Set<string>(Object.values(layoutIds));
  const mods = new Set(Object.values(appModIds(app, modIds)));
  const seenIds = new Set<string>();
  const visit = (node: LayoutNode): void => {
    if (node.id) {
      assert.ok(!seenIds.has(node.id), `duplicate layout id: ${node.id}`);
      seenIds.add(node.id);
      assert.ok(
        ids.has(node.id) || structuralLayoutIds.has(node.id),
        `unknown static layout id: ${node.id}`,
      );
    }
    if (node.content?.mod)
      assert.ok(mods.has(node.content.mod), `unknown layout mod: ${node.content.mod}`);
    for (const child of [...(node.children ?? []), ...(node.floating ?? [])]) visit(child);
  };
  visit(layout);
  for (const id of ids) assert.ok(seenIds.has(id), `missing static layout id: ${id}`);
  assert.ok(themes.has(String(layout.theme)), `unknown layout theme: ${String(layout.theme)}`);
  assert.equal(layout.preview, `layouts/${app.app_prefix}.svg`);
  assert.ok(
    mods.has(String(layout.terminal_menu)),
    `unknown terminal menu mod: ${String(layout.terminal_menu)}`,
  );
}

export function assertKeyReferences(
  keys: Record<string, Record<string, string>>,
  app: AppConfig,
): void {
  const mods = new Set(Object.values(appModIds(app, modIds)));
  for (const [section, shortcuts] of Object.entries(keys)) {
    assert.ok(section.length, "shortcut section must not be empty");
    for (const [shortcut, command] of Object.entries(shortcuts)) {
      assert.ok(shortcut.length, `empty shortcut in ${section}`);
      const moduleCommand = command.startsWith("mod.open:")
        ? command.slice("mod.open:".length)
        : /^([a-z][a-z0-9-]*)\./.exec(command)?.[1];
      if (moduleCommand?.startsWith(`${app.app_prefix}-`))
        assert.ok(mods.has(moduleCommand), `unknown shortcut mod command: ${command}`);
    }
  }
}

export function staticConfigFiles(
  app: AppConfig = APP_DEFAULT,
  occupiedOutputs: Iterable<string> = [],
): ConfigFiles {
  assertAgentLaunchSpecs();
  const layout = layoutFor(app);
  const themeEntries = Object.entries(THEMES).map(
    ([name, value]) => [appProductName(app, name), value] as const,
  );
  const previewPath = `layouts/${app.app_prefix}.svg`;
  assertUniqueAppOutputs([
    ...occupiedOutputs,
    `layouts/${app.app_prefix}.json`,
    "keys.json",
    "programs.json",
    "settings.json",
    ...themeEntries.map(([name]) => `themes/${name}.json`),
    previewPath,
  ]);
  const themes = new Map(themeEntries);
  const keys = Object.fromEntries(
    Object.entries(KEYS).map(([section, shortcuts]) => [
      keySectionName(section, app),
      Object.fromEntries(
        Object.entries(shortcuts).map(([shortcut, command]) => [
          shortcut,
          keyCommandName(command, app),
        ]),
      ),
    ]),
  );
  assertLayoutReferences(layout, app, new Set(themes.keys()));
  assertKeyReferences(keys, app);

  const files = new Map<string, Buffer>([
    [`layouts/${app.app_prefix}.json`, serialize(layout)],
    [
      previewPath,
      generateLayoutSvg(layout, themeForLayout(String(layout.theme), app), app.app_name),
    ],
    ["keys.json", serialize(keys)],
    ["programs.json", serialize(PROGRAMS)],
    ["settings.json", serialize(SETTINGS)],
    ...[...themes].map(([name, theme]) => [`themes/${name}.json`, serialize(theme)] as const),
  ]);
  assert.equal(layout.preview, previewPath);
  return {
    files,
    inputs: new Set([
      `layouts/${APP_DEFAULT.app_prefix}.json`,
      "keys.json",
      "programs.json",
      "settings.json",
      ...Object.keys(THEMES).map((name) => `themes/${name}.json`),
    ]),
  };
}

function themeForLayout(name: string, app: AppConfig): LayoutTheme {
  const sourceName =
    name === app.app_prefix || name.startsWith(`${app.app_prefix}-`)
      ? `${APP_DEFAULT.app_prefix}${name.slice(app.app_prefix.length)}`
      : name;
  const theme = THEMES[sourceName as keyof typeof THEMES];
  assert.ok(theme, `unknown layout theme: ${name}`);
  return {
    background: theme.background,
    foreground: theme.foreground,
    ...(theme.colors
      ? { colors: Object.fromEntries(Object.entries(theme.colors).filter((entry) => entry[1])) }
      : {}),
  };
}
