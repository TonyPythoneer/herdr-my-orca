import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { buildLaunchArgv } from "../../../../src/services/new-tab-menu/launch-args.js";

test("buildLaunchArgv adds a selected model and manager environment", () => {
  assert.deepEqual(buildLaunchArgv({ key: "gemini", run: ["agy"] }, "gemini-2.5-pro", true), [
    "env",
    "HERDR_ENV=1",
    "agy",
    "-m",
    "gemini-2.5-pro",
  ]);
});

test("buildLaunchArgv preserves default commands and environment policy", () => {
  const argv = ["custom"];
  assert.equal(buildLaunchArgv({ run: argv }, undefined, false), argv);
  assert.deepEqual(buildLaunchArgv({}, undefined, true), ["env", "HERDR_ENV=1"]);
});
