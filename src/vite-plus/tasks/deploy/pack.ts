import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "rolldown";
import { aotTreePlugin } from "@/vite-plus/config/aot-tree-plugin";
import { buildId as createBuildId } from "@/vite-plus/config/build-id";
import {
  includesDevtools,
  NATIVE_ORCA_ENTRIES,
  parseBuildProfile,
} from "@/vite-plus/config/build-profile";
import {
  componentTreeBuildOptions,
  createDevtoolsInstrumentationPlugin,
} from "@/vite-plus/config/instrumentation";
import herdrAppFrameworkCompiler from "@/vite-plus/plugins/herdr-app-framework-compiler/index";
import sfcPlugin from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/plugin";
import herdrComponents from "@/vite-plus/plugins/unplugin-herdr-components/index";
import { HOST_MODULES, loadBuildEntries } from "@/vite-plus/tasks/deploy/build-manifests";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const buildProfile = parseBuildProfile(process.env.ORCA_BUILD_PROFILE);
const buildId = createBuildId(root, buildProfile);
const outputDirectory =
  buildProfile === "production" ? ".vite/typed" : `.vite/${buildProfile}/typed`;

const profileBuildEntries = loadBuildEntries(root).map((entry) =>
  entry.source === NATIVE_ORCA_ENTRIES.production
    ? { ...entry, source: NATIVE_ORCA_ENTRIES[buildProfile] }
    : entry,
);

const componentTreeDefine: Record<string, string> = includesDevtools(buildProfile)
  ? { __ORCA_COMPONENT_TREE_OPTIONS__: JSON.stringify(componentTreeBuildOptions(root)) }
  : {};

const define: Record<string, string> = {
  __ORCA_BUILD_PROFILE__: JSON.stringify(buildProfile),
  __ORCA_BUILD_ID__: JSON.stringify(buildId),
  ...componentTreeDefine,
};

const plugins = [
  herdrComponents.vite({ root }),
  herdrAppFrameworkCompiler({ root, profile: buildProfile }),
  sfcPlugin({ root, profile: buildProfile }),
  createDevtoolsInstrumentationPlugin(root, buildProfile),
  ...(includesDevtools(buildProfile)
    ? [aotTreePlugin({ layoutFile: process.env.ORCA_AOT_LAYOUT_FILE, buildId, root })]
    : []),
];

await Promise.all(
  profileBuildEntries.map(({ source, packName }) =>
    build({
      input: { [packName]: source },
      tsconfig: buildProfile === "production" ? "tsconfig.json" : "tsconfig.devtools.json",
      platform: "node",
      external: HOST_MODULES,
      transform: { define },
      plugins,
      ...(buildProfile === "production"
        ? { preserveEntrySignatures: "allow-extension" as const }
        : {}),
      output: {
        dir: outputDirectory,
        format: "esm",
        minify: buildProfile === "production",
        sourcemap: "hidden",
        entryFileNames: "[name].js",
        hashCharacters: "hex",
        comments: { annotation: buildProfile !== "production" },
        ...(buildProfile === "production"
          ? { chunkFileNames: `${dirname(packName)}/lazy-[name]-[hash].js` }
          : { codeSplitting: false }),
      },
    }),
  ),
);
