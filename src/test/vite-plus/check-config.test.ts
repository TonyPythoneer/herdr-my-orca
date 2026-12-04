import assert from "node:assert/strict";
import { assertAgentLaunchSpecs } from "../../vite-plus/tasks/check/agent-launch-specs.js";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, it, vi } from "vite-plus/test";
import {
  assertAppNaming,
  validateConfig,
} from "../../../src/vite-plus/tasks/check/check-config-core.ts";

function fixture(mod: string): string {
  const root = mkdtempSync(join(tmpdir(), "source-config-validation-"));
  const source = "src/declarative-ui/definitions/header/native-tab-bar.ts";
  mkdirSync(join(root, dirname(source)), { recursive: true });
  writeFileSync(join(root, source), "export const entry = true;\n");
  mkdirSync(join(root, "src"), { recursive: true });
  writeFileSync(
    join(root, "src/build-entries.json"),
    JSON.stringify({ entries: [{ mod, file: "main.js", source }] }),
  );
  return root;
}

it("validates the checkout's generated configuration and reports its counts", () => {
  const result = validateConfig();
  expect(result.errors).toEqual([]);
  expect(result.parsedCount).toBeGreaterThan(0);
  expect(result.modCount).toBe(29);
  expect(result.layoutCount).toBe(1);
});

it("reports build entries that name no defined mod", () => {
  const root = fixture("MOD__MISSING_ID");
  try {
    const result = validateConfig(root);
    expect(result.errors).toEqual([
      expect.stringMatching(/unknown build entry mod: MOD__MISSING_ID/),
    ]);
    expect(result.modCount).toBe(0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("runs the source CLI against the checkout and retains its reporting behavior", async () => {
  const { result, reportResult, updateExitCode } =
    await import("../../../src/vite-plus/tasks/check/check-config.ts");
  expect(result.errors).toEqual([]);
  const errors: string[] = [];
  reportResult(
    { errors: ["invalid config"], parsedCount: 1, modCount: 0, layoutCount: 0 },
    { onError: (message) => errors.push(message) },
  );
  expect(errors).toEqual(["invalid config"]);
  const exit = { exitCode: 0 };
  updateExitCode({ errors: ["invalid config"], parsedCount: 1, modCount: 0, layoutCount: 0 }, exit);
  updateExitCode(result, exit);
  expect(exit.exitCode).toBe(1);
});

it("accepts the default app naming", () => {
  expect(() => assertAppNaming()).not.toThrow();
});

async function assertNamingWith(name: string, prefix: string): Promise<void> {
  vi.resetModules();
  vi.doMock("../../../src/config/definitions/app.ts", () => ({
    APP_NAME: name,
    APP_PREFIX: prefix,
    APP_RESERVED_PREFIXES: ["herdr", "gpui", "app", "mod"],
  }));
  const core = await import("../../../src/vite-plus/tasks/check/check-config-core.ts");
  core.assertAppNaming();
}

afterEach(() => {
  vi.doUnmock("../../../src/config/definitions/app.ts");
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
