import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  parseArgs,
  oneLine,
  quoted,
  componentLine,
  knownSources,
  cmdAudit,
  getIndex,
  printWhere,
} from "@/vite-plus/tasks/discovery/ui";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));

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

it("getIndex memoizes the built index", async () => {
  const first = await getIndex();
  const second = await getIndex();
  assert.equal(first, second);
  assert.ok(first.components.length > 0);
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
