import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const modDir = "mods/orca-agent-settings";
const entry = `${modDir}/main.js`;
const outDir = join(root, "spike/dist/agent-settings");
const evidencePath = join(root, "spike/evidence/agent-settings.json");
const HOST_EXTERNALS = new Set(["gpui-kit", "gpui-base", "herdr"]);

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const specifiersOf = (source) =>
  [
    ...source.matchAll(
      /\bfrom\s*["']([^"']+)["']|\bimport\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g,
    ),
  ].map((m) => m[1] ?? m[2] ?? m[3]);
const listFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entryDirent) => {
    const full = join(dir, entryDirent.name);
    return entryDirent.isDirectory() ? listFiles(full) : [full];
  });

const inputClosure = new Map();
const visit = (file) => {
  if (inputClosure.has(file)) return;
  const source = readFileSync(join(root, file), "utf8");
  inputClosure.set(file, sha256(source));
  for (const spec of specifiersOf(source)) {
    if (spec.startsWith(".")) visit(relative(root, resolve(dirname(join(root, file)), spec)));
  }
};
visit(entry);
const escapesModDir = [...inputClosure.keys()].filter((file) => !file.startsWith(`${modDir}/`));

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const pack = spawnSync(
  join(root, "node_modules/.bin/vp"),
  [
    "pack",
    entry,
    "--no-config",
    "--format",
    "esm",
    "--out-dir",
    outDir,
    "--no-dts",
    "--no-minify",
    "--clean",
  ],
  { cwd: root, encoding: "utf8" },
);
const packOutput = `${pack.stdout}${pack.stderr}`.replace(/\x1b\[[0-9;]*m/g, "");
const unresolved = [...packOutput.matchAll(/Could not resolve '([^']+)'/g)].map((m) => m[1]);
const unexpectedUnresolved = [...new Set(unresolved)].filter((name) => !HOST_EXTERNALS.has(name));
const missingExports = [...packOutput.matchAll(/"([^"]+)" is not exported by "([^"]+)"/g)].map(
  (m) => `${m[1]} from ${m[2]}`,
);

const artifacts = listFiles(outDir)
  .filter((file) => statSync(file).isFile())
  .map((file) => {
    const data = readFileSync(file);
    return { path: relative(root, file), bytes: data.length, sha256: sha256(data) };
  });

const bundleSpecifiers = [];
const bundleExports = [];
const assetRefs = new Set();
const aliasPairs = [];
for (const artifact of artifacts) {
  const text = readFileSync(join(root, artifact.path), "utf8");
  bundleSpecifiers.push(...specifiersOf(text));
  for (const m of text.matchAll(/export\s*\{([^}]*)\}/g))
    bundleExports.push(
      ...m[1]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    );
  for (const m of text.matchAll(/"(mods\/[^"]+)"/g)) assetRefs.add(m[1]);
  for (const m of text.matchAll(/"(mods\/[^"]+)":\s*"(mods\/[^"]+)"/g))
    aliasPairs.push([m[1], m[2]]);
}
const importKinds = {
  internal: [...new Set(bundleSpecifiers.filter((s) => s.startsWith(".")))],
  hostExternal: [...new Set(bundleSpecifiers.filter((s) => HOST_EXTERNALS.has(s)))],
  otherBare: [
    ...new Set(bundleSpecifiers.filter((s) => !s.startsWith(".") && !HOST_EXTERNALS.has(s))),
  ],
};

const assetAnalysis = {
  sharedStaticAsset: [],
  ownModAsset: [],
  aliasKeysWithoutFile: [],
  unresolved: [],
};
for (const ref of assetRefs) {
  const exists = existsSync(join(root, ref));
  const owner = ref.split("/")[1];
  const isAliasKey = aliasPairs.some(([key]) => key === ref);
  if (exists && owner === "orca-assets") assetAnalysis.sharedStaticAsset.push(ref);
  else if (exists) assetAnalysis.ownModAsset.push(ref);
  else if (isAliasKey) assetAnalysis.aliasKeysWithoutFile.push(ref);
  else assetAnalysis.unresolved.push(ref);
}
const brokenAliasTargets = aliasPairs
  .filter(([, target]) => !existsSync(join(root, target)))
  .map(([key, target]) => `${key} -> ${target}`);

const verdict = {
  packSucceeded: pack.status === 0,
  onlyHostExternalsUnresolved: unexpectedUnresolved.length === 0,
  noMissingExports: missingExports.length === 0,
  inputClosureStaysInModDir: escapesModDir.length === 0,
  noOtherBareImports: importKinds.otherBare.length === 0,
  noUnresolvedAssetRefs: assetAnalysis.unresolved.length === 0,
  aliasTargetsExist: brokenAliasTargets.length === 0,
};
const evidence = {
  revision: git("rev-parse", "HEAD"),
  uncommittedInputs: git(
    "status",
    "--porcelain",
    "--",
    modDir,
    "spike",
    ":!spike/evidence",
    ":!spike/dist",
  )
    .split("\n")
    .filter(Boolean),
  entry,
  vitePlusVersion: JSON.parse(
    readFileSync(join(root, "node_modules/vite-plus/package.json"), "utf8"),
  ).version,
  packExitStatus: pack.status,
  unresolvedImports: [...new Set(unresolved)],
  missingExports,
  inputClosure: Object.fromEntries(inputClosure),
  artifacts,
  imports: importKinds,
  exports: bundleExports,
  assets: { ...assetAnalysis, aliasPairCount: aliasPairs.length, brokenAliasTargets },
  verdict,
  notVerified: [
    "native host loading",
    "live Herdr rendering",
    "runtime behavior of the packed bundle",
  ],
};
mkdirSync(dirname(evidencePath), { recursive: true });
writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`);
console.log(JSON.stringify(verdict, null, 2));
const failed = Object.entries(verdict)
  .filter(([, ok]) => !ok)
  .map(([name]) => name);
if (failed.length > 0) {
  console.error(`verification failed: ${failed.join(", ")}`);
  process.exit(1);
}
