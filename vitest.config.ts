import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
const root = fileURLToPath(new URL(".", import.meta.url));
const loadSourceModule = (path: string) => import(pathToFileURL(resolve(root, path)).href);
const [
  buildProfileModule,
  buildManifestsModule,
  sfcModule,
  herdrCompilerModule,
  herdrComponentsModule,
] = (await Promise.all([
  loadSourceModule("src/vite-plus/config/build-profile.ts"),
  loadSourceModule("src/vite-plus/tasks/deploy/build-manifests.ts"),
  loadSourceModule("src/vite-plus/plugins/herdr-app-framework-compiler/sfc/plugin.ts"),
  loadSourceModule("src/vite-plus/plugins/herdr-app-framework-compiler/index.ts"),
  loadSourceModule("src/vite-plus/plugins/unplugin-herdr-components/index.ts"),
])) as [
  typeof import("./src/vite-plus/config/build-profile"),
  typeof import("./src/vite-plus/tasks/deploy/build-manifests"),
  typeof import("./src/vite-plus/plugins/herdr-app-framework-compiler/sfc/plugin"),
  typeof import("./src/vite-plus/plugins/herdr-app-framework-compiler/index"),
  typeof import("./src/vite-plus/plugins/unplugin-herdr-components/index"),
];
const { parseBuildProfile } = buildProfileModule;
const { loadBuildEntries } = buildManifestsModule;
const sfcPlugin = sfcModule.default;
const herdrAppFrameworkCompiler = herdrCompilerModule.default;
const herdrComponents = herdrComponentsModule.default;
const buildProfile = parseBuildProfile(process.env.ORCA_BUILD_PROFILE);
const generatedOutputs = loadBuildEntries(root).map(({ output }) => output);
const sfc = sfcPlugin({ root, profile: buildProfile });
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
    "src/test/vite-plus/sfc",
    "src/test/app/services/files",
    "src/test/vite-plus/plugins/herdr-app-framework-compiler",
  ].flatMap((dir) => [`${dir}/**/*.test.ts`, `${dir}/**/*.test.tsx`]),
  ...verifiedPureTestFiles,
];
const deliveredTestFiles = [
  "src/test/delivered/sidebar-projects/delivered-switch-geometry.test.ts",
  "src/test/settings/definitions/mod-ids.test.ts",
  "src/test/vite-plus/delivery-bundles.test.ts",
];
export default defineConfig({
  plugins: [herdrAutoImport, herdrCompiler, sfc],
  resolve: {
    alias: { "@": `${root}/src` },
  },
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
          exclude: deliveredTestFiles,
          sequence: { groupOrder: 0 },
        },
      },
      {
        test: {
          name: "isolated",
          pool: "threads",
          isolate: true,
          include: ["src/**/*.test.ts", "src/**/*.test.tsx", ".github/scripts/**/*.test.ts"],
          exclude: [...sharedTestPatterns, ...deliveredTestFiles],
          sequence: { groupOrder: 0 },
        },
      },
      {
        test: {
          name: "delivery",
          pool: "threads",
          include: deliveredTestFiles,
          sequence: { groupOrder: 0 },
        },
      },
    ],
  },
});
