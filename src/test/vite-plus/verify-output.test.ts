import { runPiProviderContract } from "@/test/support/pi-provider-contract";
import { APP_PREFIX } from "@/settings/definitions/app";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, it } from "vite-plus/test";
import type { BuildEntry } from "@/vite-plus/tasks/deploy/build-manifests";
import { assertModLocalImports, verifyCandidate } from "@/vite-plus/tasks/deploy/verify-output";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function candidate(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "verify-output-"));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

const demo: BuildEntry = {
  source: "src/demo.ts",
  mod: "MOD__HEADER_ID",
  file: "main.js",
  output: `mods/${APP_PREFIX}-header/main.js`,
  packName: `mods/${APP_PREFIX}-header/main`,
};

it("accepts mod-local relative imports and declared host externals", () => {
  const root = candidate({
    [`mods/${APP_PREFIX}-header/main.js`]:
      'import { helper } from "./helper.js";\nimport { View } from "gpui-kit";\nexport const value = helper;\n',
    [`mods/${APP_PREFIX}-header/helper.js`]: "export const helper = 1;\n",
  });
  expect(() => assertModLocalImports(root, demo)).not.toThrow();
});

it("rejects relative imports that leave the mod folder", () => {
  const root = candidate({
    [`mods/${APP_PREFIX}-header/main.js`]: `import "../${APP_PREFIX}-changes/main.js";\n`,
    [`mods/${APP_PREFIX}-changes/main.js`]: "export {};\n",
  });
  expect(() => assertModLocalImports(root, demo)).toThrow(/imports outside its mod/);
});

it("rejects imports of missing mod-local files and undeclared host modules", () => {
  const missing = candidate({ [`mods/${APP_PREFIX}-header/main.js`]: 'import "./missing.js";\n' });
  expect(() => assertModLocalImports(missing, demo)).toThrow(/imports a missing file/);
  const external = candidate({ [`mods/${APP_PREFIX}-header/main.js`]: 'import "left-pad";\n' });
  expect(() => assertModLocalImports(external, demo)).toThrow(/unsupported module/);
});

it("rejects a candidate whose files differ from the verified inventory", async () => {
  const root = candidate({ [`mods/${APP_PREFIX}-header/main.js`]: "export {};\n" });
  await expect(
    verifyCandidate(
      root,
      [demo],
      [`mods/${APP_PREFIX}-header/main.js`, `mods/${APP_PREFIX}-header/extra.js`],
    ),
  ).rejects.toThrow(/candidate host inventory/);
});

it("rejects a Pi provider with a different registration and restores the environment", () => {
  expect(process.env.HERDR_PROVIDER_API_KEY).toBeUndefined();
  expect(() =>
    runPiProviderContract((host) => host.registerProvider("other", { apiKey: "test-key" })),
  ).toThrow(/Pi provider output contract/);
  expect(process.env.HERDR_PROVIDER_API_KEY).toBeUndefined();
});
