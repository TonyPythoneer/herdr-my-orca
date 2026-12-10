import { readCoreRole } from "@/config/definitions/core-mod-roles";
import { MOD__CORE_ID, MOD__DEVTOOLS_ID } from "@/config/definitions/mod-ids";
import { APP_PREFIX } from "@/config/definitions/app";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SHARED_CONTROL_FILES,
  audit,
  buildIndex,
  canonicalModEntry,
  consumerLink,
  findEntity,
  outline,
  parseComponents,
  relatedTests,
  searchIndex,
  staticUiId,
  textMap,
  SHARED_CONTROLS,
} from "@/vite-plus/tasks/discovery/ui-index";
import { cmdFind, cmdOutline, cmdWhere } from "@/vite-plus/tasks/discovery/ui";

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
  const search = "src/apis/system/files/search.ts";
  const view = "src/ui/regions/right-sidebar/file-explorer/search-view.tsx";
  assert.equal(findEntity(index, "contentSearchInputRow").file, view);
  assert.ok(index.sourceRelations.owners[search].includes(`${APP_PREFIX}-files`));
  assert.ok(index.sourceRelations.delivery[search].includes(`mods/${APP_PREFIX}/main.js`));
  assert.ok(
    index.sourceRelations.tests[search].includes(
      "src/test/ui/regions/right-sidebar/file-explorer/search/search.test.ts",
    ),
  );
});

it("indexes DevTools as a grouped role in the core delivery", () => {
  const source = "src/vite-plus/inject/devtools/native-devtools.tsx";
  assert.ok(index.sourceRelations.owners[source].includes(MOD__DEVTOOLS_ID));
  assert.ok(index.sourceRelations.delivery[source].includes(`mods/${APP_PREFIX}/main.js`));
});

it("a control label resolves to its real source line", () => {
  const hit = findEntity(index, "backButton");
  assert.equal(hit.file, "src/ui/pages/agent-settings/parts.tsx");
  assert.ok(hit.labels.includes("Back to terminals"));
  const line = readFileSync(`${ROOT}/${hit.file}`, "utf8").split(/\r?\n/)[hit.line - 1];
  assert.match(line, /export function backButton/, "index line is not the declaration");
});

it("display names resolve to the canonical mod entry", () => {
  const examples = [
    ["Header", `${APP_PREFIX}-header`, "src/ui/regions/header/native-tab-bar.tsx"],
    [
      "Agent Launch Options",
      `${APP_PREFIX}-agent-launch-options`,
      "src/ui/overlays/agent-launch-options/native-agent-launch-options.ts",
    ],
    [
      "Agent Settings",
      `${APP_PREFIX}-agent-settings`,
      "src/ui/pages/agent-settings/native-agent-settings.ts",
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
    "src/test/ui/overlays/agent-launch-options/agent-config-view.test.ts",
    "src/test/ui/overlays/agent-launch-options/agent-launch-options.behavior.test.ts",
  ]) {
    assert.ok(
      tests.includes(test),
      `${test} should be discoverable from ${APP_PREFIX}-agent-launch-options`,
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
        !item.file.startsWith("src/ui/components/icon-button.tsx") &&
        !item.file.startsWith("src/ui/components/dialog-button.tsx"),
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

it("a mod records source-derived files and test imports", () => {
  const header = index.components.find(
    (item) => item.mod === `${APP_PREFIX}-right-sidebar-header` && item.kind === "control",
  );
  assert.equal(header.file, "src/ui/regions/right-sidebar/native-right-sidebar-header.tsx");
  assert.ok(index.mods[`${APP_PREFIX}-right-sidebar-header`].files.includes(header.file));
  assert.ok(
    index.mods[`${APP_PREFIX}-right-sidebar-header`].tests.includes(
      "src/test/ui/regions/right-sidebar/main.test.ts",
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
      "src/ui/demo/main.ts",
      'import { helper } from "@/ui/demo/helper.js";\nexport function typedMain() { return div().child(helper()); }',
    );
    write("src/ui/demo/helper.ts", 'export function helper() { return "demo-helper"; }');
    write(
      "src/test/ui/demo/main.test.ts",
      'import { typedMain } from "@/ui/demo/main.js"; void typedMain;',
    );
    write(
      "src/build-entries.json",
      JSON.stringify({
        entries: [
          {
            mod: "MOD__HEADER_ID",
            file: "main.js",
            source: "src/ui/demo/main.ts",
          },
        ],
      }),
    );
    const built = await buildIndex(root);
    assert.equal(findEntity(built, "typedMain").file, "src/ui/demo/main.ts");
    assert.deepEqual(built.sourceRelations.imports["src/ui/demo/main.ts"], [
      "src/ui/demo/helper.ts",
    ]);
    assert.ok(
      built.sourceRelations.tests["src/ui/demo/main.ts"].includes("src/test/ui/demo/main.test.ts"),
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
      "src/services/worktrees/worktree-plan.ts",
    ),
  );
  assert.equal(
    index.mods[`${APP_PREFIX}-sidebar-projects`].files.some((file) => file.startsWith("mods/")),
    false,
  );
});

it("a source-only mod indexes its delivered source instead of stale output copies", () => {
  const hit = findEntity(index, "No workspaces found");
  assert.equal(hit.file, "src/ui/regions/left-sidebar/native-sidebar-projects-lists.tsx");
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
      "src/ui/demo/main.ts",
      'import { helper } from "./helper.js";\nimport(`./dynamic-${name}.js`);\nexport function canonicalMain() { return div().child(helper()); }',
    );
    write(
      "src/ui/demo/helper.ts",
      'export function helper() { return div().id("canonical-page"); }',
    );
    write(
      "src/build-entries.json",
      JSON.stringify({
        entries: [
          {
            mod: "MOD__HEADER_ID",
            file: "main.js",
            source: "src/ui/demo/main.ts",
          },
        ],
      }),
    );

    const built = await buildIndex(root);
    assert.equal(findEntity(built, "canonicalMain").file, "src/ui/demo/main.ts");
    assert.equal(findEntity(built, "canonical-page").file, "src/ui/demo/helper.ts");
    assert.ok(built.mods[`${APP_PREFIX}-header`].files.includes("src/ui/demo/main.ts"));
    assert.ok(!built.mods[`${APP_PREFIX}-header`].files.some((file) => file.startsWith("mods/")));
    assert.match(
      built.sourceRelations.unresolved["src/ui/demo/main.ts"].join(" "),
      /dynamic import/,
    );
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
    assert.ok(Object.keys(grouped).every((file) => mod.files.includes(file)));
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
      const owner = page.mod === MOD__CORE_ID ? readCoreRole(page.props) : page.mod;
      assert.ok(owner && modNames.has(owner), `page ${page.node}: unknown mod or role ${owner}`);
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
  const mod = index.mods[`${APP_PREFIX}-agent-launch-options`];
  assert.deepEqual(canonicalModEntry(ROOT, mod), {
    source: "src/ui/overlays/agent-launch-options/native-agent-launch-options.ts",
    output: `mods/${APP_PREFIX}/main.js`,
  });
});

it("a delivered-only New Tab Menu ID has no canonical definition, so exact lookup misses it", () => {
  assert.equal(findEntity(index, "tab-dropdown--popup"), null);
  assert.equal(
    searchIndex(index, "tab-dropdown--popup", 5).some((hit) => hit.file?.startsWith("mods/")),
    false,
  );
});

it("runtime build entries point to existing canonical source owners", () => {
  const { entries } = JSON.parse(readFileSync(join(ROOT, "src/build-entries.json"), "utf8")) as {
    entries: { mod: string; file: string; source: string }[];
  };
  for (const entry of entries)
    assert.ok(
      existsSync(join(ROOT, entry.source)),
      `${entry.mod}/${entry.file} points to missing owner ${entry.source}`,
    );
});

it("a fully expanded runtime id resolves to the control that builds its template", () => {
  const hit = findEntity(index, "agent-settings--agent-enable-switch-claude");
  assert.equal(hit?.file, "src/ui/regions/left-sidebar/agent-list-view.tsx");
  assert.equal(findEntity(index, "agent-settings--no-such-control-claude"), null);
});

it("the sidebar enable switch is indexed as a control through the shared ToggleSwitch", () => {
  const item = index.components.find((entry) => entry.name === "AgentAvailabilitySwitch");
  assert.equal(item?.kind, "control");
  assert.deepEqual(item?.roles, ["switch"]);
  assert.ok(item?.ids.some((id) => id.startsWith("agent-settings--agent-enable-switch-")));
});

function captureOutput(run: () => void): string {
  const lines: string[] = [];
  const log = console.log;
  console.log = (...args: unknown[]) => {
    lines.push(args.join(" "));
  };
  try {
    run();
  } finally {
    console.log = log;
  }
  return lines.join("\n");
}

const LAUNCH_ENTRY = "src/ui/overlays/agent-launch-options/native-agent-launch-options.ts";
const LAUNCH_OUTPUT = `mods/${APP_PREFIX}/main.js`;
const POPUP_BUILDER = "src/ui/overlays/agent-launch-options/agent-config-view.ts";
const POPUP_PARTS = "src/ui/overlays/agent-launch-options/agent-config-view-parts.tsx";
const UI_IDS = "src/config/definitions/ui-ids/agent-launch-options-ids.ts";

it("a shared launch-popup helper links to its native entry through the import chain", () => {
  assert.deepEqual(
    consumerLink(
      index,
      "src/ui/overlays/agent-launch-options/option-toggles.tsx",
      `${APP_PREFIX}-agent-launch-options`,
    ),
    {
      mod: `${APP_PREFIX}-agent-launch-options`,
      output: LAUNCH_OUTPUT,
      basis: "import",
      entry: LAUNCH_ENTRY,
      via: [
        LAUNCH_ENTRY,
        POPUP_BUILDER,
        POPUP_PARTS,
        "src/ui/overlays/agent-launch-options/option-toggles.tsx",
      ],
    },
  );
});

it("a static launch-popup ID names its canonical constant, builder and consuming entry", () => {
  for (const [id, name, builder] of [
    [
      "agent-launch-options--fast-mode-toggle",
      "AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID",
      POPUP_PARTS,
    ],
    [
      "agent-launch-options--launch-agent-button",
      "AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID",
      "src/ui/overlays/agent-launch-options/agent-config-view-shell.tsx",
    ],
  ]) {
    const declared = staticUiId(id);
    assert.equal(declared?.name, name);
    assert.equal(declared.file, UI_IDS);
    const line = readFileSync(`${ROOT}/${declared.file}`, "utf8").split(/\r?\n/)[declared.line - 1];
    assert.ok(line.includes(name), `${name} line ${declared.line} is not its declaration`);
    assert.equal(findEntity(index, id).file, builder);
    assert.equal(
      consumerLink(index, builder, `${APP_PREFIX}-agent-launch-options`).entry,
      LAUNCH_ENTRY,
    );
  }
});

it("a model hover-card ID is a dynamic identity under its prefix, never a guessed static ID", () => {
  const id = "agent-launch-options--model-hover-card-trigger-gpt-5.5";
  const hit = findEntity(index, id);
  assert.equal(hit.type, "dynamic-id");
  assert.equal(hit.prefix.name, "AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX");
  assert.equal(hit.identity, "gpt-5.5");
  assert.equal(staticUiId(id), undefined);
  assert.equal(findEntity(index, "agent-launch-options--model-hover-card-trigger-"), null);
});

it("where names the canonical constant, runtime identity, builder and consumer of a dynamic ID", () => {
  const output = captureOutput(() =>
    cmdWhere(index, { _: ["agent-launch-options--model-hover-card-trigger-gpt-5.5"] }),
  );
  assert.match(
    output,
    /canonical: AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX {2}src\/config\/definitions\/ui-ids\/agent-launch-options-ids\.ts:\d+/,
  );
  assert.match(output, /identity: {2}gpt-5\.5 \(runtime value; not in source\)/);
  assert.match(
    output,
    /source: {2}src\/ui\/overlays\/agent-launch-options\/hover-card-popup\.tsx:\d+ {2}in hoverCardIds/,
  );
  assert.match(
    output,
    new RegExp(
      `consumer: ${APP_PREFIX}-agent-launch-options {2}${LAUNCH_OUTPUT.replace(/[./]/g, "\\$&")} {2}via ${LAUNCH_ENTRY.replace(/[./]/g, "\\$&")} > ${POPUP_BUILDER.replace(/[./]/g, "\\$&")} > src/ui/overlays/agent-launch-options/model-list\\.tsx > src/ui/overlays/agent-launch-options/hover-card-popup\\.tsx`,
    ),
  );
  assert.match(
    output,
    /tests: .*test\/ui\/overlays\/agent-launch-options\/agent-config-view\.test\.ts/,
  );
});

it("where names the consuming entries and tests of a static surface ID", () => {
  const output = captureOutput(() =>
    cmdWhere(index, { _: ["agent-launch-options--fast-mode-toggle"] }),
  );
  assert.match(
    output,
    /canonical: AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID {2}src\/config\/definitions\/ui-ids\/agent-launch-options-ids\.ts:\d+/,
  );
  assert.match(
    output,
    new RegExp(
      `consumer: ${APP_PREFIX}-agent-launch-options {2}${LAUNCH_OUTPUT.replace(/[./]/g, "\\$&")}`,
    ),
  );
  assert.match(
    output,
    new RegExp(`consumer: ${APP_PREFIX}-agent-settings {2}mods/${APP_PREFIX}/main\\.js`),
  );
  assert.match(
    output,
    /tests: .*test\/ui\/overlays\/agent-launch-options\/option-toggles\.test\.ts/,
  );
});

it("where resolves a typed-extension method to the native entry that mounts it", () => {
  const output = captureOutput(() =>
    cmdWhere(index, { _: ["agentConfigViewParts.fastHoverCardIds"] }),
  );
  assert.match(output, new RegExp(`source: {2}${POPUP_PARTS.replace(/[./]/g, "\\$&")}:\\d+`));
  assert.match(
    output,
    new RegExp(
      `consumer: ${APP_PREFIX}-agent-launch-options {2}${LAUNCH_OUTPUT.replace(/[./]/g, "\\$&")}`,
    ),
  );
  assert.doesNotMatch(output, /consumer: unresolved/);
});

it("outline lists a consumed launch-popup helper under its mod with its import route", () => {
  const output = captureOutput(() =>
    cmdOutline(index, { _: [`${APP_PREFIX}-agent-launch-options`] }),
  );
  assert.match(
    output,
    new RegExp(
      `src/ui/overlays/agent-launch-options/option-toggles\\.tsx {2}consumed via ${LAUNCH_ENTRY.replace(/[./]/g, "\\$&")} > ${POPUP_BUILDER.replace(/[./]/g, "\\$&")} > ${POPUP_PARTS.replace(/[./]/g, "\\$&")} > src/ui/overlays/agent-launch-options/option-toggles\\.tsx`,
    ),
  );
});

it("find names the mods that consume a shared launch-popup component", () => {
  const output = captureOutput(() => cmdFind(index, { _: ["fastModeButton"] }));
  assert.match(
    output,
    new RegExp(
      `fastModeButton .*consumed by ${APP_PREFIX}-agent-launch-options, ${APP_PREFIX}-agent-settings`,
    ),
  );
});

it("related tests include the importers of a builder and tests that name its ID", () => {
  const tests = relatedTests(ROOT, POPUP_BUILDER, ["agent-launch-options--fast-mode-toggle"]);
  assert.ok(tests.includes("src/test/ui/overlays/agent-launch-options/agent-config-view.test.ts"));
  assert.ok(
    tests.includes(
      "src/test/ui/overlays/agent-launch-options/agent-launch-options.behavior.test.ts",
    ),
  );
});

it("a source no build entry imports has no consumer, and an imported one names its chain", async () => {
  const root = mkdtempSync(join(tmpdir(), "ui-index-consumers-"));
  const write = (path: string, text: string): void => {
    const file = join(root, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  };
  try {
    for (const dir of ["models", "stores", "storage", "services"])
      mkdirSync(join(root, "src", dir), { recursive: true });
    write(
      "src/build-entries.json",
      JSON.stringify({
        entries: [
          {
            mod: "MOD__HEADER_ID",
            file: "main.js",
            source: "src/ui/demo/main.ts",
          },
        ],
      }),
    );
    write(
      "src/ui/demo/main.ts",
      'import { child } from "./child.js";\nexport function main() { return div().id("demo-main"); }\n',
    );
    write("src/ui/demo/child.ts", "export function child() { return div(); }\n");
    write("src/ui/demo/orphan.ts", "export function orphan() { return div(); }\n");
    const built = await buildIndex(root);
    assert.deepEqual(
      built.consumers["src/ui/demo/child.ts"].map((link) => link.via),
      [["src/ui/demo/main.ts", "src/ui/demo/child.ts"]],
    );
    assert.equal(built.consumers["src/ui/demo/orphan.ts"], undefined);
    const output = captureOutput(() => cmdWhere(built, { _: ["orphan"] }));
    assert.match(output, /consumer: unresolved/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("the shared control helper internals are not screen controls", () => {
  const file = "src/ui/components/icon-button.tsx";
  assert.ok(
    !SHARED_CONTROL_FILES.has(file.replace("icon-button.tsx", "button.tsx")),
    "the helper's own file must not be in the shared control file list",
  );
  const report = audit(index);
  for (const item of report.missingIds)
    assert.ok(!item.file.startsWith(file), `${item.name} is still reported from ${file}`);
  for (const item of report.missingLabels)
    assert.ok(!item.file.startsWith(file), `${item.name} is still reported from ${file}`);
});
