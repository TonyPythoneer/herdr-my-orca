import { defineConfig } from "vite-plus";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";

const root = fileURLToPath(new URL(".", import.meta.url));
await import("vite-plus/register");
const loadSourceModule = (path: string) => import(pathToFileURL(resolve(root, path)).href);
const [
  buildIdModule,
  buildProfileModule,
  instrumentationModule,
  buildManifestsModule,
  nativeJsxModule,
  aotTreeModule,
  herdrCompilerModule,
  herdrComponentsModule,
] = (await Promise.all([
  loadSourceModule("src/vite-plus/config/build-id.ts"),
  loadSourceModule("src/vite-plus/config/build-profile.ts"),
  loadSourceModule("src/vite-plus/config/instrumentation.ts"),
  loadSourceModule("src/vite-plus/tasks/deploy/build-manifests.ts"),
  loadSourceModule("src/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/plugin.ts"),
  loadSourceModule("src/vite-plus/config/aot-tree-plugin.ts"),
  loadSourceModule("src/vite-plus/plugins/herdr-app-framework-compiler/index.ts"),
  loadSourceModule("src/vite-plus/plugins/unplugin-herdr-components/index.ts"),
])) as [
  typeof import("./src/vite-plus/config/build-id"),
  typeof import("./src/vite-plus/config/build-profile"),
  typeof import("./src/vite-plus/config/instrumentation"),
  typeof import("./src/vite-plus/tasks/deploy/build-manifests"),
  typeof import("./src/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/plugin"),
  typeof import("./src/vite-plus/config/aot-tree-plugin"),
  typeof import("./src/vite-plus/plugins/herdr-app-framework-compiler/index"),
  typeof import("./src/vite-plus/plugins/unplugin-herdr-components/index"),
];
const { buildId: createBuildId } = buildIdModule;
const { parseBuildProfile } = buildProfileModule;
const { componentTreeBuildOptions, createDevtoolsInstrumentationPlugin } = instrumentationModule;
const { HOST_MODULES, loadBuildEntries } = buildManifestsModule;
const nativeJsxPlugin = nativeJsxModule.default;
const { aotTreePlugin } = aotTreeModule;
const herdrAppFrameworkCompiler = herdrCompilerModule.default;
const herdrComponents = herdrComponentsModule.default;
const buildEntries = loadBuildEntries(root);
const buildProfile = parseBuildProfile(process.env.ORCA_BUILD_PROFILE);

const buildId = createBuildId(root, buildProfile);
const nativeOrcaEntries = {
  production: "src/app/runtime/native-orca.ts",
  profiling: "src/vite-plus/inject/entries/observed.ts",
  debug: "src/vite-plus/inject/entries/debug.ts",
};
const profileBuildEntries = buildEntries.map((entry) =>
  entry.source === nativeOrcaEntries.production
    ? { ...entry, source: nativeOrcaEntries[buildProfile] }
    : entry,
);
const componentTreeDefine: Record<string, string> =
  buildProfile === "debug"
    ? { __ORCA_COMPONENT_TREE_OPTIONS__: JSON.stringify(componentTreeBuildOptions(root)) }
    : {};
const generatedOutputs = buildEntries.map(({ output }) => output);
const outputDirectory =
  buildProfile === "production" ? ".vite/typed" : `.vite/${buildProfile}/typed`;
const nativeJsx = nativeJsxPlugin({ root, profile: buildProfile });
const herdrCompiler = herdrAppFrameworkCompiler({ root, profile: buildProfile });
const herdrAutoImport = herdrComponents.vite({ root });
const verifiedPureTestFiles = [
  "src/test/settings/definitions/agent-catalog.test.ts",
  "src/test/settings/definitions/agent-launch-specs.test.ts",
  "src/test/settings/definitions/app-prefix.test.ts",
  "src/test/settings/definitions/layout-ids.test.ts",
  "src/test/settings/definitions/mod-ids.test.ts",
  "src/test/settings/definitions/ui-id-migration-map.test.ts",
  "src/test/settings/definitions/unofficial-apps.test.ts",
  "src/test/settings/layouts/footer-bounds.test.ts",
  "src/test/settings/programs.test.ts",
  "src/test/settings/static-config.test.ts",
  "src/test/app/runtime/form.test.ts",
  "src/test/app/runtime/model.test.ts",
  "src/test/app/runtime/style-properties.test.ts",
  "src/test/app/runtime/styles-compound.test.ts",
  "src/test/app/runtime/styles.test.ts",
  "src/test/app/services/source-control/change-status.test.ts",
  "src/test/app/services/source-control/commit-action.test.ts",
  "src/test/app/services/source-control/commit-push.test.ts",
  "src/test/app/services/source-control/create-pr.test.ts",
  "src/test/app/services/source-control/data.flow.test.ts",
  "src/test/app/services/source-control/diff-data.test.ts",
  "src/test/app/services/source-control/diff-rows.test.ts",
  "src/test/app/services/source-control/discard-snapshot.test.ts",
  "src/test/app/services/source-control/git-matrix.test.ts",
  "src/test/app/services/source-control/git-operations.test.ts",
  "src/test/app/services/source-control/git-status.test.ts",
  "src/test/app/services/source-control/operation-target.test.ts",
  "src/test/app/services/source-control/push-target-lease.test.ts",
  "src/test/app/services/source-control/push-target.test.ts",
  "src/test/app/services/source-control/repository-status.test.ts",
  "src/test/app/services/agent/configuration-loading.test.ts",
  "src/test/app/services/agent/model-selection.test.ts",
];
const sharedTestPatterns = [
  ...[
    "src/test/delivered",
    "src/test/vite-plus/native-jsx",
    "src/test/app/services/files",
    "src/test/vite-plus/plugins/herdr-app-framework-compiler",
  ].flatMap((dir) => [`${dir}/**/*.test.ts`, `${dir}/**/*.test.tsx`]),
  ...verifiedPureTestFiles,
];
const instrumentationPlugins = [createDevtoolsInstrumentationPlugin(root, buildProfile)];
const buildPlugins = [
  herdrAutoImport,
  herdrCompiler,
  nativeJsx,
  ...instrumentationPlugins,
  ...(buildProfile === "debug"
    ? [aotTreePlugin({ layoutFile: process.env.ORCA_AOT_LAYOUT_FILE, buildId, root })]
    : []),
];

export default defineConfig({
  plugins: [herdrAutoImport, herdrCompiler, nativeJsx],
  resolve: {
    alias: { "@": `${root}/src` },
  },
  staged: {
    "*.{ts,tsx}": "vp lint --fix",
  },
  run: {
    tasks: {
      "check:native-jsx": {
        command: "vpx src/vite-plus/tasks/check/native-jsx.ts",
        cache: false,
      },
      discovery: {
        command: "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/discovery/ui.ts",
        cache: false,
      },
      "check:render-equivalence": {
        command: "vpx src/vite-plus/tasks/check/render-equivalence.ts",
        cache: false,
      },
      dev: {
        command: "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/dev/dev.ts",
        cache: false,
      },
      build: {
        command:
          "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/deploy/build.ts --profile production",
        cache: false,
      },
      "build:profiling": {
        command:
          "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/deploy/build.ts --profile profiling",
        cache: false,
      },
      "build:debug": {
        command:
          "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/deploy/build.ts --profile debug",
        cache: false,
      },
      apply: {
        command:
          "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/deploy/apply.ts --profile production",
        cache: false,
      },
      "apply:profiling": {
        command:
          "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/deploy/apply.ts --profile profiling",
        cache: false,
      },
      "apply:debug": {
        command:
          "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/deploy/apply.ts --profile debug",
        cache: false,
      },
      "remove-live": {
        command: "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/deploy/apply.ts --delete",
        cache: false,
      },
      "benchmark:git-status": {
        command: "vpx src/test/benchmark/benchmark-git-status.ts",
        cache: false,
      },
      "benchmark:host-calls": {
        command: "vpx src/test/benchmark/benchmark-host-calls.ts",
        cache: false,
      },
    },
  },
  fmt: {
    ignorePatterns: ["src/types/herdr/host.d.ts", "src/types/herdr/native-jsx.d.ts"],
  },
  lint: {
    options: { typeAware: true, typeCheck: true },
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
      "**/*.test.ts",
      "**/dist/**",
      "**/node_modules/**",
      "src/types/herdr/native-jsx.d.ts",
      ...generatedOutputs,
    ],
  },
  pack: profileBuildEntries.map(({ source, packName }) => ({
    entry: { [packName]: source },
    tsconfig: buildProfile === "production" ? "tsconfig.json" : "tsconfig.devtools.json",
    define: {
      __ORCA_BUILD_PROFILE__: JSON.stringify(buildProfile),
      __ORCA_BUILD_ID__: JSON.stringify(buildId),
      ...componentTreeDefine,
    },
    format: "esm",
    unbundle: false,
    deps: { neverBundle: HOST_MODULES },
    fixedExtension: false,
    dts: false,
    minify: buildProfile === "production",
    outputOptions: {
      comments: { annotation: buildProfile !== "production" },
      ...(buildProfile === "production"
        ? { chunkFileNames: `${dirname(packName)}/lazy-[name]-[hash].js` }
        : { codeSplitting: false }),
    },
    ...(buildProfile === "production"
      ? { inputOptions: { preserveEntrySignatures: "allow-extension" as const } }
      : {}),
    sourcemap: "hidden",
    outDir: outputDirectory,
    clean: false,
    plugins: buildPlugins,
  })),
  test: {
    testTimeout: 30000,
    pool: "threads",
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
        "**/dist/**",
        "**/node_modules/**",
        "src/test/**",
        "src/types/**",
        ...generatedOutputs.filter((path) => path.endsWith(".js")),
      ],
    },
    projects: [
      {
        test: {
          name: "shared",
          pool: "threads",
          isolate: false,
          include: sharedTestPatterns,
          sequence: { groupOrder: 0 },
        },
      },
      {
        test: {
          name: "isolated",
          pool: "threads",
          isolate: true,
          include: ["src/**/*.test.ts", "src/**/*.test.tsx", ".github/scripts/**/*.test.ts"],
          exclude: sharedTestPatterns,
          sequence: { groupOrder: 0 },
        },
      },
    ],
  },
});
