import assert from "node:assert/strict";
import { assertAgentLaunchSpecs } from "@/vite-plus/tasks/check/agent-launch-specs";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { assertAppNaming, staticConfigFiles } from "@/vite-plus/tasks/deploy/static-config";
import { modManifestFiles } from "@/vite-plus/config/mod-manifests";

it("accepts the default app naming", () => {
  expect(() => assertAppNaming()).not.toThrow();
});

async function assertNamingWith(name: string, prefix: string): Promise<void> {
  vi.resetModules();
  vi.doMock("../../../src/settings/definitions/app.ts", () => ({
    APP_NAME: name,
    APP_PREFIX: prefix,
    APP_RESERVED_PREFIXES: ["herdr", "gpui", "app", "mod"],
  }));
  const config = await import("@/vite-plus/tasks/deploy/static-config");
  config.assertAppNaming();
}

afterEach(() => {
  vi.doUnmock("../../../src/settings/definitions/app.ts");
  vi.resetModules();
});

it("rejects an invalid, reserved or empty app naming configuration", async () => {
  await expect(assertNamingWith("Fixture", "Fixture_Prefix")).rejects.toThrow(/app_prefix must be/);
  await expect(assertNamingWith("Fixture", "herdr")).rejects.toThrow(
    /app_prefix is reserved: herdr/,
  );
  await expect(assertNamingWith("Fixture", "mod")).rejects.toThrow(/app_prefix is reserved: mod/);
  await expect(assertNamingWith("  ", "fixture")).rejects.toThrow(/app_name must be/);
  await expect(assertNamingWith("Fixture", "fixture")).resolves.toBeUndefined();
});

it("static spec validation rejects unresolved options and template values", () => {
  assert.doesNotThrow(() => assertAgentLaunchSpecs());
  assert.throws(
    () =>
      assertAgentLaunchSpecs({
        custom: {
          label: "Custom",
          command: "custom",
          models: { shell: "custom models", parser: "custom" },
          launch: ["missing"],
          options: {},
        },
      }),
    /unknown option launch reference "missing"/,
  );
  assert.throws(
    () =>
      assertAgentLaunchSpecs({
        custom: {
          label: "Custom",
          command: "custom",
          models: { shell: "custom models", parser: "custom" },
          launch: ["model"],
          options: { model: { type: "model", label: "Model", argv: ["--model", "{unknown}"] } },
        },
      }),
    /unknown template value \{unknown\}/,
  );
});

it("the checkout generates one mod manifest and one layout", () => {
  expect(modManifestFiles().size).toBe(1);
  expect(
    [...staticConfigFiles().keys()].filter((path) => /^layouts\/[^/]+\.json$/.test(path)),
  ).toHaveLength(1);
});
