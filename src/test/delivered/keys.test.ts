import { APP_NAME, APP_PREFIX } from "../../config/definitions/app.js";
import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { staticConfigFiles } from "../../vite-plus/tasks/deploy/static-config.js";

const keys = JSON.parse(String(staticConfigFiles().get("keys.json"))) as Record<
  string,
  Record<string, string>
>;
const layoutKeys = keys[`layout:${APP_PREFIX}`];

test(`${APP_PREFIX} layout maps indexes the way ${APP_NAME} does`, () => {
  for (let i = 1; i <= 9; i++) {
    assert.equal(
      layoutKeys[`cmd-${i}`],
      `space.select:${i}`,
      `cmd-${i} must select workspace ${i}`,
    );
    assert.equal(layoutKeys[`ctrl-${i}`], `tab.select:${i}`, `ctrl-${i} must select tab ${i}`);
  }
});

test(`pane focus uses the ${APP_NAME} chords`, () => {
  assert.equal(layoutKeys["cmd-]"], "pane.go:right");
  assert.equal(layoutKeys["cmd-["], "pane.go:left");
});

test("right-sidebar view shortcuts reveal through the panel bridge", () => {
  assert.equal(layoutKeys["cmd-shift-e"], `${APP_PREFIX}-right-sidebar-header.files`);
  assert.equal(layoutKeys["cmd-shift-f"], `${APP_PREFIX}-right-sidebar-header.search`);
  assert.equal(layoutKeys["cmd-shift-g"], `${APP_PREFIX}-right-sidebar-header.changes`);
  assert.equal(layoutKeys["cmd-shift-i"], `${APP_PREFIX}-right-sidebar-header.ports`);
});

test("no chord is bound twice inside one scope", () => {
  for (const [scope, bindings] of Object.entries(keys)) {
    const seen = new Set<string>();
    for (const chord of Object.keys(bindings)) {
      assert.equal(seen.has(chord), false, `${scope}: ${chord} is bound twice`);
      seen.add(chord);
    }
  }
});

test("aligned chords do not take shell or text-editing keys", () => {
  for (const chord of [
    "ctrl-c",
    "ctrl-d",
    "ctrl-w",
    "ctrl-a",
    "ctrl-e",
    "ctrl-u",
    "ctrl-k",
    "ctrl-z",
  ]) {
    assert.equal(layoutKeys[chord], undefined, `${chord} must reach the program`);
  }
});

test("UI Picker is available only in the product layout", () => {
  assert.equal(layoutKeys["ctrl-f12"], `mod.open:${APP_PREFIX}-ui-picker`);
  assert.equal(keys.global["ctrl-f12"], undefined);
});
