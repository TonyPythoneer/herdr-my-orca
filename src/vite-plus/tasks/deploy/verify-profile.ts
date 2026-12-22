import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseSync } from "vite-plus";
import { MOD__CORE_ID } from "@/settings/definitions/mod-ids";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import type { BuildEntry } from "@/vite-plus/tasks/deploy/build-manifests";
import { entryChunks } from "@/vite-plus/tasks/deploy/entry-chunks";

type CandidateOutput = { output: string; file: string; content: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkManifestProfile(candidate: string, profile: BuildProfile): void {
  const manifest: unknown = JSON.parse(
    readFileSync(join(candidate, `mods/${MOD__CORE_ID}/mod.json`), "utf8"),
  );
  const palette = isRecord(manifest) ? manifest.palette : undefined;
  const commands = [
    `${MOD__CORE_ID}.header--freebuff-go-to`,
    `${MOD__CORE_ID}.header--freebuff-import-from-clipboard`,
  ];
  const has = (command: string) =>
    Array.isArray(palette) && palette.some((entry) => isRecord(entry) && entry.command === command);
  for (const command of commands)
    assert.ok(has(command), `${profile} manifest is missing the ${command} command`);
  const hasDevtoolsCommand = has(`${MOD__CORE_ID}.header--devtools`);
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
      /observeComponentRender\("src\/[^"\n]+\.(?:tsx|herdr)#L\d+:C\d+",/,
      `${profile} output is missing compiled JSX sourceIds`,
    );
    assert.ok(
      main.content.includes("// src/app/components/left-sidebar/ProjectFolderReviewView.herdr"),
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
    "devtools--state-tab-button",
    "devtools--registry-tab-button",
    "devtools--open-editor-button",
    "Not an observed source location",
    "Unknown shared state key",
  ];
  const debugOnlyNames = ["observeComponent(", "setStyleObserver"];
  if (profile === "debug") {
    for (const marker of inspectorMarkers)
      assert.ok(
        outputs.some((output) => output.content.includes(marker)),
        `debug output is missing ${marker}`,
      );
  } else {
    for (const output of outputs)
      for (const marker of [...inspectorMarkers, ...debugOnlyNames])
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

function sourceFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) files.push(path);
  }
  return files;
}

type StyleCallCounts = { dynamic: number; resolveWithUi: number };

function styleCallKind(node: Record<string, any>): keyof StyleCallCounts | undefined {
  if (node.type !== "CallExpression") return undefined;
  const name = node.callee?.name;
  if (name === "dynamic") return "dynamic";
  if (name === "resolveStyles" && (node.arguments?.length ?? 0) >= 3) return "resolveWithUi";
  return undefined;
}

function countStyleCalls(node: unknown, counts: StyleCallCounts): void {
  if (Array.isArray(node)) {
    for (const item of node) countStyleCalls(item, counts);
    return;
  }
  if (typeof node !== "object" || node === null) return;
  const value = node as Record<string, any>;
  const kind = styleCallKind(value);
  if (kind) counts[kind] += 1;
  for (const [key, child] of Object.entries(value)) {
    if (key === "loc") continue;
    countStyleCalls(child, counts);
  }
}

function expectedApplyStyleCalls(): number {
  const counts = { dynamic: 0, resolveWithUi: 0 };
  for (const file of sourceFiles("src")) {
    const parsed = parseSync(file, readFileSync(file, "utf8"), {
      lang: file.endsWith(".tsx") ? "tsx" : "ts",
      sourceType: "module",
    });
    countStyleCalls(parsed.program, counts);
  }
  return counts.dynamic + counts.resolveWithUi;
}

function checkStyleLowering(profile: BuildProfile, outputs: readonly CandidateOutput[]): void {
  if (profile !== "production") return;
  const expected = expectedApplyStyleCalls();
  for (const output of outputs) {
    assert.equal(
      output.content.includes("STYLE_PROPERTIES"),
      false,
      `production output ${output.output} contains the styles property table`,
    );
    for (const match of output.content.matchAll(/resolveStyles\(/g)) {
      const before = output.content.slice(Math.max(0, match.index - 80), match.index);
      assert.match(
        before,
        /applyStyle\(/,
        `production output ${output.output} resolves styles outside applyStyle`,
      );
    }
  }
  let calls = 0;
  for (const output of outputs) {
    calls += output.content.split("applyStyle(").length - 1;
    calls -= output.content.split("function applyStyle(").length - 1;
  }
  assert.ok(
    calls <= expected,
    `production output has ${calls} runtime style applications for ${expected} source sites`,
  );
}

function checkDebugComponentTree(main: CandidateOutput): void {
  assert.match(
    main.content,
    /observeNativeBuilder\(applyNativeProps\((?:div|h_flex|v_flex)(?:\$\d+)?\(\), overrideJsxProps\("[^"]+", \[/,
    "debug output does not observe compiled JSX builders",
  );
}

export function verifyProfileArtifact(
  candidate: string,
  profile: BuildProfile,
  entries: readonly BuildEntry[],
): void {
  const outputs: CandidateOutput[] = [
    ...entries.map((entry) => ({
      output: entry.output,
      file: entry.file,
      content: readFileSync(join(candidate, entry.output), "utf8"),
    })),
    ...entryChunks(candidate, entries).map((chunk) => ({
      output: chunk,
      file: basename(chunk),
      content: readFileSync(join(candidate, chunk), "utf8"),
    })),
  ];
  const main = outputs.find(({ file }) => file === "main.js");
  assert.ok(main, "delivery has no main View entry");
  checkManifestProfile(candidate, profile);
  checkObservabilityProfile(profile, outputs, main);
  checkInspectorProfile(profile, outputs);
  checkThemeMacro(profile, outputs);
  checkStyleLowering(profile, outputs);
  if (profile === "debug") checkDebugComponentTree(main);
}
