import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { fileIcon } from "../../../../../ui/regions/right-sidebar/file-explorer/file-icons.js";

test.each([
  ["App.TS", "file-code"],
  ["README.md", "file-text"],
  ["package.json", "file-box"],
  [".env.local", "file-lock"],
  ["Dockerfile.dev", "file-cog"],
  ["Makefile", "file-terminal"],
  ["backup.tar.gz", "file-archive"],
  ["mystery.orca", "file"],
])("%s uses its file icon", (name, expected) => {
  assert.equal(fileIcon(name), expected);
});
