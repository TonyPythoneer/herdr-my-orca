import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MOD__CORE_ID } from "@/config/definitions/mod-ids";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import type { BuildEntry } from "@/vite-plus/tasks/deploy/build-manifests";

type CandidateOutput = BuildEntry & { content: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkManifestProfile(candidate: string, profile: BuildProfile): void {
  const manifest: unknown = JSON.parse(
    readFileSync(join(candidate, `mods/${MOD__CORE_ID}/mod.json`), "utf8"),
  );
  const palette = isRecord(manifest) ? manifest.palette : undefined;
  const hasDevtoolsCommand =
    Array.isArray(palette) &&
    palette.some(
      (entry) => isRecord(entry) && entry.command === `${MOD__CORE_ID}.header--devtools`,
    );
  assert.equal(
    hasDevtoolsCommand,
    profile === "debug",
    `${profile} manifest has an unexpected DevTools command`,
  );
}

function checkObservabilityProfile(
  profile: BuildProfile,
  outputs: readonly CandidateOutput[],
  main: CandidateOutput,
): void {
  const componentRenderMarker = "component.render";
  const observabilityMarkers = [
    "wall-clock-epoch-ms",
    "view.update",
    "store.action",
    "invalidation.request",
    "storage.read",
    "storage.write",
    "Orca DevTools recording saved",
  ];
  if (profile === "production") {
    for (const output of outputs)
      for (const marker of [componentRenderMarker, ...observabilityMarkers])
        assert.equal(
          output.content.includes(marker),
          false,
          `production output ${output.output} contains ${marker}`,
        );
  } else {
    assert.ok(
      outputs.some((output) => output.content.includes(componentRenderMarker)),
      `${profile} outputs are missing ${componentRenderMarker}`,
    );
    for (const marker of observabilityMarkers)
      assert.ok(
        outputs.some((output) => output.content.includes(marker)),
        `${profile} outputs are missing ${marker}`,
      );
    assert.match(
      main.content,
      /observeInvalidationRequest\("src\/.+?#L\d+:C\d+",/,
      `${profile} output is missing compiled Context.notify callsites`,
    );
    assert.match(
      main.content,
      /observeComponentRender\("src\/[^"\n]+\.tsx#L\d+:C\d+",/,
      `${profile} output is missing compiled JSX sourceIds`,
    );
    assert.ok(
      main.content.includes("// src/ui/pages/workspace-settings/project-folder-review-view.tsx"),
      `${profile} output is missing the migrated project-folder view`,
    );
  }
}

function checkInspectorProfile(profile: BuildProfile, outputs: readonly CandidateOutput[]): void {
  const inspectorMarkers = [
    "devtools--root",
    "devtools--components-tab-button",
    "Search components and builders",
    "devtools--console-tab-button",
    "devtools--edit-input",
  ];
  if (profile === "debug") {
    for (const marker of inspectorMarkers)
      assert.ok(
        outputs.some((output) => output.content.includes(marker)),
        `debug output is missing ${marker}`,
      );
  } else {
    for (const output of outputs)
      for (const marker of inspectorMarkers)
        assert.equal(
          output.content.includes(marker),
          false,
          `${profile} output ${output.output} contains ${marker}`,
        );
  }
}

function checkThemeMacro(profile: BuildProfile, outputs: readonly CandidateOutput[]): void {
  if (profile !== "production") return;
  for (const output of outputs)
    assert.equal(
      output.content.includes("$theme"),
      false,
      `production output ${output.output} contains $theme`,
    );
}

function checkDebugComponentTree(main: CandidateOutput): void {
  assert.match(
    main.content,
    /observeNativeBuilder\(applyNativeProps\((?:div|h_flex|v_flex)(?:\$\d+)?\(\), overrideJsxProps\("[^"]+", \{/,
    "debug output does not observe compiled JSX builders",
  );
}

export function verifyProfileArtifact(
  candidate: string,
  profile: BuildProfile,
  entries: readonly BuildEntry[],
): void {
  const outputs: CandidateOutput[] = entries.map((entry) => ({
    ...entry,
    content: readFileSync(join(candidate, entry.output), "utf8"),
  }));
  const main = outputs.find(({ file }) => file === "main.js");
  assert.ok(main, "delivery has no main View entry");
  checkManifestProfile(candidate, profile);
  checkObservabilityProfile(profile, outputs, main);
  checkInspectorProfile(profile, outputs);
  checkThemeMacro(profile, outputs);
  if (profile === "debug") checkDebugComponentTree(main);
}
