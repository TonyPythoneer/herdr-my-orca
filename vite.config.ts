import { defineConfig } from "vite-plus";
import { fileURLToPath } from "node:url";
import { HOST_MODULES, loadBuildEntries } from "./src/vite-plus/tasks/deploy/build-manifests.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const buildEntries = loadBuildEntries(root);
const generatedOutputs = buildEntries.map(({ output }) => output);

export default defineConfig({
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
      deploy: {
        command: "vpx src/vite-plus/tasks/deploy/deploy.ts",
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
      "test:litellm-quickstart": {
        command: "python3 -I src/test/vite-plus/litellm-quickstart-test.py",
        cache: false,
      },
      "test:native-ui-e2e": {
        command: "python3 src/test/native-ui-e2e/capture.py",
        cache: false,
      },
      "test:native-ui-observer": {
        command: "python3 -m unittest discover -s src/test/native-ui-e2e -p 'test_*.py'",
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
    outDir: ".vite/typed",
    clean: false,
  })),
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
        ...generatedOutputs.filter((path) => path.endsWith(".js")),
      ],
    },
  },
});
