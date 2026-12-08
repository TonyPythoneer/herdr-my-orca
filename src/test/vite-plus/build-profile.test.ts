import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  BUILD_PROFILES,
  parseBuildProfile,
  profileFromArgs,
} from "@/vite-plus/config/build-profile";

test.each([
  [undefined, "production"],
  ["", "production"],
  ["production", "production"],
  ["profiling", "profiling"],
  ["debug", "debug"],
] as const)("parseBuildProfile maps %s to %s", (value, expected) => {
  assert.equal(parseBuildProfile(value), expected);
});

test("parseBuildProfile rejects an unknown profile", () => {
  assert.throws(
    () => parseBuildProfile("release"),
    /build profile must be one of production, profiling, debug; received release/,
  );
});

test.each([
  [[], "production"],
  [["--profile", "production"], "production"],
  [["--profile", "profiling"], "profiling"],
  [["--profile", "debug"], "debug"],
] as const)("profileFromArgs maps %j to %s", (args, expected) => {
  assert.equal(profileFromArgs(args), expected);
});

test.each([
  [["--profile"]],
  [["debug"]],
  [["--other", "debug"]],
  [["--profile", "a", "b"]],
] as const)("profileFromArgs rejects %j", (args) => {
  assert.throws(() => profileFromArgs(args), /expected no arguments or --profile/);
});

test("profileFromArgs surfaces an unsupported profile", () => {
  assert.throws(() => profileFromArgs(["--profile", "release"]), /build profile must be one of/);
});

test("BUILD_PROFILES lists every supported profile", () => {
  assert.deepEqual([...BUILD_PROFILES], ["production", "profiling", "debug"]);
});
