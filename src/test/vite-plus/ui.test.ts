import { APP_PREFIX } from "@/settings/definitions/app";
import { it } from "vitest";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  knownSources,
  references,
  cmdFind,
  cmdMod,
  cmdOutline,
  cmdPages,
  cmdAudit,
  cmdConfig,
  cmdImpact,
  cmdRecording,
  sourceImpact,
} from "@/vite-plus/tasks/discovery/ui";
import { buildIndex } from "@/vite-plus/tasks/discovery/ui-index";
import { buildId } from "@/vite-plus/config/build-id";
import { MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const index = await buildIndex(ROOT);

let logged: string[] = [];
const origLog = console.log;
function captureLog(): void {
  logged = [];
  console.log = (...args: unknown[]) => {
    logged.push(args.map(String).join(" "));
  };
}
function releaseLog(): void {
  console.log = origLog;
}
function getLog(): string[] {
  return logged;
}

it("knownSources returns mod files and shared helper sources", () => {
  const sources = knownSources(index);
  assert.ok(Array.isArray(sources));
  assert.ok(sources.length > 0);
  assert.ok(sources.includes("src/app/components/right-sidebar/file-explorer/content-search.ts"));
});

it("references finds lines containing a needle in indexed sources", () => {
  const hits = references(index, "export function", 5);
  assert.ok(Array.isArray(hits));
  assert.ok(hits.length > 0);
  assert.ok(hits.every((h) => h.includes(":")));
});

it("references returns empty for empty needle", () => {
  assert.deepEqual(references(index, ""), []);
});

it("references lists canonical src consumers before delivered mod copies", () => {
  const hits = references(index, "HEADER__CLOSE_TAB_ID_PREFIX", 4);
  assert.ok(hits.some((hit) => hit.startsWith("src/app/components/header/TabCloseButton.herdr:")));
  assert.ok(hits[0].startsWith("src/"));
});

it("sourceImpact reports canonical owners, tests, and delivery outputs", () => {
  const result = sourceImpact(index, "src/app/overlays/agent-launch-options/agent-config-view.ts");
  assert.ok(result);
  assert.equal(result.file, "src/app/overlays/agent-launch-options/agent-config-view.ts");
  assert.ok(result.owners.includes(`${APP_PREFIX}-agent-launch-options`));
  assert.ok(result.tests.some((test) => test.includes("agent-launch")));
  assert.ok(result.delivery.includes(`mods/${APP_PREFIX}/main.js`));
  assert.ok(Array.isArray(result.imports));
  assert.ok(Array.isArray(result.unresolved));
});

it("sourceImpact resolves feature owners with their focused tests and direct config", () => {
  const result = sourceImpact(
    index,
    "src/app/components/right-sidebar/file-explorer/content-search.ts",
  );
  assert.ok(result);
  assert.equal(result.file, "src/app/components/right-sidebar/file-explorer/content-search.ts");
  assert.ok(result.owners.includes(`${APP_PREFIX}-files`));
  assert.ok(
    result.tests.includes(
      "src/test/app/components/right-sidebar/file-explorer/search/search.test.ts",
    ),
  );
  assert.deepEqual(result.config, [
    "FILES__SEARCH_DEBOUNCE_MS (src/settings/system-settings/files-policy.ts:7)",
  ]);
});

it("cmdFind throws when no term is given", () => {
  assert.throws(() => cmdFind(index, { _: [] }), /find needs a term/);
});

it("cmdFind logs mod results", () => {
  captureLog();
  cmdFind(index, { _: [`${APP_PREFIX}-agent-settings`], json: false });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("cmdFind prints the canonical entry for a display-name match", () => {
  captureLog();
  cmdFind(index, { _: ["Agent Launch Options"], json: false });
  releaseLog();
  assert.ok(logged[0].startsWith("src/app/overlays/agent-launch-options/AgentLaunchOptions.herdr"));
  assert.ok(logged[0].includes("  mod  — "));
});

it("cmdFind outputs JSON when requested", () => {
  captureLog();
  cmdFind(index, { _: [APP_PREFIX], json: true });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
  assert.ok(typeof logged[0] === "string");
});

it("cmdMod reports unknown mod", () => {
  captureLog();
  cmdMod(index, { _: ["nonexistent-mod"] });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("cmdMod outputs mod details as JSON", () => {
  captureLog();
  cmdMod(index, { _: [`${APP_PREFIX}-header`], json: true });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("cmdOutline reports unknown mod", () => {
  captureLog();
  cmdOutline(index, { _: ["nonexistent-mod"] });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("cmdOutline identifies the typed entry when it has no named component declaration", () => {
  captureLog();
  cmdOutline(index, { _: [`${APP_PREFIX}-agent-launch-options`] });
  releaseLog();
  assert.ok(
    logged.some((line) =>
      line.includes(
        `src/app/overlays/agent-launch-options/AgentLaunchOptions.herdr -> mods/${APP_PREFIX}/main.js`,
      ),
    ),
  );
});

it("cmdPages lists pages", () => {
  captureLog();
  cmdPages(index, { json: false });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("cmdPages outputs JSON", () => {
  captureLog();
  cmdPages(index, { json: true });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("cmdAudit produces an audit report", () => {
  captureLog();
  cmdAudit(index, { json: false });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("cmdAudit outputs JSON", () => {
  captureLog();
  cmdAudit(index, { json: true });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("sourceImpact resolves path suffixes, entity names and exported declarations", () => {
  assert.equal(
    sourceImpact(index, "content-search.ts")?.file,
    "src/app/components/right-sidebar/file-explorer/content-search.ts",
  );
  assert.equal(
    sourceImpact(index, "Menu")?.file,
    "src/app/components/footer/keep-awake/KeepAwake.herdr",
  );
  assert.equal(sourceImpact(index, "splitGlobs")?.file, "src/app/apis/system/files/text-search.ts");
  assert.equal(sourceImpact(index, "no-such-symbol-xyz"), null);
});

it("references skips sources that are missing on disk", () => {
  const fake = {
    ...index,
    mods: {},
    shared: [],
    sourceRelations: { ...index.sourceRelations, imports: { "src/missing-file.ts": [] } },
  } as never;
  assert.deepEqual(references(fake, "export", 2), []);
});

it("cmdImpact requires a term and reports unknown terms", () => {
  assert.throws(() => cmdImpact(index, { _: [] }), /impact needs a source path/);
  captureLog();
  cmdImpact(index, { _: ["no-such-symbol-xyz"] });
  releaseLog();
  assert.match(getLog()[0]!, /no source match/);
});

it("cmdImpact prints owners and tests as text and as JSON", () => {
  captureLog();
  cmdImpact(index, { _: ["src/app/components/right-sidebar/file-explorer/content-search.ts"] });
  releaseLog();
  assert.ok(getLog().some((line) => line.startsWith("  owners:")));
  assert.ok(getLog().some((line) => line.startsWith("  tests:")));

  captureLog();
  cmdImpact(index, {
    _: ["src/app/components/right-sidebar/file-explorer/content-search.ts"],
    json: true,
  });
  releaseLog();
  assert.equal(
    JSON.parse(getLog()[0]!).file,
    "src/app/components/right-sidebar/file-explorer/content-search.ts",
  );
});

it("cmdFind reports an empty result and the shared canonical source", () => {
  captureLog();
  cmdFind(index, { _: ["no-such-term-xyz"] });
  releaseLog();
  assert.match(getLog()[0]!, /nothing matches/);

  captureLog();
  cmdFind(index, { _: ["shared"] });
  releaseLog();
  assert.ok(getLog().some((line) => line.includes("shared canonical source")));
});

it("cmdMod prints optional pages, tests, shared and next sections", () => {
  const output: string[] = [];
  for (const name of Object.keys(index.mods)) {
    captureLog();
    cmdMod(index, { _: [name] });
    releaseLog();
    output.push(...getLog());
  }
  const text = output.join("\n");
  assert.match(text, /^ {2}files: {3}\d+$/m);
  assert.match(text, /^ {2}(pages|tests|shared|next) /m);
  assert.match(
    text,
    /^ {2}-> bun --tsconfig-override=tsconfig\.layout\.json src\/vite-plus\/tasks\/discovery\/ui\.ts outline /m,
  );
});

it("cmdOutline marks sources consumed through another entry", () => {
  const output: string[] = [];
  for (const name of Object.keys(index.mods)) {
    captureLog();
    cmdOutline(index, { _: [name] });
    releaseLog();
    output.push(...getLog());
  }
  assert.ok(output.some((line) => line.includes("consumed via")));
});

it("cmdConfig lists, finds, audits and validates canonical config", () => {
  captureLog();
  cmdConfig(ROOT, { _: ["list"] });
  releaseLog();
  assert.ok(getLog()[0]!.startsWith("src/settings/"));

  captureLog();
  cmdConfig(ROOT, { _: ["list"], json: true });
  releaseLog();
  assert.ok(Array.isArray(JSON.parse(getLog()[0]!)));

  captureLog();
  cmdConfig(ROOT, { _: ["find", "APP_PREFIX"] });
  releaseLog();
  assert.ok(getLog().some((line) => line.includes("APP_PREFIX")));

  captureLog();
  cmdConfig(ROOT, { _: ["where", "APP_PREFIX"] });
  releaseLog();
  assert.ok(getLog().some((line) => line.includes("src/settings/definitions/app.ts")));

  captureLog();
  cmdConfig(ROOT, { _: ["audit"], json: true });
  releaseLog();
  assert.ok(Array.isArray(JSON.parse(getLog()[0]!)));

  captureLog();
  cmdConfig(ROOT, { _: ["validate"] });
  releaseLog();
  assert.throws(() => cmdConfig(ROOT, { _: ["find"] }), /needs a term/);
  assert.throws(() => cmdConfig(ROOT, { _: ["bogus"] }), /config needs list/);
});

it("cmdRecording rejects a missing path and reports a linked recording", async () => {
  assert.throws(() => cmdRecording(index, { _: [] }), /recording needs a JSON file path/);
  const dir = await mkdtemp(join(tmpdir(), "ui-recording-"));
  const path = join(dir, "recording.json");
  await writeFile(
    path,
    JSON.stringify({
      schemaVersion: 5,
      buildId: buildId(ROOT, "debug"),
      profile: "debug",
      runtimeId: "runtime-1",
      clock: "wall-clock-epoch-ms",
      startedAtMs: 1000,
      droppedEvents: 0,
      events: [
        {
          sequence: 1,
          timestampMs: 1001,
          kind: "view.init",
          target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
          durationMs: 1,
          outcome: "success",
        },
      ],
    }),
  );
  try {
    captureLog();
    cmdRecording(index, { _: [path] });
    releaseLog();
    assert.ok(getLog()[0]!.includes(path));
    assert.ok(getLog().some((line) => line.includes(`role:${MOD__HEADER_ID}`)));

    captureLog();
    cmdRecording(index, { _: [path], json: true });
    releaseLog();
    assert.ok("sources" in JSON.parse(getLog()[0]!));

    captureLog();
    cmdRecording(index, {
      _: [path],
      kind: "view.init",
      role: MOD__HEADER_ID,
      symbol: "src/a.ts#L1:C1",
      action: "src/a.ts#save",
      trace: "runtime-1:t1",
    });
    releaseLog();
    assert.ok(getLog()[0]!.includes(path));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it("references needs a needle and skips unreadable files", () => {
  assert.deepEqual(references({ ...index, root: ROOT } as never, ""), []);
  const hits = references({ ...index, root: ROOT } as never, "APP_NAME", 2);
  assert.ok(hits.length <= 2);
});
