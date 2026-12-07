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
  const observabilityMarkers = [
    "wall-clock-epoch-ms",
    "view.update",
    "component.render",
    "store.action",
    "invalidation.request",
    "storage.read",
    "storage.write",
    "Orca DevTools recording saved",
  ];
  if (profile === "production") {
    for (const output of outputs)
      for (const marker of observabilityMarkers)
        assert.equal(
          output.content.includes(marker),
          false,
          `production output ${output.output} contains ${marker}`,
        );
  } else {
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
    assert.ok(
      main.content.includes("src/ui/pages/workspace-settings/project-folder-review-view.tsx"),
      `${profile} output is missing JSX source locations`,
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

function checkDebugComponentTree(main: CandidateOutput): void {
  assert.match(
    main.content,
    /\.pt\(7\), "child"\)\.child\((?:observeNativeBuilderMethod\()*observeNativeBuilder\(h_flex\(\), "h_flex", "src\/ui\/overlays\/agent-launch-options\/hover-card-popup\.ts#L\d+:C\d+"(?:, "(?:[^"\\]|\\.)*")?\)/,
    "debug output does not observe builder attachments after styling methods",
  );
  assert.match(
    main.content,
    /, "children"\)\.children\(nativeChildren\(props\.children\)\)/,
    "debug output does not observe native JSX tag children attachments",
  );
  const root =
    /observeNativeBuilderId\(observeNativeBuilder\(v_flex\(\), "v_flex", "src\/ui\/pages\/workspace-settings\/project-folder-review-view\.tsx#L\d+:C\d+"(?:, "(?:[^"\\]|\\.)*")?\)\)\.id\(WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_ID\)\.role\("dialog"\)\.accessibility_label\("Import repositories from folder"\)\.track_focus\(focusHandle\)\.size_full\(\)[\s\S]*?\.on_key_down\(/.exec(
      main.content,
    );
  assert.ok(
    root,
    "debug output does not trace the project-folder root builder through its fluent chain",
  );
  const rootFunction = main.content.slice(root.index).split(/\n\}\n/)[0] ?? "";
  assert.match(
    rootFunction,
    /, "child"\)\.child\(repositoryList\(\{[\s\S]*?\}\)\)\.when\(review\.truncated/,
    "debug output does not observe the project-folder repositoryList(...) attachment",
  );
  assert.match(
    rootFunction,
    /, "child"\)\.child\(reviewActions\(\{/,
    "debug output does not observe the project-folder reviewActions(...) attachment",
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
  if (profile === "debug") checkDebugComponentTree(main);
}
