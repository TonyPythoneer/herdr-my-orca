import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  auditConfig,
  findConfig,
  readConfigIndex,
} from "../../../src/vite-plus/tasks/discovery/config-index";

const root = fileURLToPath(new URL("../../..", import.meta.url));

it("finds the canonical sidebar setting and its source location", () => {
  const entries = readConfigIndex(root);
  const matches = findConfig(entries, "TOGGLE_SWITCH__WIDTH_PX", true);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].file, "src/config/ui-settings/primitives/toggle-switch-geometry.ts");
  assert.match(matches[0].declaration, /= 27;/);
  assert.ok(matches[0].line > 0);
  assert.ok(findConfig(entries, "agent-catalog").length > 0);
});

it("config where finds every declaration by exact name", () => {
  const entries = readConfigIndex(root);
  for (const entry of entries) {
    const exact = findConfig(entries, entry.name, true);
    assert.ok(
      exact.some((x) => x.file === entry.file && x.line === entry.line),
      `config where ${entry.name}: declaration not found at its source`,
    );
  }
});

it("audits settings without confusing registry definitions with UI units", () => {
  const entries = [
    {
      file: "src/config/ui-settings/a.ts",
      line: 1,
      category: "ui-settings",
      name: "WIDTH",
      declaration: "export const WIDTH = 24;",
    },
    {
      file: "src/config/ui-settings/a.ts",
      line: 2,
      category: "ui-settings",
      name: "BUTTON__WIDTH_PX",
      declaration: "export const BUTTON__WIDTH_PX = 24;",
    },
    {
      file: "src/config/definitions/a.ts",
      line: 1,
      category: "definitions",
      name: "AGENTS",
      declaration: "export const AGENTS = {};",
    },
  ];
  assert.equal(auditConfig(entries).length, 1);
  assert.match(auditConfig(entries)[0], /WIDTH must use/);
});
