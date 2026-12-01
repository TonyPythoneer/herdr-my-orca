import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import {
  selectInstallFiles,
  walk,
  writeAndVerifyDelivery,
} from "../../src/tooling/pack-delivery.ts";

const previewOutput = "tools/vite-plus-pilot/dist/preview/launch.json";
const discoveryOutput = "tools/vite-plus-pilot/dist/discovery/index.json";
const launchMain = "mods/orca-agent-launch-options/main.js";
const launchHelper = "mods/orca-agent-launch-options/helper.js";
const launchTest = "mods/orca-agent-launch-options/main.test.js";
const settingsMod = "mods/orca-agent-settings/mod.json";

const deliveredTracked = [launchMain, launchTest, settingsMod, "settings.json"];
const deliveredManifest = [launchMain, launchHelper];
const deliveredSelection = [launchHelper, launchMain, settingsMod, "settings.json"];

function snapshotTree(root: string): Record<string, string> {
  return Object.fromEntries(
    walk(root).map((path) => [relative(root, path), readFileSync(path, "utf8")]),
  );
}

function writeTree(root: string, files: Record<string, string>): void {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
}

describe("development output isolation", () => {
  let sandbox: string;

  beforeEach(() => {
    sandbox = mkdtempSync(join(tmpdir(), "dev-output-isolation-"));
  });

  afterEach(() => {
    rmSync(sandbox, { recursive: true, force: true });
  });

  it("selects only the mod-delivered and top-level config paths", () => {
    const selection = selectInstallFiles(deliveredTracked, deliveredManifest, () => true);
    expect(selection).toEqual(deliveredSelection);
  });

  it("keeps preview and discovery output out of the selection even when it exists on disk", () => {
    const selection = selectInstallFiles(deliveredTracked, deliveredManifest, () => true);
    expect(selection).toEqual(deliveredSelection);
    expect(selection).not.toContain(previewOutput);
    expect(selection).not.toContain(discoveryOutput);
  });

  it("writes only the selected inventory into the delivery output and leaves live config untouched", () => {
    const root = join(sandbox, "repo");
    const outputDir = join(sandbox, "delivery");
    const liveConfig = { "settings.json": '{"live":true}\n' };
    writeTree(root, {
      [launchMain]: "globalThis.launchOptions = true;\n",
      [launchHelper]: "globalThis.launchHelper = true;\n",
      [launchTest]: "globalThis.launchTest = true;\n",
      [settingsMod]: "{}\n",
      [previewOutput]: "{}\n",
      [discoveryOutput]: "{}\n",
      ...liveConfig,
    });
    const before = snapshotTree(root);
    const exists = (path: string) => existsSync(join(root, path));
    const selection = selectInstallFiles(deliveredTracked, deliveredManifest, exists);

    writeAndVerifyDelivery(selection, new Map(), { rootDir: root, outputDir });

    const delivered = walk(outputDir)
      .map((path) => relative(outputDir, path))
      .sort();
    expect(delivered).toEqual(selection);
    expect(delivered).not.toContain(previewOutput);
    expect(delivered).not.toContain(discoveryOutput);
    expect(existsSync(join(outputDir, previewOutput))).toBe(false);
    expect(existsSync(join(outputDir, discoveryOutput))).toBe(false);
    expect(snapshotTree(root)).toEqual(before);
    expect(readFileSync(join(root, "settings.json"), "utf8")).toBe(liveConfig["settings.json"]);
  });
});
