import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, it } from "vite-plus/test";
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
  expect(result.modCount).toBe(24);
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
  expect(() => assertAppNaming({ app_name: "Orca", app_prefix: "orca" })).not.toThrow();
  expect(() => assertAppNaming({ app_name: "Brain", app_prefix: "brain-2" })).not.toThrow();
});

it("rejects a prefix that is not lower-case ASCII words separated by single hyphens", () => {
  for (const app_prefix of ["Orca", "1orca", "orca_x", "orca--x", "orca-", "-orca", "orca x"])
    expect(() => assertAppNaming({ app_name: "Orca", app_prefix }), app_prefix).toThrow(
      /app_prefix must be lower-case/,
    );
});

it("rejects reserved host and command namespace prefixes", () => {
  for (const app_prefix of ["herdr", "gpui", "app", "mod", "layout", "tab", "pane"])
    expect(() => assertAppNaming({ app_name: "Orca", app_prefix }), app_prefix).toThrow(
      `app_prefix is reserved: ${app_prefix}`,
    );
});

it("rejects an empty app name", () => {
  expect(() => assertAppNaming({ app_name: "  ", app_prefix: "orca" })).toThrow(
    /app_name must be a non-empty string/,
  );
});
