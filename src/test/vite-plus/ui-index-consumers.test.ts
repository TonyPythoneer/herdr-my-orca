import { APP_PREFIX } from "@/settings/definitions/app";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildIndex,
  consumerLink,
  findEntity,
  relatedTests,
  staticUiId,
} from "@/vite-plus/tasks/discovery/ui-index";
import { cmdFind, cmdOutline, cmdWhere } from "@/vite-plus/tasks/discovery/ui";
import { writeRoleTable } from "@/test/support/build-entries-fixture";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const index = await buildIndex(ROOT);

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

const LAUNCH_ENTRY = "src/app/overlays/agent-launch-options/AgentLaunchOptions.herdr";
const LAUNCH_OUTPUT = `mods/${APP_PREFIX}/main.js`;
const POPUP_BUILDER = "src/app/overlays/agent-launch-options/agent-config-view.ts";
const POPUP_PARTS = "src/app/overlays/agent-launch-options/agent-config-view-parts.ts";
const UI_IDS = "src/settings/definitions/ui-ids/agent-launch-options-ids.ts";

it("a shared launch-popup helper links to its native entry through the import chain", () => {
  assert.deepEqual(
    consumerLink(
      index,
      "src/app/overlays/agent-launch-options/FastModeButton.herdr",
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
        "src/app/overlays/agent-launch-options/FastModeToggle.herdr",
        "src/app/overlays/agent-launch-options/FastModeButton.herdr",
      ],
    },
  );
});

it("a static launch-popup ID names its canonical constant, builder and consuming entry", () => {
  for (const [id, name, builder] of [
    [
      "agent-launch-options--fast-mode-toggle",
      "AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID",
      "src/app/overlays/agent-launch-options/FastModeToggle.herdr",
    ],
    [
      "agent-launch-options--launch-agent-button",
      "AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID",
      "src/app/overlays/agent-launch-options/SettingsLaunchActions.herdr",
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
    /canonical: AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX {2}src\/settings\/definitions\/ui-ids\/agent-launch-options-ids\.ts:\d+/,
  );
  assert.match(output, /identity: {2}gpt-5\.5 \(runtime value; not in source\)/);
  assert.match(
    output,
    /source: {2}src\/app\/overlays\/agent-launch-options\/hover-card-popup\.ts:\d+ {2}in hoverCardIds/,
  );
  assert.match(
    output,
    new RegExp(
      `consumer: ${APP_PREFIX}-agent-launch-options {2}${LAUNCH_OUTPUT.replace(/[./]/g, "\\$&")} {2}via ${LAUNCH_ENTRY.replace(/[./]/g, "\\$&")} > ${POPUP_BUILDER.replace(/[./]/g, "\\$&")} > ${POPUP_PARTS.replace(/[./]/g, "\\$&")} > src/app/overlays/agent-launch-options/hover-card-popup\\.ts`,
    ),
  );
  assert.match(
    output,
    /tests: .*test\/app\/overlays\/agent-launch-options\/agent-config-view\.test\.ts/,
  );
});

it("where names the consuming entries and tests of a static surface ID", () => {
  const output = captureOutput(() =>
    cmdWhere(index, { _: ["agent-launch-options--fast-mode-toggle"] }),
  );
  assert.match(
    output,
    /canonical: AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID {2}src\/settings\/definitions\/ui-ids\/agent-launch-options-ids\.ts:\d+/,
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
    /tests: .*test\/app\/overlays\/agent-launch-options\/option-toggles\.test\.ts/,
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
      `src/app/overlays/agent-launch-options/FastModeButton\\.herdr {2}consumed via ${LAUNCH_ENTRY.replace(/[./]/g, "\\$&")} > ${POPUP_BUILDER.replace(/[./]/g, "\\$&")} > ${POPUP_PARTS.replace(/[./]/g, "\\$&")} > src/app/overlays/agent-launch-options/FastModeToggle\\.herdr > src/app/overlays/agent-launch-options/FastModeButton\\.herdr`,
    ),
  );
});

it("find names the mods that consume a shared launch-popup component", () => {
  const output = captureOutput(() => cmdFind(index, { _: ["FastModeButton"] }));
  assert.match(
    output,
    new RegExp(
      `FastModeButton\\.herdr:\\d+ .*consumed by ${APP_PREFIX}-agent-settings, ${APP_PREFIX}-agent-launch-options`,
    ),
  );
});

it("related tests include the importers of a builder and tests that name its ID", () => {
  const tests = relatedTests(ROOT, POPUP_BUILDER, ["agent-launch-options--fast-mode-toggle"]);
  assert.ok(tests.includes("src/test/app/overlays/agent-launch-options/agent-config-view.test.ts"));
  assert.ok(
    tests.includes(
      "src/test/app/overlays/agent-launch-options/agent-launch-options.behavior.test.ts",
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
    writeRoleTable(root, [{ mod: "MOD__HEADER_ID", source: "src/app/demo/main.ts" }]);
    write(
      "src/app/demo/main.ts",
      'import { child } from "./child.js";\nexport function main() { return div().id("demo-main"); }\n',
    );
    write("src/app/demo/child.ts", "export function child() { return div(); }\n");
    write("src/app/demo/orphan.ts", "export function orphan() { return div(); }\n");
    const built = await buildIndex(root);
    assert.deepEqual(
      built.consumers["src/app/demo/child.ts"].map((link) => link.via),
      [["src/app/demo/main.ts", "src/app/demo/child.ts"]],
    );
    assert.equal(built.consumers["src/app/demo/orphan.ts"], undefined);
    const output = captureOutput(() => cmdWhere(built, { _: ["orphan"] }));
    assert.match(output, /consumer: unresolved/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
