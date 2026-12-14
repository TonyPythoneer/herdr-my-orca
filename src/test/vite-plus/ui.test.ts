import { APP_PREFIX } from "@/settings/definitions/app";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  parseArgs,
  oneLine,
  quoted,
  componentLine,
  knownSources,
  references,
  cmdFind,
  cmdWhere,
  cmdMod,
  cmdOutline,
  cmdPages,
  cmdAudit,
  cmdConfig,
  cmdImpact,
  cmdRecording,
  getIndex,
  printWhere,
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

it("parseArgs collects positional args and flags", () => {
  const f = parseArgs(["find", "toggle", "--json", "--limit", "10", "--dry-run"]);
  assert.deepEqual(f._, ["find", "toggle"]);
  assert.equal(f.json, true);
  assert.equal(f.limit, "10");
  assert.equal(f["dry-run"], true);
});

it("parseArgs handles boolean flags without values", () => {
  const f = parseArgs(["--json", "--out", "/tmp/x"]);
  assert.equal(f.json, true);
  assert.equal(f.out, "/tmp/x");
});

it("oneLine collapses whitespace and truncates", () => {
  assert.equal(oneLine("  hello   world  "), "hello world");
  assert.equal(oneLine("a".repeat(200), 10), "a".repeat(10));
  assert.equal(oneLine(undefined), "");
});

it("quoted joins non-empty values with quotes", () => {
  assert.equal(quoted(["a", undefined, "b", ""]), '"a", "b"');
  assert.equal(quoted([]), "");
});

it("componentLine formats a component with file, line, name and kind", () => {
  const item = {
    file: "mods/foo/main.js",
    line: 42,
    name: "myButton",
    kind: "control",
    ids: ["x-foo"],
    labels: ["Click me"],
    description: "A test button",
  };
  const line = componentLine(item);
  assert.match(line, /mods\/foo\/main\.js:42/);
  assert.match(line, /myButton/);
  assert.match(line, /\[control\]/);
  assert.match(line, /id x-foo/);
  assert.match(line, /"Click me"/);
});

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

it("cmdWhere throws when no term is given", () => {
  assert.throws(() => cmdWhere(index, { _: [] }), /where needs an id/);
});

it("cmdWhere reports no match for unknown term", () => {
  captureLog();
  cmdWhere(index, { _: ["nonexistent-thing-xyz"] });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("cmdWhere resolves a component to its semantic owner and related tests", () => {
  captureLog();
  cmdWhere(index, { _: ["Menu"] });
  releaseLog();
  const output = logged.join("\n");
  assert.match(output, /source:\s+src\/app\/components\/footer\/keep-awake\/KeepAwake\.herdr/);
  assert.match(output, new RegExp(`owner:\\s+${APP_PREFIX}-bottom-keep-awake`));
  assert.match(output, /tests:.*test\/app\/components\/footer\/keep-awake\/keep-awake\.test\.ts/);
});

it("cmdWhere reports the canonical definition and runtime consumer for a UI ID", () => {
  captureLog();
  cmdWhere(index, { _: ["sidebar-projects--workspace-list"] });
  releaseLog();
  assert.ok(
    logged.some((line) =>
      line.includes("src/app/components/left-sidebar/SidebarWorkspaceListViewport.herdr"),
    ),
  );
  assert.ok(
    logged.some((line) => line.includes("src/settings/definitions/ui-ids/sidebar-projects-ids.ts")),
  );
});

it("cmdWhere resolves a UI ID chosen by a conditional and one passed through a helper argument", () => {
  const expected: Record<string, string> = {
    "agent-launch-options--launch-agent-button":
      "src/app/overlays/agent-launch-options/SettingsLaunchActions.herdr",
    "agent-settings--launch-agent-button":
      "src/app/overlays/agent-launch-options/SettingsLaunchActions.herdr",
    "bottom-status-bar--hosts-segment":
      "src/app/components/footer/status-bar/StatusBarButton.herdr",
  };
  for (const [id, source] of Object.entries(expected)) {
    logged.length = 0;
    captureLog();
    cmdWhere(index, { _: [id] });
    releaseLog();
    assert.ok(
      logged.some((line) => line.includes(`source:  ${source}`)),
      `${id} resolves to ${source}`,
    );
  }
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

it("getIndex memoizes the built index", async () => {
  const first = await getIndex();
  const second = await getIndex();
  assert.equal(first, second);
  assert.ok(first.components.length > 0);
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

it("cmdWhere resolves a source term to its impact report", () => {
  captureLog();
  cmdWhere(index, { _: ["content-search.ts"] });
  releaseLog();
  assert.equal(
    getLog()[0],
    "content-search.ts → src/app/components/right-sidebar/file-explorer/content-search.ts",
  );
  assert.ok(getLog().some((line) => line.startsWith("  owner:")));

  captureLog();
  cmdWhere(index, { _: ["content-search.ts"], json: true });
  releaseLog();
  assert.equal(
    JSON.parse(getLog()[0]!).file,
    "src/app/components/right-sidebar/file-explorer/content-search.ts",
  );
});

it("cmdWhere lists the closest matches when nothing matches exactly", () => {
  captureLog();
  cmdWhere(index, { _: ["nonexistent-thing-xyz"] });
  releaseLog();
  assert.match(getLog()[0]!, /^no match for/);

  captureLog();
  cmdWhere(index, { _: ["agent"] });
  releaseLog();
  assert.match(getLog()[0]!, /no exact match for "agent"; closest:/);
});

it("printWhere prints identity, events, purpose and consumers", () => {
  captureLog();
  printWhere(
    {
      type: "component",
      name: "Card",
      file: "src/app/card.ts",
      line: 4,
      label: "Card",
      role: "role",
      identity: "suffix",
      events: ["click", "hover"],
      description: "a card\n with text",
    } as never,
    ["src/app/card.ts:9"],
    {
      owner: "mod-a",
      declared: { name: "CARD__ID", value: "card--id", file: "src/ids.ts", line: 2 } as never,
      source: { name: "Card", file: "src/app/card.ts", line: 4 },
      consumers: [
        { mod: "mod-b", output: "mods/b/main.js", basis: "import", via: ["a", "b"] } as never,
        { mod: "mod-c", output: "mods/c/main.js", basis: "shared", via: [] } as never,
      ],
      tests: ["src/app/card.test.ts"],
    },
  );
  releaseLog();
  const output = getLog().join("\n");
  assert.match(output, /^component: Card/);
  assert.match(output, /label:\s+Card/);
  assert.match(output, /role:\s+role/);
  assert.match(output, /canonical: CARD__ID\s+src\/ids\.ts:2/);
  assert.match(output, /identity:\s+suffix/);
  assert.match(output, /source:\s+src\/app\/card\.ts:4\s+in Card/);
  assert.match(output, /events:\s+click, hover/);
  assert.match(output, /purpose: a card with text/);
  assert.match(output, /owner:\s+mod-a/);
  assert.match(output, /consumer: mod-b\s+mods\/b\/main\.js\s+via a > b/);
  assert.match(output, /consumer: mod-c\s+mods\/c\/main\.js\s+via shared manifest/);
  assert.match(output, /tests:\s+src\/app\/card\.test\.ts/);
  assert.match(output, /used by: src\/app\/card\.ts:9/);
});

it("printWhere reports an unresolved builder and consumer", () => {
  captureLog();
  printWhere({ type: "component", name: "Orphan" } as never, [], { consumers: [], tests: [] });
  releaseLog();
  const output = getLog().join("\n");
  assert.match(output, /unresolved \(no builder found in src\)/);
  assert.match(output, /consumer: unresolved/);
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
  assert.match(text, /^ {2}-> vp run discovery outline /m);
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

it("cmdAudit groups missing ids by mod and lists duplicate ids", () => {
  const component = {
    mod: "mod-a",
    name: "Button",
    file: "src/app/one.ts",
    line: 3,
    kind: "control",
    ids: ["dup--id"],
    labels: [],
    texts: [],
  };
  const bare = { ...component, name: "Bare", file: "src/app/three.ts", ids: [] };
  const fake = {
    components: [component, { ...component, file: "src/app/two.ts", line: 8 }, bare],
    mods: {},
    ids: {},
    pages: [],
    sourceRelations: { imports: {}, owners: {}, dependents: {}, tests: {}, delivery: {} },
  } as never;
  captureLog();
  cmdAudit(fake, {});
  releaseLog();
  const output = getLog().join("\n");
  assert.match(output, /dup--id: src\/app\/one\.ts:3 and src\/app\/two\.ts:8/);
  assert.match(output, /mod-a\s+1/);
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

it("oneLine collapses whitespace and truncates to the requested width", () => {
  assert.equal(oneLine("  a \n b  ", 3), "a b");
  assert.equal(oneLine(undefined), "");
  assert.equal(oneLine(12), "12");
});

it("quoted keeps only present values", () => {
  assert.equal(quoted([undefined, "a", ""]), '"a"');
  assert.equal(quoted(["a", "b"]), '"a", "b"');
});

it("componentLine appends ids, labels, events and a shortened description", () => {
  const line = componentLine({
    file: "src/app/x.tsx",
    line: 3,
    name: "Thing",
    kind: "page",
    ids: ["id-a"],
    labels: ["Save"],
    events: ["click"],
    description: "a".repeat(80),
  } as never);
  assert.match(line, /src\/app\/x\.tsx:3/);
  assert.match(line, /id id-a/);
  assert.match(line, /"Save"/);
  assert.match(line, /events click/);
  assert.match(line, new RegExp(`— ${"a".repeat(70)}`));
});

it("knownSources merges imports, mod files and shared helpers", () => {
  const indexed = {
    root: ROOT,
    mods: { a: { files: ["src/a.ts"] }, b: {} },
    shared: [{ source: "src/shared.ts" }],
    sourceRelations: { imports: { "src/b.ts": [] } },
  };
  assert.deepEqual(knownSources(indexed as never), ["src/b.ts", "src/a.ts", "src/shared.ts"]);
});

it("references needs a needle and skips unreadable files", () => {
  assert.deepEqual(references({ ...index, root: ROOT } as never, ""), []);
  const hits = references({ ...index, root: ROOT } as never, "APP_NAME", 2);
  assert.ok(hits.length <= 2);
});
