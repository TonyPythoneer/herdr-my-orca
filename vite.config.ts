import { defineConfig } from "vite-plus";
import { fileURLToPath } from "node:url";
import * as modIds from "./src/config/definitions/mod-ids.ts";
import * as productAssets from "./src/config/definitions/product-assets.ts";
import {
  assertUniqueProductOutputs,
  deriveProductOutput,
  productIdentityFromEnvironment,
} from "./src/config/definitions/product.ts";
import { prepareProductModules } from "./src/vite-plus/tasks/deploy/product-modules.ts";
import { loadManifests } from "./src/vite-plus/tasks/deploy/orca-ui-manifests.ts";
import { packModLocalImportsPlugin } from "./src/vite-plus/plugins/pack-mod-local-imports.js";

type TypedBuildRow = { source: string; packId?: string };
type ManifestSet = {
  shared: { files: { outputs: string[] }[] };
  entries: { entries: { id: string; source: string; output: string }[] };
  table: Map<string, TypedBuildRow>;
};

const productIdentity = productIdentityFromEnvironment(process.env);
const root = fileURLToPath(new URL(".", import.meta.url));
const manifests = loadManifests({ identity: productIdentity }) as ManifestSet;
assertUniqueProductOutputs([
  ...manifests.table.keys(),
  ...Object.entries(productAssets)
    .filter(([name]) => name.startsWith("PRODUCT_ASSET__"))
    .map(([, path]) => deriveProductOutput(productIdentity, path)),
]);
const productModules = prepareProductModules({
  root,
  identity: productIdentity,
  modIds,
  productAssets: productAssets as Record<string, string>,
});
const generatedModuleBySource = new Map(
  [...productModules.aliasSources].map(([path, source]) => [source, path]),
);
const generated = [
  ...manifests.shared.files.flatMap((file) => file.outputs),
  ...manifests.entries.entries.map((entry) => entry.output),
];
const generatedRuntime = [...manifests.table.keys()].filter((path) =>
  /\.(?:js|mjs|cjs)$/.test(path),
);
const entries = Object.fromEntries(
  [...manifests.table.values()]
    .filter(
      (row): row is TypedBuildRow & { packId: string } =>
        row.source.endsWith(".ts") && typeof row.packId === "string",
    )
    .map(({ source, packId }) => [packId, generatedModuleBySource.get(source) ?? source]),
);

export default defineConfig({
  resolve: { alias: productModules.aliases },
  staged: {
    "*.{ts,tsx,js,jsx}": "vp lint --fix",
  },
  run: {
    tasks: {
      "check:herdr-types": {
        command: "vpx src/vite-plus/tasks/check/herdr-types.ts --check",
        cache: false,
      },
      "check:config": {
        command: "vpx src/vite-plus/tasks/check/check-config.ts",
        cache: false,
      },
      "pack:delivery": {
        command: "vpx src/vite-plus/tasks/deploy/pack-delivery.ts",
        cache: false,
      },
      "check:ui-ids": {
        command: "vpx src/vite-plus/tasks/check/ui-id-contract.ts --strict",
        cache: false,
      },
      "check:architecture": {
        command: "vpx src/vite-plus/tasks/check/architecture-contract.ts",
        cache: false,
      },
      "check:orca-ui-mapping": {
        command: "vpx src/vite-plus/tasks/deploy/build-orca-ui.ts --check --out .",
        cache: false,
      },
      "verify:output": {
        command: "vpx src/vite-plus/tasks/deploy/verify-output.ts --delivery",
        cache: false,
      },
      "deploy:ci-delivery": {
        command: "bash src/vite-plus/tasks/deploy/ci-delivery.sh",
        cache: false,
      },
      "check:shared-assets": {
        command: "python3 src/vite-plus/tasks/check/audit-shared-assets.py",
        cache: false,
      },
      "check:titlebar-height": {
        command: "python3 src/vite-plus/tasks/diagnostics/titlebar-height.py --check",
        cache: false,
      },
      "diagnostics:migrate-mod-id-config": {
        command: "python3 src/vite-plus/tasks/diagnostics/migrate-mod-id-config.py",
        cache: false,
      },
      "sync:refactor-live": {
        command: "python3 src/vite-plus/tasks/deploy/sync-refactor-live.py",
        cache: false,
      },
      "test:litellm-quickstart": {
        command: "python3 -I src/test/vite-plus/litellm-quickstart-test.py",
        cache: false,
      },
      "test:litellm-remote-health": {
        command: "python3 -I src/test/vite-plus/litellm-remote-health-test.py",
        cache: false,
      },
      "test:benchmark-pages": {
        command: "python3 -I src/test/benchmark/benchmark-pages-test.py",
        cache: false,
      },
      "benchmark:compare": {
        command: "python3 src/test/benchmark/benchmark-compare.py",
        cache: false,
      },
      "benchmark:diagnostics": {
        command: "python3 src/test/benchmark/benchmark-diagnostics.py",
        cache: false,
      },
      "benchmark:git-status": {
        command: "python3 src/test/benchmark/benchmark-git-status.py",
        cache: false,
      },
      "benchmark:pages": {
        command: "python3 src/test/benchmark/benchmark-pages.py",
        cache: false,
      },
      "benchmark:report": {
        command: "python3 src/test/benchmark/benchmark-report.py",
        cache: false,
      },
      "benchmark:resources": {
        command: "python3 src/test/benchmark/benchmark-resources.py",
        cache: false,
      },
      "benchmark:perf-spaces": {
        command: "python3 src/test/benchmark/perf-spaces.py",
        cache: false,
      },
      "benchmark:perf-spaces-virtual": {
        command: "python3 src/test/benchmark/perf-spaces-virtual.py",
        cache: false,
      },
    },
  },
  fmt: {
    ignorePatterns: [
      "mods/**",
      "src/types/herdr/host.d.ts",
      ".agents/skills/epic-management/scripts/templates/report.html",
    ],
  },
  lint: {
    categories: { correctness: "off" },
    rules: {
      "eslint/complexity": ["warn", 12],
      "eslint/max-depth": ["warn", 4],
      "eslint/max-lines-per-function": [
        "warn",
        { max: 60, skipBlankLines: true, skipComments: true },
      ],
      "eslint/max-params": ["warn", 5],
      "eslint/no-unused-vars": ["warn", { args: "none", caughtErrors: "none" }],
      "eslint/no-shadow": "warn",
      "eslint/no-nested-ternary": "warn",
      "eslint/no-else-return": "warn",
      "eslint/no-lonely-if": "warn",
      "eslint/no-unneeded-ternary": "warn",
      "eslint/no-extra-boolean-cast": "warn",
      "eslint/no-var": "warn",
      "eslint/prefer-const": "warn",
      "eslint/eqeqeq": ["warn", "always", { null: "ignore" }],
      "eslint/no-empty": ["warn", { allowEmptyCatch: true }],
      "eslint/no-useless-catch": "warn",
      "eslint/no-duplicate-imports": "warn",
    },
    ignorePatterns: [
      "**/*.test.js",
      "**/*.test.mjs",
      "**/*.test.ts",
      "**/*.test.mts",
      "artifacts/**",
      "egm/**",
      "mods/orca-right-sidebar-header/**",
      "**/dist/**",
      "**/node_modules/**",
      ...generated,
    ],
  },
  pack: {
    entry: entries,
    format: "esm",
    unbundle: true,
    plugins: [
      packModLocalImportsPlugin({
        rows: [...manifests.table],
        root,
        entries: manifests.entries.entries.filter(
          ({ output }) =>
            output.endsWith("/main.js") ||
            output === "mods/orca-agent-launch-options/pi-provider.js",
        ),
        identityPrefix: productIdentity.prefix,
        aliasSources: productModules.aliasSources,
        inventoryPath: productModules.inventoryPath,
      }),
    ],
    fixedExtension: false,
    dts: false,
    minify: false,
    outDir: ".vite/typed",
    clean: true,
  },
  test: {
    testTimeout: 30000,
    include: ["src/test/**/*.test.ts"],
    alias: {
      "gpui-kit": new URL("./src/test/stubs/gpui-kit.ts", import.meta.url).pathname,
      "gpui-base": new URL("./src/test/stubs/gpui-base.ts", import.meta.url).pathname,
      herdr: new URL("./src/test/stubs/herdr.ts", import.meta.url).pathname,
    },
    coverage: {
      reporter: ["json-summary"],
      autoAttachSubprocess: true,
      include: ["src/**/*.ts"],
      exclude: [
        "**/*.test.*",
        "**/flow-harness.mjs",
        "**/golden.mjs",
        "**/dist/**",
        "**/node_modules/**",
        "src/test/**",
        "src/types/**",
        ...generatedRuntime,
      ],
    },
  },
});
