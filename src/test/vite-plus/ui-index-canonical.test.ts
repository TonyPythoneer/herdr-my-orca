import { readCoreRole } from "@/settings/definitions/core-mod-roles";
import { MOD__CORE_ID } from "@/settings/definitions/mod-ids";
import { APP_PREFIX } from "@/settings/definitions/app";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildIndex,
  canonicalModEntry,
  findEntity,
  outline,
  searchIndex,
} from "@/vite-plus/tasks/discovery/ui-index";
import { loadSourceEntries } from "@/vite-plus/tasks/deploy/build-manifests";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const index = await buildIndex(ROOT);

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
    source: "src/app/overlays/agent-launch-options/AgentLaunchOptions.herdr",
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
  for (const entry of loadSourceEntries(ROOT))
    assert.ok(
      existsSync(join(ROOT, entry.source)),
      `${entry.mod}/${entry.file} points to missing owner ${entry.source}`,
    );
});

it("a fully expanded runtime id resolves to the control that builds its template", () => {
  const hit = findEntity(index, "agent-settings--agent-enable-switch-claude");
  assert.equal(hit?.file, "src/app/components/left-sidebar/AgentAvailabilitySwitch.herdr");
  assert.equal(findEntity(index, "agent-settings--no-such-control-claude"), null);
});

it("the sidebar enable switch is indexed as a control through the shared OSwitch", () => {
  const item = index.components.find(
    (entry) =>
      entry.file === "src/app/components/left-sidebar/AgentAvailabilitySwitch.herdr" &&
      entry.kind === "control",
  );
  assert.equal(item?.kind, "control");
  assert.deepEqual(item?.roles, ["switch"]);
  assert.ok(item?.ids.some((id) => id.startsWith("agent-settings--agent-enable-switch-")));
});
