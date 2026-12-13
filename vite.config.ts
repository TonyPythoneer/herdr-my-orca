import { defineConfig } from "vite-plus";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";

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
  devtoolsGateModule,
  inspectionSessionModule,
  snapshotWriterModule,
  devtoolsPluginModule,
] = (await Promise.all([
  loadSourceModule("src/vite-plus/config/build-id.ts"),
  loadSourceModule("src/vite-plus/config/build-profile.ts"),
  loadSourceModule("src/vite-plus/config/instrumentation.ts"),
  loadSourceModule("src/vite-plus/tasks/deploy/build-manifests.ts"),
  loadSourceModule("src/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/plugin.ts"),
  loadSourceModule("src/vite-plus/config/aot-tree-plugin.ts"),
  loadSourceModule("src/vite-plus/plugins/herdr-app-framework-compiler/index.ts"),
  loadSourceModule("src/vite-plus/plugins/unplugin-herdr-components/index.ts"),
  loadSourceModule("src/vite-plus/config/devtools-gate.ts"),
  loadSourceModule("src/vite-plus/plugins/herdr-app-framework-compiler/inspection/session.ts"),
  loadSourceModule(
    "src/vite-plus/plugins/herdr-app-framework-compiler/inspection/snapshot-writer.ts",
  ),
  loadSourceModule(
    "src/vite-plus/plugins/herdr-app-framework-compiler/integration/devtools-plugin.ts",
  ),
])) as [
  typeof import("./src/vite-plus/config/build-id"),
  typeof import("./src/vite-plus/config/build-profile"),
  typeof import("./src/vite-plus/config/instrumentation"),
  typeof import("./src/vite-plus/tasks/deploy/build-manifests"),
  typeof import("./src/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/plugin"),
  typeof import("./src/vite-plus/config/aot-tree-plugin"),
  typeof import("./src/vite-plus/plugins/herdr-app-framework-compiler/index"),
  typeof import("./src/vite-plus/plugins/unplugin-herdr-components/index"),
  typeof import("./src/vite-plus/config/devtools-gate"),
  typeof import("./src/vite-plus/plugins/herdr-app-framework-compiler/inspection/session"),
  typeof import("./src/vite-plus/plugins/herdr-app-framework-compiler/inspection/snapshot-writer"),
  typeof import("./src/vite-plus/plugins/herdr-app-framework-compiler/integration/devtools-plugin"),
];
const { buildId: createBuildId } = buildIdModule;
const { parseBuildProfile } = buildProfileModule;
const { componentTreeBuildOptions, createDevtoolsInstrumentationPlugin } = instrumentationModule;
const { HOST_MODULES, loadBuildEntries } = buildManifestsModule;
const nativeJsxPlugin = nativeJsxModule.default;
const { aotTreePlugin } = aotTreeModule;
const herdrAppFrameworkCompiler = herdrCompilerModule.default;
const herdrComponents = herdrComponentsModule.default;
const { devtoolsActive } = devtoolsGateModule;
const { createInspectionSession } = inspectionSessionModule;
const { inspectionWriter } = snapshotWriterModule;
const { herdrDevtools } = devtoolsPluginModule;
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
const instrumentationPlugins = [createDevtoolsInstrumentationPlugin(root, buildProfile)];
const devtoolsOn = buildProfile === "debug" && devtoolsActive(root);
const buildPlugins = [
  herdrAutoImport,
  herdrCompiler,
  nativeJsx,
  ...instrumentationPlugins,
  ...(buildProfile === "debug"
    ? [aotTreePlugin({ layoutFile: process.env.ORCA_AOT_LAYOUT_FILE, buildId, root })]
    : []),
];
function debugEntryPlugins(packName: string) {
  if (!devtoolsOn) return buildPlugins;
  const session = createInspectionSession();
  const compiler = herdrAppFrameworkCompiler({ root, profile: buildProfile, inspection: session });
  const writer = inspectionWriter({
    root,
    buildId,
    profile: buildProfile,
    entryName: packName,
    session,
  });
  return [
    herdrAutoImport,
    compiler,
    nativeJsx,
    ...instrumentationPlugins,
    aotTreePlugin({ layoutFile: process.env.ORCA_AOT_LAYOUT_FILE, buildId, root }),
    writer,
  ];
}

export default defineConfig({
  plugins: [herdrAutoImport, herdrCompiler, nativeJsx, herdrDevtools({ root })],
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
      devtools: {
        command: "vpx --tsconfig tsconfig.layout.json src/vite-plus/tasks/dev/devtools.ts",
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
    ...(devtoolsOn ? { devtools: { ui: false } } : {}),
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
    sourcemap: "hidden",
    outDir: outputDirectory,
    clean: false,
    plugins: debugEntryPlugins(packName),
  })),
  test: {
    testTimeout: 30000,
    pool: "threads",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", ".github/scripts/**/*.test.ts"],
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
  },
});
