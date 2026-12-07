import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "vite-plus/test";
import { MOD__CORE_ID } from "@/config/definitions/mod-ids";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import type { BuildEntry } from "@/vite-plus/tasks/deploy/build-manifests";
import { verifyProfileArtifact } from "@/vite-plus/tasks/deploy/verify-profile";

const entry: BuildEntry = {
  source: "src/ui/main.ts",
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
];

function bundleFor(profile: BuildProfile): string {
  if (profile === "production") return "production application";
  return [
    ...observabilityMarkers,
    'observeInvalidationRequest("src/ui/main.ts#L1:C1",',
    'observeComponentRender("src/ui/pages/workspace-settings/project-folder-review-view.tsx#L1:C1",',
    "// src/ui/pages/workspace-settings/project-folder-review-view.tsx",
    ...(profile === "debug"
      ? [
          ...inspectorMarkers,
          'observeNativeBuilderMethod(observeNativeBuilder(div(), "div", "src/ui/overlays/agent-launch-options/hover-card-popup.ts#L48:C10").relative().mt(4).pt(7), "child").child(observeNativeBuilderMethod(observeNativeBuilder(h_flex(), "h_flex", "src/ui/overlays/agent-launch-options/hover-card-popup.ts#L53:C7").min_h(30), "child").child(label));',
          'const paragraph = observeNativeBuilder(div(), "div", "src/ui/pages/workspace-settings/project-folder-review-view.tsx#L93:C9");',
          'observeNativeBuilderMethod(paragraph, "child").child("No Git repositories found");',
          'observeNativeBuilderMethod(observeNativeBuilderMethod(observeNativeBuilderId(observeNativeBuilder(v_flex(), "v_flex", "src/ui/pages/workspace-settings/project-folder-review-view.tsx#L215:C10")).id(WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_ID).role("dialog").accessibility_label("Import repositories from folder").track_focus(focusHandle).size_full().on_key_down(handler), "child").child(repositoryList({ review })).when(review.truncated, appendNotice), "child").child(reviewActions({ review }));',
          "}",
          'const laterModule = observeNativeBuilderMethod(panel, "child").child(reviewActions({ review }));',
        ]
      : []),
  ].join("\n");
}

async function withArtifact(
  profile: BuildProfile,
  verify: (directory: string) => void,
  bundle = bundleFor(profile),
): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), "profile-artifact-"));
  const manifestPath = join(directory, `mods/${MOD__CORE_ID}/mod.json`);
  const bundlePath = join(directory, entry.output);
  const manifest = {
    palette: profile === "debug" ? [{ command: `${MOD__CORE_ID}.header--devtools` }] : [],
  };
  try {
    await mkdir(dirname(manifestPath), { recursive: true });
    await mkdir(dirname(bundlePath), { recursive: true });
    await writeFile(manifestPath, JSON.stringify(manifest));
    await writeFile(bundlePath, bundle);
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
        'observeComponentRender("src/ui/pages/workspace-settings/project-folder-review-view.tsx#L1:C1",',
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
    "a root without child attachments",
    (bundle: string) =>
      bundle
        .replace(', "child").child(repositoryList({ review }))', "")
        .replace(', "child").child(reviewActions({ review }))', ""),
    /repositoryList\(\.\.\.\) attachment/,
  ],
  [
    "an unobserved repositoryList attachment",
    (bundle: string) =>
      bundle.replace(', "child").child(repositoryList(', ").child(repositoryList("),
    /repositoryList\(\.\.\.\) attachment/,
  ],
  [
    "an unobserved attachment after styling methods",
    (bundle: string) => bundle.replace('.pt(7), "child").child(', ".pt(7).child("),
    /after styling methods/,
  ],
  [
    "an unobserved compiled JSX child attachment",
    (bundle: string) => bundle.replace("No Git repositories found", "No repositories found"),
    /compiled JSX child attachments/,
  ],
  [
    "an unobserved compiled JSX builder",
    (bundle: string) =>
      bundle.replace(
        'observeNativeBuilder(div(), "div", "src/ui/pages/workspace-settings/project-folder-review-view.tsx#L93:C9")',
        "observeNativeBuilder(div(), sourceId)",
      ),
    /observe compiled JSX builders/,
  ],
  [
    "an unobserved reviewActions attachment",
    (bundle: string) => bundle.replace(', "child").child(reviewActions(', ").child(reviewActions("),
    /reviewActions\(\.\.\.\) attachment/,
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
