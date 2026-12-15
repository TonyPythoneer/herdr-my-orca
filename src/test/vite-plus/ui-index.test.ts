import { readCoreRole } from "@/settings/definitions/core-mod-roles";
import { MOD__DEVTOOLS_ID } from "@/settings/definitions/mod-ids";
import { APP_PREFIX } from "@/settings/definitions/app";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SHARED_CONTROL_FILES,
  SHARED_CONTROLS,
  audit,
  buildIndex,
  findEntity,
  parseComponents,
  searchIndex,
} from "@/vite-plus/tasks/discovery/ui-index";
import { writeRoleTable } from "@/test/support/build-entries-fixture";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const index = await buildIndex(ROOT);

it("every build entry mod is indexed with its canonical source files", () => {
  for (const name of [
    `${APP_PREFIX}-agent-settings`,
    `${APP_PREFIX}-sidebar-projects`,
    `${APP_PREFIX}-files`,
  ]) {
    assert.ok(index.mods[name], `${name} missing`);
    assert.ok(index.mods[name].files.length > 0, `${name} has no files`);
  }
  assert.ok(index.mods.shared, "shared helpers are a mod-like entry");
});

it("indexes feature UI, owner, runtime delivery and colocated behavior tests", () => {
  const search = "src/app/components/right-sidebar/file-explorer/content-search.ts";
  const view = "src/app/components/right-sidebar/file-explorer/ContentSearchInputRow.herdr";
  assert.ok(index.sourceRelations.owners[view].includes(`${APP_PREFIX}-files`));
  assert.equal(findEntity(index, "ContentSearchInputRow").file, view);
  assert.ok(index.sourceRelations.owners[search].includes(`${APP_PREFIX}-files`));
  assert.ok(index.sourceRelations.delivery[search].includes(`mods/${APP_PREFIX}/main.js`));
  assert.ok(
    index.sourceRelations.tests[search].includes(
      "src/test/app/components/right-sidebar/file-explorer/search/search.test.ts",
    ),
  );
});

it("indexes DevTools as a grouped role in the core delivery", () => {
  const source = "src/vite-plus/inject/devtools/native-devtools.ts";
  assert.ok(index.sourceRelations.owners[source].includes(MOD__DEVTOOLS_ID));
  assert.ok(index.sourceRelations.delivery[source].includes(`mods/${APP_PREFIX}/main.js`));
});

it("a control label resolves to its real source line", () => {
  const hit = findEntity(index, "SettingsPageBackButton");
  assert.equal(hit.file, "src/app/pages/agent-settings/SettingsPageBackButton.herdr");
  assert.ok(hit.labels.includes("Back to terminals"));
});

it("display names resolve to the canonical mod entry", () => {
  const examples = [
    ["Header", `${APP_PREFIX}-header`, "src/app/components/header/Tabs.herdr"],
    [
      "Agent Launch Options",
      `${APP_PREFIX}-agent-launch-options`,
      "src/app/overlays/agent-launch-options/AgentLaunchOptions.herdr",
    ],
    [
      "Agent Settings",
      `${APP_PREFIX}-agent-settings`,
      "src/app/pages/agent-settings/AgentSettings.herdr",
    ],
  ];
  for (const [term, mod, file] of examples) {
    const [hit] = searchIndex(index, term, 5);
    assert.equal(hit.type, "mod", `${term} should identify its surface mod`);
    assert.equal(hit.mod, mod, `${term} should rank its semantic owner first`);
    assert.equal(hit.file, file, `${term} should show its canonical TypeScript entry`);
  }
});

it("mod test discovery includes tests for shared manifest sources", () => {
  const tests = index.mods[`${APP_PREFIX}-agent-launch-options`].tests;
  for (const test of [
    "src/test/app/overlays/agent-launch-options/agent-config-view.test.ts",
    "src/test/app/overlays/agent-launch-options/agent-launch-options.behavior.test.ts",
  ]) {
    assert.ok(
      tests.includes(test),
      `${test} should be discoverable from ${APP_PREFIX}-agent-launch-options`,
    );
  }
});

it("an OButton tooltip option is indexed", () => {
  const back = index.components.find((item) => item.name === "SettingsPageBackButton");
  assert.ok(back.tooltips.includes("Back to terminals"), "tooltip option not indexed");
});

it("audit skips the OButton helper but still counts other shared controls", () => {
  const report = audit(index);
  assert.ok(report.missingIds.every((item) => item.name !== "OButton"));
  assert.ok(report.missingLabels.every((item) => item.name !== "OButton"));
  assert.ok(
    report.missingIds.some((item) => item.mod === "shared"),
    "shared controls must still be audited",
  );
  assert.ok(
    report.missingIds.every((item) => !item.file.startsWith("src/app/components/button.tsx")),
    "helper internals are not screen controls",
  );
});

it("an OButton call site names its id and label for the index", () => {
  const source = [
    "function cancelButton(onClick) {",
    '  return <OButton id="demo--cancel-button" label="Cancel" onClick={onClick} />;',
    "}",
    "function confirmButton(onClick, label) {",
    '  return <OButton id="demo--confirm-button" label={label} onClick={onClick} />;',
    "}",
  ].join("\n");
  const found = parseComponents(source, "demo", "mods/demo/dialog.js");
  const cancel = found.find((item) => item.name === "cancelButton");
  assert.deepEqual(cancel.ids, ["demo--cancel-button"]);
  assert.deepEqual(cancel.labels, ["Cancel"]);
  assert.deepEqual(found.find((item) => item.name === "confirmButton").labels, []);
});

it("the shared control names are one list, used by both the reader and the audit", () => {
  assert.deepEqual(SHARED_CONTROLS, ["OButton", "OSwitch", "ODropdownMenu", "OSelectMenu"]);
});

it("the removed new-workspace button is absent from the index", () => {
  assert.equal(findEntity(index, "proj-new"), null);
});

it("each component points at a declaration with its name", () => {
  for (const item of index.components.filter((entry) => entry.kind !== "data")) {
    const lines = readFileSync(`${ROOT}/${item.file}`, "utf8").split(/\r?\n/);
    const short = item.name.split(".").at(-1);
    const declared = lines[item.line - 1]?.includes(short);
    const isHerdrFileComponent =
      item.file.endsWith(".herdr") && item.file.endsWith(`${short}.herdr`);
    assert.ok(
      declared || isHerdrFileComponent,
      `${item.file}:${item.line} does not declare ${item.name}`,
    );
  }
});

it("a mod records source-derived files and test imports", () => {
  const header = index.components.find(
    (item) => item.file === "src/app/components/right-sidebar/RightSidebarHeader.herdr",
  );
  assert.equal(header.file, "src/app/components/right-sidebar/RightSidebarHeader.herdr");
  assert.ok(index.mods[`${APP_PREFIX}-right-sidebar-header`].files.includes(header.file));
  assert.ok(
    index.mods[`${APP_PREFIX}-right-sidebar-header`].tests.includes(
      "src/test/app/components/right-sidebar/main.test.ts",
    ),
  );
});

it("discovers imports and test paths without generated output or legacy maps", async () => {
  const root = mkdtempSync(join(tmpdir(), "ui-index-feature-sources-"));
  const write = (path: string, text: string): void => {
    const file = join(root, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  };
  try {
    write(
      "src/app/demo/main.ts",
      'import { helper } from "@/app/demo/helper.js";\nexport function typedMain() { return div().child(helper()); }',
    );
    write("src/app/demo/helper.ts", 'export function helper() { return "demo-helper"; }');
    write(
      "src/test/app/demo/main.test.ts",
      'import { typedMain } from "@/app/demo/main.js"; void typedMain;',
    );
    writeRoleTable(root, [{ mod: "MOD__HEADER_ID", source: "src/app/demo/main.ts" }]);
    const built = await buildIndex(root);
    assert.equal(findEntity(built, "typedMain").file, "src/app/demo/main.ts");
    assert.deepEqual(built.sourceRelations.imports["src/app/demo/main.ts"], [
      "src/app/demo/helper.ts",
    ]);
    assert.ok(
      built.sourceRelations.tests["src/app/demo/main.ts"].includes(
        "src/test/app/demo/main.test.ts",
      ),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("layout pages name the mod they mount", () => {
  const agents = index.pages.find((page) => page.node === "agent-settings-page");
  assert.deepEqual(
    { mod: agents.mod, role: readCoreRole(agents.props), stack: agents.stack },
    { mod: APP_PREFIX, role: `${APP_PREFIX}-agent-settings`, stack: "main-content" },
  );
  const terminals = index.pages.find((page) => page.node === "terminal-page");
  assert.deepEqual(
    { mod: terminals.mod, stack: terminals.stack },
    { mod: null, stack: "main-content" },
  );
});

it("search finds a component by its accessible label", () => {
  const hits = searchIndex(index, "Back to terminals", 5);
  assert.equal(hits[0].name, "SettingsPageBackButton");
});

it("a builder's ids, labels and control kind come from its body", () => {
  const source = [
    "export function openButton(t, onOpen) {",
    '  return div().id("x-open").role("button").accessibility_label("Open").on_click(onOpen);',
    "}",
    "",
    "export function helper() { return 1; }",
  ].join("\n");
  const found = parseComponents(source, "demo", "mods/demo/view.js");
  const button = found.find((item) => item.name === "openButton");
  assert.equal(button.kind, "control");
  assert.deepEqual(button.ids, ["x-open"]);
  assert.deepEqual(button.labels, ["Open"]);
  assert.equal(button.description, "");
  assert.equal(found.find((item) => item.name === "helper").kind, "logic");
});

it("indexes discovered worktree actions with project-specific native button IDs", () => {
  const ids = searchIndex(index, "sidebar-projects--discovered", 10).flatMap((item) => item.ids);
  for (const action of ["toggle", "dismiss", "keep-hidden", "show"]) {
    assert.ok(ids.includes(`sidebar-projects--discovered-${action}-${"${key}"}`), action);
  }
});

it("audit reports a literal id reused by two builders but not a template id", () => {
  const item = (file, line, ids) => ({
    kind: "control",
    mod: "demo",
    name: file,
    file,
    line,
    ids,
    labels: [],
  });
  const report = audit({
    components: [item("a.js", 1, ["shared", "row-${i}"]), item("b.js", 2, ["shared", "row-${i}"])],
  });
  assert.deepEqual(
    report.duplicateIds.map((entry) => entry.id),
    ["shared"],
  );
});

it("class methods are indexed as components under the class", () => {
  const source = [
    "export default class Page extends View {",
    '  render() { return div().id("page"); }',
    "  row(item) { return v_flex().child(item.name); }",
    "}",
  ].join("\n");
  const found = parseComponents(source, "demo", "mods/demo-surface/main.js");
  assert.deepEqual(
    found.filter((item) => item.kind !== "class").map((item) => item.name),
    ["Page.render", "Page.row"],
  );
  assert.deepEqual(found.find((item) => item.name === "Page.render").ids, ["page"]);
});

it("the canonical TypeScript mod source is indexed instead of its generated copy", () => {
  assert.ok(
    index.mods[`${APP_PREFIX}-sidebar-projects`].files.includes(
      "src/app/services/worktrees/worktree-plan.ts",
    ),
  );
  assert.equal(
    index.mods[`${APP_PREFIX}-sidebar-projects`].files.some((file) => file.startsWith("mods/")),
    false,
  );
});

it("a source-only mod indexes its delivered source instead of stale output copies", () => {
  const hit = findEntity(index, "No workspaces found");
  assert.equal(hit.file, "src/app/components/left-sidebar/SidebarWorkspaceEmptyState.herdr");
  assert.ok(index.mods[`${APP_PREFIX}-sidebar-projects`].files.includes(hit.file));
});

it("a source-only fixture excludes generated output and reports unresolved dynamic imports", async () => {
  const root = mkdtempSync(join(tmpdir(), "ui-index-generated-"));
  const write = (path: string, text: string): void => {
    const file = join(root, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  };
  try {
    write(
      "src/app/demo/main.ts",
      'import { helper } from "./helper.js";\nimport(`./dynamic-${name}.js`);\nexport function canonicalMain() { return div().child(helper()); }',
    );
    write(
      "src/app/demo/helper.ts",
      'export function helper() { return div().id("canonical-page"); }',
    );
    writeRoleTable(root, [{ mod: "MOD__HEADER_ID", source: "src/app/demo/main.ts" }]);

    const built = await buildIndex(root);
    assert.equal(findEntity(built, "canonicalMain").file, "src/app/demo/main.ts");
    assert.equal(findEntity(built, "canonical-page").file, "src/app/demo/helper.ts");
    assert.ok(built.mods[`${APP_PREFIX}-header`].files.includes("src/app/demo/main.ts"));
    assert.ok(!built.mods[`${APP_PREFIX}-header`].files.some((file) => file.startsWith("mods/")));
    assert.match(
      built.sourceRelations.unresolved["src/app/demo/main.ts"].join(" "),
      /dynamic import/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("the shared control helper internals are not screen controls", () => {
  const file = "src/app/components/button.tsx";
  assert.ok(
    !SHARED_CONTROL_FILES.has(file.replace("button.tsx", "other.tsx")),
    "the helper's own file must not be in the shared control file list",
  );
  const report = audit(index);
  for (const item of report.missingIds)
    assert.ok(!item.file.startsWith(file), `${item.name} is still reported from ${file}`);
  for (const item of report.missingLabels)
    assert.ok(!item.file.startsWith(file), `${item.name} is still reported from ${file}`);
});
