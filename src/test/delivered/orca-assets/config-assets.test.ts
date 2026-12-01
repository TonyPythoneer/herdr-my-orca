import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { SPINNER__PERIOD_MS } from "../../../../src/config/ui-settings/primitives/ui-settings.ts";

it("visual assets have one canonical config path and a consumer manifest", () => {
  const root = new URL("../../../../", import.meta.url);
  const asset = "mods/orca-assets/refresh-cw.svg";
  assert.match(readFileSync(new URL(asset, root), "utf8"), /<svg\b/);
  for (const [mod, file] of [
    ["orca-files", "main.js"],
    ["orca-bottom-status-bar", "main.js"],
    ["orca-agent-settings", "page-view.js"],
  ]) {
    const source = readFileSync(new URL("mods/" + mod + "/" + file, root), "utf8");
    assert.ok(source.includes(asset), mod);
    if (mod !== "orca-agent-settings") {
      assert.ok(source.includes('from "./ui-settings.js"'), mod);
      const local = readFileSync(new URL("mods/" + mod + "/ui-settings.js", root), "utf8");
      assert.match(local, /const SPINNER__PERIOD_MS = (?:1000|1e3);/);
      assert.match(local, /export \{ SPINNER__PERIOD_MS \}/);
      assert.doesNotMatch(local, /\/\*|\/\//);
    }
  }
  assert.equal(SPINNER__PERIOD_MS, 1000);
  const manifest = JSON.parse(
    readFileSync(new URL("mods/orca-assets/resources.json", root), "utf8"),
  );
  assert.deepEqual(manifest[asset], [
    "orca-agent-settings",
    "orca-assets",
    "orca-files",
    "orca-bottom-status-bar",
  ]);
  const chevron = "mods/orca-assets/chevron-right--orca-agent-settings.svg";
  assert.deepEqual(manifest[chevron], [
    "orca-agent-settings",
    "orca-changes",
    "orca-files",
    "orca-sidebar-projects",
    "orca-status-ports",
    "orca-new-tab-menu",
  ]);
  for (const [mod, file] of [
    ["orca-agent-settings", "agent-settings-assets.js"],
    ["orca-changes", "orca-changes-assets.js"],
    ["orca-files", "main.js"],
    ["orca-sidebar-projects", "main.js"],
    ["orca-sidebar-projects", "workspace-card.js"],
    ["orca-status-ports", "main.js"],
    ["orca-new-tab-menu", "main.js"],
  ]) {
    const source = readFileSync(new URL(`mods/${mod}/${file}`, root), "utf8");
    const assetFile = {
      "orca-new-tab-menu/main.js": "new-tab-menu-assets.js",
      "orca-sidebar-projects/main.js": "sidebar-projects-assets.js",
      "orca-sidebar-projects/workspace-card.js": "sidebar-projects-assets.js",
    }[`${mod}/${file}`];
    const assetSource = assetFile
      ? readFileSync(new URL(`mods/${mod}/${assetFile}`, root), "utf8")
      : source;
    if (assetFile) assert.ok(source.includes(`from "./${assetFile}"`), `${mod}/${file}`);
    assert.ok(assetSource.includes(chevron), `${mod}/${file}`);
    assert.doesNotMatch(source, /from ["']\.\/config\/definitions\/orca-assets\.js["']/);
  }
  for (const duplicate of ["mods/orca-assets/chevron-right--orca-changes.svg"]) {
    assert.equal(existsSync(new URL(duplicate, root)), false);
  }
  assert.ok(existsSync(new URL("mods/orca-assets/chevron-right--orca-files.svg", root)));
  assert.deepEqual(manifest["mods/orca-assets/chevron-right--orca-files.svg"], [
    "orca-sidebar-projects",
  ]);
  assert.ok(
    readFileSync(new URL("mods/orca-sidebar-projects/cards.js", root), "utf8").includes(
      "mods/orca-assets/chevron-right--orca-files.svg",
    ),
  );
  assert.deepEqual(manifest["mods/orca-assets/folder-plus--orca-files.svg"], [
    "orca-files",
    "orca-welcome-page",
  ]);
  assert.equal(existsSync(new URL("mods/orca-assets/folder-plus--orca-landing.svg", root)), false);
  assert.ok(existsSync(new URL("mods/orca-assets/LICENSE-LUCIDE", root)));
  const attribution = readFileSync(new URL("mods/orca-assets/LUCIDE-ASSETS.txt", root), "utf8");
  assert.match(attribution, /folder-plus--orca-files\.svg \| folder-plus/);
  assert.doesNotMatch(attribution, /folder-plus--orca-welcome-page\.svg/);
  const welcomeAssets = readFileSync(
    new URL("mods/orca-welcome-page/welcome-page-assets.js", root),
    "utf8",
  );
  assert.ok(welcomeAssets.includes("mods/orca-assets/folder-plus--orca-files.svg"));
  const workspaceCard = readFileSync(
    new URL("mods/orca-sidebar-projects/workspace-card.js", root),
    "utf8",
  );
  assert.ok(workspaceCard.includes('from "./sidebar-projects-assets.js"'));
  const workspaceCardAssets = readFileSync(
    new URL("mods/orca-sidebar-projects/workspace-card-assets.js", root),
    "utf8",
  );
  assert.doesNotMatch(workspaceCardAssets, /SHARED_ASSET_PATHS/);
  assert.equal(existsSync(new URL("mods/orca-assets/ui-settings.js", root)), false);
  const walk = (dir) =>
    readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap((entry) => {
      const path = `${dir}/${entry.name}`;
      return entry.isDirectory() ? walk(path) : [path];
    });
  const visual = walk("mods").filter((path) => /\.(svg|png|jpe?g|webp|gif|ico|avif)$/i.test(path));
  assert.deepEqual(
    visual.filter((path) => !path.startsWith("mods/orca-assets/")),
    [],
  );
  assert.deepEqual(Object.keys(manifest).sort(), visual.sort());
  for (const [path, consumers] of Object.entries(manifest)) {
    assert.ok(existsSync(new URL(path, root)), path);
    assert.ok(consumers.length > 0, path);
  }
});
