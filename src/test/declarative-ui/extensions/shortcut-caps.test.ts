import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { formatShortcut, shortcutCaps } from "../../../declarative-ui/extensions/shortcut-caps.js";

test.for([
  ["ctrl-alt-a", true, "⌃⌥A", ["⌃", "⌥", "A"]],
  ["ctrl-alt-a", false, "Ctrl+Alt+A", ["Ctrl", "Alt", "A"]],
  ["secondary-t", true, "⌘T", ["⌘", "T"]],
  ["cmd-shift-tab", true, "⇧⌘Tab", ["⇧", "⌘", "T", "a", "b"]],
  ["ctrl--", false, "Ctrl+-", ["Ctrl", "-"]],
  ["  ", true, "", []],
] as const)("formats %s (mac=%s)", ([chord, mac, text, caps]) => {
  assert.equal(formatShortcut(chord, mac), text);
  assert.deepEqual(shortcutCaps(formatShortcut(chord, mac)), caps);
});
