import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, it, vi } from "vite-plus/test";
import {
  PRODUCT_ASSET__CHECK_SVG,
  PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG,
} from "../../config/definitions/product-assets.js";
import type { BuildEntry } from "../../vite-plus/tasks/deploy/build-manifests.ts";
import {
  deliverVerified,
  productStaticAssets,
} from "../../vite-plus/tasks/deploy/pack-delivery.ts";
import { staticAssetSources } from "../../vite-plus/tasks/deploy/static-assets.ts";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const cleanups: (() => void)[] = [];

afterEach(() => {
  vi.doUnmock("../../config/definitions/app.js");
  vi.resetModules();
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function tempRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "pack-delivery-"));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => relative(dir, join(item.parentPath, item.name)).split("\\").join("/"))
    .sort();
}

function entry(output: string): BuildEntry {
  return {
    source: "src/demo.ts",
    mod: "MOD__HEADER_ID",
    file: output.slice(output.indexOf("/", "mods/".length) + 1),
    output,
    packName: output.replace(/\.js$/, ""),
  };
}

it("maps the source assets to the configured product prefix and delivers every product asset", async () => {
  const outputs = [...productStaticAssets(staticAssetSources(ROOT)).keys()];
  expect(outputs).toContain(PRODUCT_ASSET__CHECK_SVG);
  expect(outputs).toContain(PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG);
});

it("maps the same source assets to a different static prefix", async () => {
  vi.resetModules();
  vi.doMock("../../config/definitions/app.js", () => ({ APP_NAME: "Brain", APP_PREFIX: "brain" }));
  const { productStaticAssets } = await import("../../vite-plus/tasks/deploy/pack-delivery.ts");
  const { staticAssetSources } = await import("../../vite-plus/tasks/deploy/static-assets.ts");
  const outputs = [...productStaticAssets(staticAssetSources(ROOT)).keys()];
  expect(outputs).toContain("mods/brain-assets/check.svg");
  expect(outputs).toContain("mods/brain-assets/chevron-left--header.svg");
  expect(outputs.filter((path) => path.includes("orca"))).toEqual([]);
});

it("delivers exactly the verified inventory and keeps the prior delivery when verification fails", async () => {
  const root = tempRoot();
  const paths = {
    typedDir: join(root, "typed"),
    candidateDir: join(root, "candidate"),
    outputDir: join(root, "dist"),
  };
  mkdirSync(join(paths.typedDir, "mods/demo"), { recursive: true });
  writeFileSync(join(paths.typedDir, "mods/demo/main.js"), "export const candidate = 1;\n");
  const inputs = {
    entries: [entry("mods/demo/main.js")],
    assets: new Map<string, string>(),
    generated: new Map([["mods/demo/mod.json", Buffer.from("{}\n")]]),
  };

  const installed = await deliverVerified(inputs, paths, async (candidate, _entries, files) => {
    expect(listFiles(candidate)).toEqual(files);
  });
  expect(installed).toEqual(["mods/demo/main.js", "mods/demo/mod.json"]);
  const prior = readFileSync(join(paths.outputDir, "mods/demo/main.js"), "utf8");

  writeFileSync(join(paths.typedDir, "mods/demo/main.js"), "export const broken = ;\n");
  await expect(
    deliverVerified(inputs, paths, async () => {
      throw new Error("candidate rejected");
    }),
  ).rejects.toThrow("candidate rejected");
  expect(readFileSync(join(paths.outputDir, "mods/demo/main.js"), "utf8")).toBe(prior);
  expect(existsSync(paths.candidateDir)).toBe(false);
  expect(existsSync(`${paths.candidateDir}.staging`)).toBe(false);
});

it("rejects output paths that collide case-insensitively before writing anything", async () => {
  const root = tempRoot();
  const paths = {
    typedDir: join(root, "typed"),
    candidateDir: join(root, "candidate"),
    outputDir: join(root, "dist"),
  };
  await expect(
    deliverVerified(
      {
        entries: [entry("mods/demo/main.js")],
        assets: new Map([["mods/demo/MAIN.js", join(root, "source.js")]]),
        generated: new Map(),
      },
      paths,
      async () => {},
    ),
  ).rejects.toThrow(/delivery output collision/);
  expect(existsSync(paths.candidateDir)).toBe(false);
});

it("rejects a symlinked static asset instead of delivering its target", async () => {
  const root = tempRoot();
  const paths = {
    typedDir: join(root, "typed"),
    candidateDir: join(root, "candidate"),
    outputDir: join(root, "dist"),
  };
  writeFileSync(join(root, "target.svg"), "<svg></svg>\n");
  symlinkSync(join(root, "target.svg"), join(root, "link.svg"));
  await expect(
    deliverVerified(
      {
        entries: [],
        assets: new Map([["mods/demo/link.svg", join(root, "link.svg")]]),
        generated: new Map(),
      },
      paths,
      async () => {},
    ),
  ).rejects.toThrow("not a regular file: mods/demo/link.svg");
  expect(existsSync(paths.outputDir)).toBe(false);
  expect(existsSync(paths.candidateDir)).toBe(false);
});
