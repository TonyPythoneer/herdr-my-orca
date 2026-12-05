import { defineConfig } from "vite-plus";
import { fileURLToPath } from "node:url";
import { HOST_MODULES, loadBuildEntries } from "./src/vite-plus/tasks/deploy/build-manifests.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const buildEntries = loadBuildEntries(root);
const generatedOutputs = buildEntries.map(({ output }) => output);
const bundleCacheOutputs = generatedOutputs.flatMap((output) => [
  `.vite/typed/${output}`,
  `.vite/typed/${output}.map`,
]);

export default defineConfig({
  oxc: {
    jsx: {
      runtime: "automatic",
      importSource: "orca-native",
    },
  },
  resolve: {
    alias: {
      "orca-native": `${root}/src/ui/runtime`,
    },
  },
  staged: {
    "*.{ts,tsx}": "vp lint --fix",
  },
  run: {
    tasks: {
      "check:herdr-types": {
        command: "vpx src/vite-plus/tasks/check/herdr-types.ts --check",
        cache: false,
      },
      "check:config": {
        command: "vpx src/vite-plus/tasks/check/check-config.ts",
        cache: { input: ["src/**", "vite.config.ts", "package.json", "pnpm-lock.yaml"] },
      },
      discovery: {
        command: "vpx src/vite-plus/tasks/discovery/ui.ts",
        cache: false,
      },
      "ui-preview": {
        command: "vpx src/vite-plus/tasks/preview/ui-preview.ts",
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
      "check:shared-assets": {
        command: "vpx src/vite-plus/tasks/check/shared-assets.ts",
        cache: false,
      },
      "check:titlebar-height": {
        command: "vpx src/vite-plus/tasks/diagnostics/titlebar-height.ts --check",
        cache: false,
      },
      bundle: {
        command: "pnpm exec vp pack",
        cache: {
          input: ["src/**", "vite.config.ts", "tsconfig.json", "package.json", "pnpm-lock.yaml"],
          output: bundleCacheOutputs,
        },
      },
      deploy: {
        command: "vpx src/vite-plus/tasks/deploy/deploy.ts",
        cache: false,
      },
      "apply-live": {
        command: "vpx src/vite-plus/tasks/deploy/apply-live.ts",
        cache: false,
      },
      "benchmark:git-status": {
        command: "vpx src/test/benchmark/benchmark-git-status.ts",
        cache: false,
      },
    },
  },
  fmt: {
    ignorePatterns: [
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
      "**/dist/**",
      "**/node_modules/**",
      ...generatedOutputs,
    ],
  },
  pack: buildEntries.map(({ source, packName }) => ({
    entry: { [packName]: source },
    format: "esm",
    unbundle: false,
    deps: { neverBundle: HOST_MODULES },
    fixedExtension: false,
    dts: false,
    minify: false,
    sourcemap: "hidden",
    outDir: ".vite/typed",
    clean: false,
  })),
  test: {
    testTimeout: 30000,
    pool: "threads",
    include: ["src/**/*.test.ts", ".github/scripts/**/*.test.ts"],
    alias: {
      "gpui-kit": new URL("./src/test/stubs/gpui-kit.ts", import.meta.url).pathname,
      "gpui-base": new URL("./src/test/stubs/gpui-base.ts", import.meta.url).pathname,
      herdr: new URL("./src/test/stubs/herdr.ts", import.meta.url).pathname,
    },
    coverage: {
      reporter: ["json-summary"],
      autoAttachSubprocess: true,
      include: ["src/**/*.ts", "src/**/*.tsx"],
      exclude: [
        "**/*.test.*",
        "**/flow-harness.mjs",
        "**/golden.mjs",
        "**/dist/**",
        "**/node_modules/**",
        "src/test/**",
        "src/types/**",
        ...generatedOutputs.filter((path) => path.endsWith(".js")),
      ],
    },
  },
});
