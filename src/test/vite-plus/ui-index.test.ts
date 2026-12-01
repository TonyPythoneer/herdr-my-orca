import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  audit,
  buildIndex,
  canonicalModEntry,
  findEntity,
  outline,
  parseComponents,
  searchIndex,
  textMap,
  SHARED_CONTROLS,
} from "../../../src/vite-plus/tasks/discovery/ui-index.ts";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const index = await buildIndex(ROOT);

it("every reading-map mod is indexed with its files", () => {
  for (const name of ["orca-agent-settings", "orca-sidebar-projects", "orca-files"]) {
    assert.ok(index.mods[name], `${name} missing`);
    assert.ok(index.mods[name].files.length > 0, `${name} has no files`);
  }
  assert.ok(index.mods.shared, "shared helpers are a mod-like entry");
});

it("a control label resolves to its real source line", () => {
  const hit = findEntity(index, "backButton");
  assert.equal(hit.file, "src/components/agent-settings/parts.ts");
  assert.ok(hit.labels.includes("Back to terminals"));
  const line = readFileSync(`${ROOT}/${hit.file}`, "utf8").split(/\r?\n/)[hit.line - 1];
  assert.match(line, /export function backButton/, "index line is not the declaration");
});

it("display names resolve to the canonical mod entry", () => {
  const examples = [
    ["Header", "orca-header", "src/components/header/native-tab-bar.ts"],
    [
      "Agent Launch Options",
      "orca-agent-launch-options",
      "src/components/agent-launch/native-agent-launch-options.ts",
    ],
    [
      "Agent Settings",
      "orca-agent-settings",
      "src/components/agent-settings/native-agent-settings.ts",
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
  const tests = index.mods["orca-agent-launch-options"].tests;
  for (const test of [
    "src/test/components/agent-launch/agent-config-view.test.ts",
    "src/test/components/agent-launch/agent-launch-options.behavior.test.ts",
  ]) {
    assert.ok(
      tests.includes(test),
      `${test} should be discoverable from orca-agent-launch-options`,
    );
  }
});

it("an IconButton's tooltip option is indexed", () => {
  const back = index.components.find((item) => item.name === "backButton");
  assert.ok(back.tooltips.includes("Back to terminals"), "tooltip option not indexed");
});

it("audit skips the IconButton helper but still counts other shared controls", () => {
  const report = audit(index);
  assert.ok(report.missingIds.every((item) => item.name !== "IconButton"));
  assert.ok(report.missingLabels.every((item) => item.name !== "IconButton"));
  assert.ok(
    report.missingIds.some((item) => item.mod === "shared"),
    "shared controls must still be audited",
  );
  assert.ok(
    report.missingIds.every(
      (item) =>
        !item.file.startsWith("src/primitives/icon-button.ts") &&
        !item.file.startsWith("src/primitives/dialog-button.ts"),
    ),
    "helper internals are not screen controls",
  );
});

it("a DialogButton call site names its id and label for the index", () => {
  const source = [
    "function cancelButton(t) {",
    '  return DialogButton("demo--cancel-button", "Cancel", { t });',
    "}",
    "function confirmButton(t, label) {",
    '  return DialogButton("demo--confirm-button", label, { t });',
    "}",
  ].join("\n");
  const found = parseComponents(source, "demo", "mods/demo/dialog.js");
  const cancel = found.find((item) => item.name === "cancelButton");
  assert.deepEqual(cancel.ids, ["demo--cancel-button"]);
  assert.deepEqual(cancel.labels, ["Cancel"]);
  assert.deepEqual(found.find((item) => item.name === "confirmButton").labels, []);
});

it("the shared control names are one list, used by both the reader and the audit", () => {
  assert.deepEqual(SHARED_CONTROLS, [
    "IconButton",
    "DialogButton",
    "ToggleSwitch",
    "SettingsToggleSwitch",
  ]);
});

it("the removed new-workspace IconButton is absent from the index", () => {
  assert.equal(findEntity(index, "proj-new"), null);
});

it("each component points at a declaration with its name", () => {
  for (const item of index.components.filter((entry) => entry.kind !== "data")) {
    const lines = readFileSync(`${ROOT}/${item.file}`, "utf8").split(/\r?\n/);
    const short = item.name.split(".").at(-1);
    assert.ok(
      lines[item.line - 1]?.includes(short),
      `${item.file}:${item.line} does not declare ${item.name}`,
    );
  }
});

it("a migrated feature mod points at registered TypeScript sources and tests", () => {
  const header = index.components.find(
    (item) => item.mod === "orca-right-sidebar-header" && item.kind === "control",
  );
  assert.equal(header.file, "src/components/right-sidebar/native-right-sidebar-header.ts");
  assert.deepEqual(index.mods["orca-right-sidebar-header"].files, [
    "src/components/right-sidebar/native-right-sidebar-header.ts",
    "src/config/definitions/product-assets.ts",
    "src/composables/right-sidebar/right-sidebar-tool-gating.ts",
  ]);
  assert.deepEqual(index.mods["orca-right-sidebar-header"].tests, [
    "src/test/components/header/golden.test.ts",
    "src/test/components/right-sidebar/main.test.ts",
    "src/test/composables/right-sidebar/right-sidebar-tool-gating.test.ts",
    "src/test/composables/right-sidebar/right-sidebar-tool-views.test.ts",
    "src/test/config/definitions/layout-ids.test.ts",
    "src/test/vite-plus/product-assets.test.ts",
    "src/test/vite-plus/product-modules.test.ts",
  ]);
});

it("keeps declared feature paths rooted at their source folder beside Pack sources", async () => {
  const root = mkdtempSync(join(tmpdir(), "ui-index-feature-sources-"));
  const write = (path: string, text: string): void => {
    const file = join(root, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  };
  try {
    write(
      "orca-ui/app.mjs",
      'export const inPlace = []; export const features = [{ manifest: { mod: "demo", source: "orca-ui/features/demo", files: ["helper.js"], tests: [] } }];',
    );
    write("mods/demo/mod.json", "{}");
    write(
      "orca-ui/features/demo/helper.js",
      'export function featureHelper() { return div().id("feature-helper"); }',
    );
    write(
      "src/components/demo/main.ts",
      'export function typedMain() { return div().id("typed-main"); }',
    );
    write(
      "src/build-entries.json",
      JSON.stringify({
        entries: [
          { id: "demo-main", source: "src/components/demo/main.ts", output: "mods/demo/main.js" },
        ],
      }),
    );
    const built = await buildIndex(root);
    assert.equal(findEntity(built, "feature-helper").file, "orca-ui/features/demo/helper.js");
    assert.equal(findEntity(built, "typed-main").file, "src/components/demo/main.ts");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("layout pages name the mod they mount", () => {
  const agents = index.pages.find((page) => page.node === "agent-settings-page");
  assert.deepEqual(
    { mod: agents.mod, stack: agents.stack },
    { mod: "orca-agent-settings", stack: "main-content" },
  );
  const terminals = index.pages.find((page) => page.node === "terminal-page");
  assert.deepEqual(
    { mod: terminals.mod, stack: terminals.stack },
    { mod: null, stack: "main-content" },
  );
});

it("search finds a component by its accessible label", () => {
  const hits = searchIndex(index, "Back to terminals", 5);
  assert.equal(hits[0].name, "backButton");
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

it("visible child text maps to the builder that draws it", () => {
  const map = textMap({
    components: [
      {
        ids: ["x-open"],
        labels: ["Open file"],
        texts: ["Open"],
        mod: "demo",
        name: "openButton",
        file: "a.js",
        line: 1,
      },
    ],
  });
  assert.equal(map.get("open")[0].name, "openButton");
  assert.equal(map.get("open file")[0].ids[0], "x-open");
});

it("class methods are indexed as components under the class", () => {
  const source = [
    "export default class Page extends View {",
    '  render() { return div().id("page"); }',
    "  row(item) { return v_flex().child(item.name); }",
    "}",
  ].join("\n");
  const found = parseComponents(source, "demo", "mods/demo/main.js");
  assert.deepEqual(
    found.filter((item) => item.kind !== "class").map((item) => item.name),
    ["Page.render", "Page.row"],
  );
  assert.deepEqual(found.find((item) => item.name === "Page.render").ids, ["page"]);
});

it("the canonical TypeScript mod source is indexed instead of its generated copy", () => {
  const source = index.components.find(
    (item) =>
      item.mod === "orca-sidebar-projects" &&
      item.file === "src/services/worktrees/worktree-plan.ts",
  );
  assert.ok(source);
  assert.equal(
    index.components.some(
      (item) =>
        item.mod === "orca-sidebar-projects" &&
        item.file === "mods/orca-sidebar-projects/worktree-plan.js",
    ),
    false,
  );
});

it("a partially migrated mod keeps its remaining delivered components", () => {
  const hit = findEntity(index, "No workspaces found");
  assert.equal(hit.file, "src/components/left-sidebar/native-sidebar-projects.ts");
  assert.ok(
    !index.mods["orca-sidebar-projects"].files.includes("mods/orca-sidebar-projects/main.js"),
  );
  assert.ok(
    index.mods["orca-sidebar-projects"].files.includes("mods/orca-sidebar-projects/flow-host.mjs"),
  );
});

it("a partially migrated mod excludes exact generated outputs and keeps same-named handwritten files", async () => {
  const root = mkdtempSync(join(tmpdir(), "ui-index-generated-"));
  const write = (path: string, text: string): void => {
    const file = join(root, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  };
  try {
    write(
      "orca-ui/app.mjs",
      'export const inPlace = [{ mod: "demo" }, { mod: "legacy" }]; export const features = [];',
    );
    write("mods/demo/mod.json", "{}");
    write("mods/legacy/mod.json", "{}");
    write(
      "mods/legacy/shared/main.js",
      'export function generatedLegacyShared() { return div().id("generated-legacy-shared"); }',
    );
    write(
      "mods/demo/main.js",
      'export function handwrittenMain() { return div().id("handwritten-main"); }',
    );
    write(
      "mods/demo/generated/page.js",
      'export function generatedPage() { return div().id("generated-page"); }',
    );
    write(
      "mods/demo/handwritten/page.js",
      'export function handwrittenPage() { return div().id("handwritten-page"); }',
    );
    write(
      "mods/demo/shared/main.js",
      'export function generatedShared() { return div().id("generated-shared"); }',
    );
    write(
      "src/components/demo/main.ts",
      'export function canonicalMain() { return div().id("canonical-main"); }',
    );
    write(
      "src/components/demo/nested/page.ts",
      'export function canonicalPage() { return div().id("canonical-page"); }',
    );
    write(
      "src/shared/helper.ts",
      'export function sharedHelper() { return div().id("shared-helper"); }',
    );
    write(
      "src/build-entries.json",
      JSON.stringify({ entries: [{ output: "mods/demo/generated/page.js" }] }),
    );
    write(
      "orca-ui/shared/manifest.json",
      JSON.stringify({
        files: [
          {
            source: "src/shared/helper.ts",
            outputs: ["mods/demo/shared/main.js", "mods/legacy/shared/main.js"],
          },
        ],
      }),
    );

    const built = await buildIndex(root);
    assert.equal(findEntity(built, "handwritten-main").file, "mods/demo/main.js");
    assert.equal(findEntity(built, "handwritten-page").file, "mods/demo/handwritten/page.js");
    assert.equal(findEntity(built, "generated-page"), null);
    assert.equal(findEntity(built, "generated-shared"), null);
    assert.equal(findEntity(built, "generated-legacy-shared"), null);
    assert.equal(findEntity(built, "canonical-page").file, "src/components/demo/nested/page.ts");
    assert.ok(built.mods.demo.files.includes("mods/demo/main.js"));
    assert.ok(built.mods.demo.files.includes("mods/demo/handwritten/page.js"));
    assert.ok(!built.mods.demo.files.includes("mods/demo/generated/page.js"));
    assert.ok(!built.mods.demo.files.includes("mods/demo/shared/main.js"));
    assert.ok(!built.mods.legacy.files.includes("mods/legacy/shared/main.js"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("every mod's outline references only existing files and its components are declared in mod.files", () => {
  for (const [name, mod] of Object.entries(index.mods)) {
    if (name === "shared") continue;
    const grouped = outline(index, name);
    for (const file of Object.keys(grouped)) {
      assert.ok(existsSync(join(ROOT, file)), `${name}: outline references missing file ${file}`);
    }
    for (const component of index.components.filter((item) => item.mod === name)) {
      assert.ok(
        mod.files?.includes(component.file),
        `${name}: component ${component.name} in ${component.file} not in mod.files`,
      );
    }
    if (mod.files?.length)
      assert.ok(Object.keys(grouped).length > 0, `${name}: outline empty but has files`);
  }
});

it("every stable id resolves via findEntity to its indexed source file and line", () => {
  for (const [id, entry] of Object.entries(index.ids)) {
    const hit = findEntity(index, id);
    assert.ok(hit, `id ${id}: findEntity returned no match`);
    assert.equal(hit.file, entry.file, `id ${id}: findEntity file`);
    assert.equal(hit.line, entry.line, `id ${id}: findEntity line`);
    assert.ok(existsSync(join(ROOT, hit.file)), `id ${id}: source ${hit.file} missing`);
  }
});

it("every layout page maps to a real mod or native", () => {
  const modNames = new Set(Object.keys(index.mods));
  for (const page of index.pages) {
    if (page.mod && page.mod !== "(native)") {
      assert.ok(modNames.has(page.mod), `page ${page.node}: unknown mod ${page.mod}`);
    }
  }
});

it("find returns canonical src sources before delivered copies for migrated ids", () => {
  for (const item of index.components) {
    if (!item.ids.length || !item.file.startsWith("src/")) continue;
    const hits = searchIndex(index, item.ids[0], 5);
    const delivered = hits.find(
      (hit) => typeof hit.file === "string" && hit.file.startsWith("mods/"),
    );
    const src = hits.find((hit) => typeof hit.file === "string" && hit.file.startsWith("src/"));
    if (delivered && src) {
      assert.ok(
        hits.indexOf(src) <= hits.indexOf(delivered),
        `find ${item.ids[0]}: delivered copy ranked before canonical src`,
      );
    }
  }
});

it("the agent launch popup's canonical entry is the native TypeScript source built into its main.js", () => {
  const mod = index.mods["orca-agent-launch-options"];
  assert.deepEqual(canonicalModEntry(ROOT, mod), {
    source: "src/components/agent-launch/native-agent-launch-options.ts",
    output: "mods/orca-agent-launch-options/main.js",
  });
});

it("a delivered-only New Tab Menu ID has no canonical definition, so exact lookup misses it", () => {
  assert.equal(findEntity(index, "tab-dropdown--popup"), null);
  const [closest] = searchIndex(index, "tab-dropdown--popup", 5);
  assert.equal(closest?.file, "mods/orca-new-tab-menu/tab-dropdown-ids.js");
});

it("the historical mod-owner map points only to surviving canonical owners", () => {
  const owners = JSON.parse(
    readFileSync(join(ROOT, "docs/migration/src-mods-to-owner.json"), "utf8"),
  ) as Record<string, string>;
  for (const [legacy, owner] of Object.entries(owners))
    assert.ok(existsSync(join(ROOT, owner)), `${legacy} points to missing owner ${owner}`);
});

it("a fully expanded runtime id resolves to the control that builds its template", () => {
  const hit = findEntity(index, "agent-settings--agent-enable-switch-claude");
  assert.equal(hit?.file, "src/components/left-sidebar/agent-list-view.ts");
  assert.equal(findEntity(index, "agent-settings--no-such-control-claude"), null);
});

it("the sidebar enable switch is indexed as a control through the shared ToggleSwitch", () => {
  const item = index.components.find((entry) => entry.name === "AgentAvailabilitySwitch");
  assert.equal(item?.kind, "control");
  assert.deepEqual(item?.roles, ["switch"]);
  assert.ok(item?.ids.some((id) => id.startsWith("agent-settings--agent-enable-switch-")));
});
