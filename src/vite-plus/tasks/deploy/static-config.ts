import assert from "node:assert/strict";
import { APP_NAME, APP_PREFIX, APP_RESERVED_PREFIXES } from "@/settings/definitions/app";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { PANE__COMMAND_ID } from "@/settings/definitions/pane-commands";
import * as layoutIds from "@/settings/definitions/layout-ids";
import * as modIds from "@/settings/definitions/mod-ids";
import { assertAgentLaunchSpecs } from "@/vite-plus/tasks/check/agent-launch-specs";
import { PROGRAMS } from "@/settings/programs";
import { SETTINGS } from "@/settings/settings";
import { MAIN_LAYOUT, MAIN_LAYOUT_FILE_NAME } from "@/vite-plus/config/main-layout";
import { KEYS } from "@/settings/keys";
import { THEMES } from "@/settings/themes/index";
import { generateLayoutSvg, type LayoutTheme } from "@/vite-plus/tasks/deploy/layout-svg";

export type LayoutNode = {
  id?: string;
  children?: readonly LayoutNode[];
  floating?: readonly LayoutNode[];
  content?: { mod?: string; [key: string]: unknown };
  [key: string]: unknown;
};

import { isCoreCommand } from "@/settings/definitions/core-mod-command";
import { isCoreRole, readCoreRole } from "@/settings/definitions/core-mod-roles";

const structuralLayoutIds = new Set([
  "root",
  "body",
  "left-sidebar",
  "nav",
  "footer",
  "left-region",
  "right-region",
]);

function collectLayoutMods(value: unknown, mods: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((item) => collectLayoutMods(item, mods));
  else if (value && typeof value === "object")
    for (const [key, item] of Object.entries(value)) {
      if (key === "mod" && typeof item === "string") {
        assert.ok(!isCoreRole(item), `undelivered layout mod: ${item}`);
        if (item === modIds.MOD__CORE_ID)
          assert.ok("props" in value && readCoreRole(value.props), "unknown core layout role");
        mods.push(item);
      } else collectLayoutMods(item, mods);
    }
  return mods;
}

export function assertLayoutReferences(layout: LayoutNode, themes: Set<string>): void {
  const ids = new Set<string>(Object.values(layoutIds));
  const mods = new Set<string>(Object.values(modIds));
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
    for (const child of [...(node.children ?? []), ...(node.floating ?? [])]) visit(child);
  };
  visit(layout);
  for (const mod of collectLayoutMods(layout))
    assert.ok(mods.has(mod), `unknown layout mod: ${mod}`);
  for (const id of ids) assert.ok(seenIds.has(id), `missing static layout id: ${id}`);
  assert.ok(themes.has(String(layout.theme)), `unknown layout theme: ${String(layout.theme)}`);
  assert.equal(layout.preview, `layouts/${MAIN_LAYOUT_FILE_NAME}.svg`);
  assert.ok(
    mods.has(String(layout.terminal_menu)) && !isCoreRole(layout.terminal_menu),
    `unknown terminal menu mod: ${String(layout.terminal_menu)}`,
  );
}

export function assertKeyReferences(keys: Record<string, Record<string, string>>): void {
  const mods = new Set<string>(Object.values(modIds));
  for (const [section, shortcuts] of Object.entries(keys)) {
    assert.ok(section.length, "shortcut section must not be empty");
    for (const [shortcut, command] of Object.entries(shortcuts)) {
      assert.ok(shortcut.length, `empty shortcut in ${section}`);
      const moduleCommand = command.startsWith("mod.open:")
        ? command.slice("mod.open:".length)
        : /^([a-z][a-z0-9-]*)\./.exec(command)?.[1];
      assert.ok(!isCoreRole(moduleCommand), `undelivered shortcut mod command: ${command}`);
      if (moduleCommand === modIds.MOD__CORE_ID)
        assert.ok(isCoreCommand(command), `unknown core shortcut command: ${command}`);
      if (moduleCommand?.startsWith(`${APP_PREFIX}-`))
        assert.ok(mods.has(moduleCommand), `unknown shortcut mod command: ${command}`);
    }
  }
}

function serialize(value: unknown): Buffer {
  return Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
}

function themeForLayout(name: string): LayoutTheme {
  const theme = (THEMES as Record<string, LayoutTheme | undefined>)[name];
  assert.ok(theme, `unknown layout theme: ${name}`);
  return {
    background: theme.background,
    foreground: theme.foreground,
    ...(theme.colors
      ? { colors: Object.fromEntries(Object.entries(theme.colors).filter((entry) => entry[1])) }
      : {}),
  };
}

const reservedPrefixes = new Set([
  ...APP_RESERVED_PREFIXES,
  ...[...Object.values(HERDR__COMMAND_ID), ...Object.values(PANE__COMMAND_ID)].map(
    (id) => id.split(".")[0],
  ),
]);

export function assertAppNaming(): void {
  assert.ok(APP_NAME.trim(), "app_name must be a non-empty string");
  assert.match(
    APP_PREFIX,
    /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
    "app_prefix must be lower-case ASCII words separated by single hyphens",
  );
  assert.ok(!reservedPrefixes.has(APP_PREFIX), `app_prefix is reserved: ${APP_PREFIX}`);
}

export function staticConfigFiles(): Map<string, Buffer> {
  assertAppNaming();
  assertAgentLaunchSpecs();
  const layout = MAIN_LAYOUT as LayoutNode;
  const previewPath = `layouts/${MAIN_LAYOUT_FILE_NAME}.svg`;
  const themes = new Map(Object.entries(THEMES));
  assertLayoutReferences(layout, new Set(themes.keys()));
  assertKeyReferences(KEYS);

  const files = new Map<string, Buffer>([
    [`layouts/${MAIN_LAYOUT_FILE_NAME}.json`, serialize(layout)],
    [previewPath, generateLayoutSvg(layout, themeForLayout(String(layout.theme)), APP_NAME)],
    ["keys.json", serialize(KEYS)],
    ["programs.json", serialize(PROGRAMS)],
    ["settings.json", serialize(SETTINGS)],
    ...[...themes].map(([name, theme]) => [`themes/${name}.json`, serialize(theme)] as const),
  ]);
  return files;
}
