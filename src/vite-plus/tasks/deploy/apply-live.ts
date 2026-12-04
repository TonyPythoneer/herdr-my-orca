import { spawnSync } from "node:child_process";
import { constants, realpathSync } from "node:fs";
import {
  copyFile,
  cp,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  stat,
} from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { APP_PREFIX } from "../../../config/definitions/app.js";
import { modManifestFiles } from "../../config/mod-manifests.js";
import { loadBuildEntries } from "./build-manifests.js";
import { installInventory } from "./pack-delivery.js";
import { staticAssetSources } from "./static-assets.js";
import { staticConfigFiles } from "./static-config.js";

const root = fileURLToPath(new URL("../../../../", import.meta.url));

const PRESERVED_MOD_FILES = new Set(["jsconfig.json", "gpui-kit.d.ts"]);

const USER_EDITABLE = new Set(["settings.json", "keys.json", "programs.json"]);

const FORCE_REPLACED = new Set(["keys.json", "programs.json"]);

export type ApplyPlan = {
  copies: string[];

  deletes: string[];

  retiredMods: string[];

  preserved: string[];
};

function emptyIfMissing(error: NodeJS.ErrnoException): [] {
  if (error.code !== "ENOENT") throw error;
  return [];
}

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true }).catch(
    emptyIfMissing,
  );
  return entries

    .filter((entry) => entry.isFile() && entry.name !== ".DS_Store")
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)));
}

async function sameFile(a: string, b: string): Promise<boolean> {
  const [sa, sb] = await Promise.all([stat(a), stat(b).catch(() => undefined)]);
  if (!sb || sa.size !== sb.size || sa.mode !== sb.mode) return false;
  const [ba, bb] = await Promise.all([readFile(a), readFile(b)]);
  return ba.equals(bb);
}

async function ownedModNames(dir: string): Promise<string[]> {
  const entries = await readdir(join(dir, "mods"), { withFileTypes: true }).catch(emptyIfMissing);
  return entries
    .filter(
      (entry) =>
        entry.isDirectory() &&
        (entry.name === APP_PREFIX || entry.name.startsWith(`${APP_PREFIX}-`)),
    )
    .map((entry) => entry.name);
}

async function assertNoSymlinkedFolders(home: string, paths: readonly string[]): Promise<void> {
  const folders = new Set<string>();
  for (const path of paths) {
    for (let dir = dirname(path); dir !== "."; dir = dirname(dir)) folders.add(dir);
  }
  for (const dir of folders) {
    const entry = await lstat(join(home, dir)).catch(emptyIfMissing);
    if (!Array.isArray(entry) && entry.isSymbolicLink()) {
      throw new Error(`${join(home, dir)} is a symlink; replace it with a folder`);
    }
  }
}

export async function assertDistInventory(
  dist: string,
  expected: readonly string[],
): Promise<void> {
  const actual = new Set(await walk(dist));
  const wanted = new Set(expected);
  const missing = expected.filter((path) => !actual.has(path));
  const extra = [...actual].filter((path) => !wanted.has(path));
  if (missing.length + extra.length > 0) {
    throw new Error(
      `dist does not match the deploy inventory; run vp run deploy\n` +
        missing.map((path) => `missing ${path}\n`).join("") +
        extra.map((path) => `extra   ${path}\n`).join(""),
    );
  }
}

export async function planApply(dist: string, home: string, force: boolean): Promise<ApplyPlan> {
  const delivered = (await walk(dist)).sort();
  const copies: string[] = [];
  const preserved: string[] = [];
  for (const path of delivered) {
    if (await sameFile(join(dist, path), join(home, path))) continue;
    const exists = await stat(join(home, path)).catch(() => undefined);
    const keep = exists && USER_EDITABLE.has(path) && !(force && FORCE_REPLACED.has(path));
    (keep ? preserved : copies).push(path);
  }
  await assertNoSymlinkedFolders(home, copies);
  if (!force) return { copies, deletes: [], retiredMods: [], preserved };
  const removals = await forceRemovals(dist, home, new Set(delivered));

  await assertNoSymlinkedFolders(home, [
    ...removals.deletes,
    ...removals.retiredMods.map((mod) => join("mods", mod, "_")),
  ]);
  return { copies, preserved, ...removals };
}

async function forceRemovals(
  dist: string,
  home: string,
  deliveredSet: Set<string>,
): Promise<Pick<ApplyPlan, "deletes" | "retiredMods">> {
  const distMods = new Set(await ownedModNames(dist));
  const liveMods = await ownedModNames(home);
  const deletes: string[] = [];
  for (const mod of liveMods.filter((name) => distMods.has(name))) {
    for (const file of await walk(join(home, "mods", mod))) {
      const path = join("mods", mod, file);
      if (!deliveredSet.has(path) && !PRESERVED_MOD_FILES.has(file)) deletes.push(path);
    }
  }
  for (const file of await walk(join(home, "layouts"))) {
    const path = join("layouts", file);
    if (file.startsWith(`${APP_PREFIX}.`) && !deliveredSet.has(path)) deletes.push(path);
  }
  const retiredMods = liveMods.filter((name) => !distMods.has(name)).sort();
  return { deletes: deletes.sort(), retiredMods };
}

export async function executeApply(dist: string, home: string, plan: ApplyPlan): Promise<void> {
  for (const path of plan.deletes) await rm(join(home, path), { force: true });
  for (const mod of plan.retiredMods) await rm(join(home, "mods", mod), { recursive: true });
  for (const path of plan.copies) {
    const target = join(home, path);
    const temp = `${target}.apply-live-tmp`;
    await mkdir(dirname(target), { recursive: true });

    try {
      await copyFile(join(dist, path), temp, constants.COPYFILE_EXCL);
      await rename(temp, target);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") await rm(temp, { force: true });
      throw error;
    }
  }
  for (const path of plan.copies) {
    if (!(await sameFile(join(dist, path), join(home, path)))) {
      throw new Error(`verify failed: ${path} differs from dist`);
    }
  }
}

async function ownedEntries(home: string, dir: string, owns: (name: string) => boolean) {
  const entries = await readdir(join(home, dir), { withFileTypes: true }).catch(emptyIfMissing);
  const owned = entries.filter((entry) => owns(entry.name));
  const linked = owned.find((entry) => entry.isSymbolicLink());
  if (linked) throw new Error(`${join(home, dir, linked.name)} is a symlink; remove it by hand`);
  return owned;
}

export async function planDelete(home: string): Promise<ApplyPlan> {
  const mods = await ownedEntries(
    home,
    "mods",
    (name) => name === APP_PREFIX || name.startsWith(`${APP_PREFIX}-`),
  );
  const layouts = await ownedEntries(home, "layouts", (name) => name.startsWith(`${APP_PREFIX}.`));
  const themes = await ownedEntries(
    home,
    "themes",
    (name) => name.startsWith(`${APP_PREFIX}-`) && name.endsWith(".json"),
  );
  const retiredMods = mods.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const deletes = [
    ...layouts.filter((entry) => entry.isFile()).map((entry) => join("layouts", entry.name)),
    ...themes.filter((entry) => entry.isFile()).map((entry) => join("themes", entry.name)),
  ];
  await assertNoSymlinkedFolders(home, [
    ...deletes,
    ...retiredMods.map((mod) => join("mods", mod, "_")),
  ]);
  return { copies: [], deletes: deletes.sort(), retiredMods: retiredMods.sort(), preserved: [] };
}

export type HostStatus = { ok: boolean; output: string };

const UNREADABLE = Symbol("unreadable");

function layoutIn(json: string): unknown {
  try {
    return (JSON.parse(json) as { layout?: unknown } | null)?.layout;
  } catch {
    return UNREADABLE;
  }
}

export async function deleteBlockers(home: string, status: HostStatus): Promise<string[]> {
  const blockers: string[] = [];
  const shared = await readFile(join(home, "shared.json"), "utf8").catch(emptyIfMissing);
  const saved = typeof shared === "string" ? layoutIn(shared) : undefined;
  if (saved === APP_PREFIX) blockers.push(`shared.json selects layout "${APP_PREFIX}"`);
  if (saved === UNREADABLE) blockers.push("shared.json is not valid JSON");
  const running = status.ok ? layoutIn(status.output) : UNREADABLE;
  if (running === APP_PREFIX) {
    blockers.push(`the running window shows layout "${APP_PREFIX}"`);
  } else if (typeof running !== "string" || !running.trim())
    blockers.push("could not verify the running window layout");
  return blockers;
}

function printPlan(plan: ApplyPlan): void {
  for (const mod of plan.retiredMods) console.log(`delete mods/${mod}/`);
  for (const path of plan.deletes) console.log(`delete ${path}`);
  for (const path of plan.copies) console.log(`copy   ${path}`);
  for (const path of plan.preserved) console.log(`keep   ${path} (differs from dist; user-edited)`);
}

async function runDelete(home: string, dryRun: boolean): Promise<number> {
  const plan = await planDelete(home);
  console.log(`apply-live --delete ${home}`);
  printPlan(plan);
  const blockers = await deleteBlockers(home, herdrApp(["status"], home));
  for (const blocker of blockers) console.error(`BLOCKED ${blocker}`);
  if (blockers.length > 0) console.error("live unchanged: resolve each blocker, then retry");
  if (blockers.length > 0 || dryRun) return blockers.length > 0 ? 1 : 0;
  await executeApply("", home, plan);
  console.log(JSON.stringify({ deleted: plan.deletes.length + plan.retiredMods.length }));
  return 0;
}

function herdrApp(args: string[], home: string): HostStatus {
  const result = spawnSync("herdr-app", args, {
    encoding: "utf8",
    env: { ...process.env, HERDR_APP_HOME: home },
  });
  if (result.error) return { ok: false, output: result.error.message };

  if (result.status === 0) return { ok: true, output: result.stdout.trim() };
  return { ok: false, output: `${result.stdout}${result.stderr}`.trim() };
}

async function checkDistMods(dist: string, home: string): Promise<string[]> {
  const scratch = await mkdtemp(join(tmpdir(), "apply-live-check-"));
  try {
    await cp(join(dist, "mods"), join(scratch, "mods"), { recursive: true });
    const failed: string[] = [];
    for (const mod of await ownedModNames(scratch)) {
      if (!(await stat(join(scratch, "mods", mod, "main.js")).catch(() => undefined))) continue;
      const check = herdrApp(["check", join(scratch, "mods", mod)], home);
      if (!check.ok) {
        failed.push(mod);
        console.error(`check FAILED ${mod}\n${check.output}`);
      }
    }
    return failed;
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

async function main(argv: string[]): Promise<number> {
  const force = argv.includes("--force");
  const dist = join(root, "dist");
  const home = process.env.HERDR_APP_HOME || join(homedir(), ".config/herdr-app");

  if (argv.includes("--delete")) {
    if (force) throw new Error("--delete cannot be combined with --force");
    return runDelete(home, argv.includes("--dry-run"));
  }
  if (!(await stat(join(home, "mods")).catch(() => undefined))) {
    throw new Error(`${home} has no mods/; set HERDR_APP_HOME to an installed Herdr home`);
  }
  await assertDistInventory(
    dist,
    installInventory({
      entries: loadBuildEntries(root),
      assets: staticAssetSources(root),
      generated: new Map([...staticConfigFiles(), ...modManifestFiles()]),
    }),
  );
  const plan = await planApply(dist, home, force);

  console.log(
    `apply-live ${force ? "--force" : ""} ${dist} → ${home} (applies dist as built; run vp run deploy first for current source)`,
  );
  printPlan(plan);
  if (argv.includes("--dry-run")) return 0;

  const failed = await checkDistMods(dist, home);
  if (failed.length > 0) {
    console.error(`live unchanged: ${failed.length} mod check(s) failed`);
    return 1;
  }
  await executeApply(dist, home, plan);

  const status = herdrApp(["status"], home);
  console.log(status.ok ? status.output : `herdr-app status UNCHECKED: ${status.output}`);
  console.log(
    JSON.stringify({
      force,
      copied: plan.copies.length,
      deleted: plan.deletes.length + plan.retiredMods.length,
      preserved: plan.preserved.length,
    }),
  );
  return 0;
}

const invoked = process.argv[1];
if (invoked && realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = await main(process.argv.slice(2));
}
