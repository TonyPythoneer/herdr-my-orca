import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import {
  mergeAgentFields,
  mergeLaunchPreset,
} from "../../../src/services/agent-launch/agent-configuration.ts";

type Settings = Parameters<typeof mergeLaunchPreset>[0];

const savedSettings = (): Settings =>
  ({
    codex: {
      model: "m1",
      preset: { model: "m1", fast: false, userTag: "keep-me" },
      userNote: "keep-me",
      futureSection: { enabled: true },
    },
    futureTopLevel: { version: 9 },
  }) as Settings;

it("a saved preset override keeps the user's preset fields and unknown fields", () => {
  const all = savedSettings();
  mergeLaunchPreset(all, "codex", { fast: true });
  assert.deepEqual((all.codex as { preset: unknown }).preset, {
    model: "m1",
    fast: true,
    userTag: "keep-me",
  });
  assert.equal((all.codex as { userNote: unknown }).userNote, "keep-me");
  assert.deepEqual((all.codex as { futureSection: unknown }).futureSection, { enabled: true });
  assert.deepEqual(all.futureTopLevel, { version: 9 });
});

it("a top-level agent field update keeps the preset and unknown fields", () => {
  const all = savedSettings();
  mergeAgentFields(all, "codex", { model: "m2" });
  assert.equal((all.codex as { model: unknown }).model, "m2");
  assert.deepEqual((all.codex as { preset: unknown }).preset, {
    model: "m1",
    fast: false,
    userTag: "keep-me",
  });
  assert.equal((all.codex as { userNote: unknown }).userNote, "keep-me");
  assert.deepEqual(all.futureTopLevel, { version: 9 });
});

it("the saved file text round-trips with user and unknown fields unchanged", () => {
  const all = savedSettings();
  mergeLaunchPreset(all, "codex", { fast: true });
  mergeAgentFields(all, "codex", { model: "m2" });
  const reread = JSON.parse(JSON.stringify(all)) as Settings;
  assert.deepEqual(reread, {
    codex: {
      model: "m2",
      preset: { model: "m1", fast: true, userTag: "keep-me" },
      userNote: "keep-me",
      futureSection: { enabled: true },
    },
    futureTopLevel: { version: 9 },
  });
});
