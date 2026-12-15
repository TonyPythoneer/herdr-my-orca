import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vite-plus/test";
import { MOD__CORE_ID } from "@/settings/definitions/mod-ids";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import type { BuildEntry } from "@/vite-plus/tasks/deploy/build-manifests";
import {
  FREEBUFF__GO_TO_COMMAND,
  FREEBUFF__IMPORT_COMMAND,
} from "@/vite-plus/config/mod-manifests";
import { verifyProfileArtifact } from "@/vite-plus/tasks/deploy/verify-profile";

const entry: BuildEntry = {
  source: "src/app/main.ts",
  mod: "MOD__CORE_ID",
  file: "main.js",
  output: `mods/${MOD__CORE_ID}/main.js`,
  packName: `mods/${MOD__CORE_ID}/main`,
};

const observabilityMarkers = [
  "component.render",
  "wall-clock-epoch-ms",
  "view.update",
  "store.action",
  "invalidation.request",
  "storage.read",
  "storage.write",
  "Orca DevTools recording saved",
];

const inspectorMarkers = [
  "devtools--root",
  "devtools--components-tab-button",
  "Search components and builders",
  "devtools--console-tab-button",
  "devtools--edit-input",
  "devtools--state-tab-button",
  "devtools--registry-tab-button",
  "devtools--open-editor-button",
  "Not an observed source location",
  "Unknown shared state key",
];

function bundleFor(profile: BuildProfile): string {
  if (profile === "production") return "production application";
  return [
    ...observabilityMarkers,
    'observeInvalidationRequest("src/app/main.ts#L1:C1",',
    'observeComponentRender("src/app/components/left-sidebar/ProjectFolderReviewView.herdr#L1:C1",',
    "// src/app/components/left-sidebar/ProjectFolderReviewView.herdr",
    ...(profile === "debug"
      ? [
          ...inspectorMarkers,
          'observeNativeBuilder(applyNativeProps(div(), overrideJsxProps("src/app/components/left-sidebar/ProjectFolderReviewView.herdr#L93:C9", {})), "div", "src/app/components/left-sidebar/ProjectFolderReviewView.herdr#L93:C9", "");',
          'observeNativeBuilder(applyNativeProps(v_flex(), overrideJsxProps("src/app/components/left-sidebar/ProjectFolderReviewView.herdr#L215:C10", {})), "v_flex", "src/app/components/left-sidebar/ProjectFolderReviewView.herdr#L215:C10", "").id(WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_ID).child(repositoryList({ review })).child(reviewActions({ review }));',
        ]
      : []),
  ].join("\n");
}

async function withArtifact(
  profile: BuildProfile,
  verify: (directory: string) => void,
  bundle = bundleFor(profile),
  extraFiles: Readonly<Record<string, string>> = {},
): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), "profile-artifact-"));
  const manifestPath = join(directory, `mods/${MOD__CORE_ID}/mod.json`);
  const bundlePath = join(directory, entry.output);
  const paletteCommands = [
    { command: FREEBUFF__GO_TO_COMMAND },
    { command: FREEBUFF__IMPORT_COMMAND },
    ...(profile === "debug" ? [{ command: `${MOD__CORE_ID}.header--devtools` }] : []),
  ];
  const manifest = { palette: paletteCommands };
  try {
    await mkdir(dirname(manifestPath), { recursive: true });
    await mkdir(dirname(bundlePath), { recursive: true });
    await writeFile(manifestPath, JSON.stringify(manifest));
    await writeFile(bundlePath, bundle);
    for (const [path, content] of Object.entries(extraFiles)) {
      const target = join(directory, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, content);
    }
    verify(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test.concurrent.for(["production", "profiling", "debug"] as const)(
  "%s profile artifact passes its own verifier",
  async (profile) => {
    await withArtifact(profile, (directory) => verifyProfileArtifact(directory, profile, [entry]));
  },
);

test.concurrent.for([
  ["production", "profiling"],
  ["production", "debug"],
  ["profiling", "production"],
  ["profiling", "debug"],
  ["debug", "production"],
  ["debug", "profiling"],
] as const)(
  "rejects a %s artifact when apply requests %s",
  async ([artifact, requested], { expect }) => {
    await withArtifact(artifact, (directory) => {
      expect(() => verifyProfileArtifact(directory, requested, [entry])).toThrow();
    });
  },
);

test.concurrent.for([
  [
    "a profiling artifact without compiled JSX source IDs",
    (bundle: string) =>
      bundle.replace(
        'observeComponentRender("src/app/components/left-sidebar/ProjectFolderReviewView.herdr#L1:C1",',
        "observeComponentRender(sourceId,",
      ),
    /compiled JSX sourceIds/,
  ],
  [
    "a profiling artifact without component render telemetry",
    (bundle: string) => bundle.replace("component.render", "component.draw"),
    /component\.render/,
  ],
  [
    "an unobserved compiled JSX builder",
    (bundle: string) =>
      bundle.replaceAll(
        "observeNativeBuilder(applyNativeProps",
        "unobservedBuilder(applyNativeProps",
      ),
    /debug output does not observe compiled JSX builders/,
  ],
] as const)("rejects a debug artifact with %s", async ([, mutate, message], { expect }) => {
  const bundle = mutate(bundleFor("debug"));
  expect(bundle).not.toBe(bundleFor("debug"));
  await withArtifact(
    "debug",
    (directory) => {
      expect(() => verifyProfileArtifact(directory, "debug", [entry])).toThrow(message);
    },
    bundle,
  );
});

test.concurrent.for([
  ["observeComponent(", 'observeComponent("OButton", "src/app/a.tsx#L1:C1", OButton, __p)(__p)'],
  ["setStyleObserver", "setStyleObserver(report)"],
  ["Unknown shared state key", "Unknown shared state key"],
] as const)(
  "rejects a production artifact that contains %s",
  async ([marker, leaked], { expect }) => {
    await withArtifact(
      "production",
      (directory) => {
        expect(() => verifyProfileArtifact(directory, "production", [entry])).toThrow(
          new RegExp(marker.replace(/[()]/g, "\\$&")),
        );
      },
      `${bundleFor("production")}\n${leaked}`,
    );
  },
);

test("rejects a production chunk that contains view.update", async () => {
  await withArtifact(
    "production",
    (directory) => {
      expect(() => verifyProfileArtifact(directory, "production", [entry])).toThrow(
        "production output mods/orca/lazy-x-1.js contains view.update",
      );
    },
    `export const value = 1;\nexport const load = () => import(\`./lazy-x-1.js\`);\n`,
    { "mods/orca/lazy-x-1.js": '"view.update";\n' },
  );
});
