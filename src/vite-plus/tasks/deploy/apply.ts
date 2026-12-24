import { spawnSync } from "node:child_process";
import { constants, realpathSync } from "node:fs";
import { copyFile, lstat, mkdir, readFile, readdir, rename, rm, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { APP_PREFIX } from "@/settings/definitions/app";
import { profileFromArgs } from "@/vite-plus/config/build-profile";
import { modManifestFiles } from "@/vite-plus/config/mod-manifests";
import { loadBuildEntries } from "@/vite-plus/tasks/deploy/build-manifests";
import { entryChunks } from "@/vite-plus/tasks/deploy/entry-chunks";
import { installInventory } from "@/vite-plus/tasks/deploy/pack-delivery";
import { staticAssetSources } from "@/vite-plus/tasks/deploy/static-assets";
import { staticConfigFiles } from "@/vite-plus/tasks/deploy/static-config";
import { verifyProfileArtifact } from "@/vite-plus/tasks/deploy/verify-profile";

const root = fileURLToPath(new URL("../../../../", import.meta.url));

const PRESERVED_MOD_FILES = new Set(["jsconfig.json", "gpui-kit.d.ts"]);

const USER_EDITABLE = new Set(["settings.json", "keys.json", "programs.json"]);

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

async function assertNoSymlinkedFiles(home: string, paths: readonly string[]): Promise<void> {
  for (const path of paths) {
    const entry = await lstat(join(home, path)).catch(emptyIfMissing);
    if (!Array.isArray(entry) && entry.isSymbolicLink()) {
      throw new Error(`${join(home, path)} is a symlink; replace it with a file`);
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
      `dist does not match the build inventory; run bun run build\n` +
        missing.map((path) => `missing ${path}\n`).join("") +
        extra.map((path) => `extra   ${path}\n`).join(""),
    );
  }
}

export async function planApply(
  dist: string,
  home: string,
  entryOutputs: ReadonlySet<string>,
): Promise<ApplyPlan> {
  const delivered = (await walk(dist)).sort();
  await assertNoSymlinkedFiles(
    home,
    delivered.filter((path) => !USER_EDITABLE.has(path)),
  );
  const copies: string[] = [];
  const preserved: string[] = [];
  for (const path of delivered) {
    if (await sameFile(join(dist, path), join(home, path))) continue;
    const exists = await stat(join(home, path)).catch(() => undefined);
    const keep = exists && USER_EDITABLE.has(path);
    (keep ? preserved : copies).push(path);
  }
  const orderedCopies = [
    ...copies.filter((path) => !entryOutputs.has(path)).sort(),
    ...copies.filter((path) => entryOutputs.has(path)).sort(),
  ];
  await assertNoSymlinkedFolders(home, orderedCopies);
  const removals = await staleOwnedFiles(dist, home, new Set(delivered));

  await assertNoSymlinkedFolders(home, [
    ...removals.deletes,
    ...removals.retiredMods.map((mod) => join("mods", mod, "_")),
  ]);
  return { copies: orderedCopies, preserved, ...removals };
}

async function staleOwnedFiles(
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
  for (const path of plan.copies) {
    const target = join(home, path);
    const temp = `${target}.apply-tmp`;
    await mkdir(dirname(target), { recursive: true });

    try {
      await copyFile(join(dist, path), temp, constants.COPYFILE_EXCL);
      await rename(temp, target);
    } catch (error) {
      const code = error instanceof Error && "code" in error ? error.code : undefined;
      if (code !== "EEXIST") await rm(temp, { force: true });
      throw error;
    }
  }
  for (const path of plan.copies) {
    if (!(await sameFile(join(dist, path), join(home, path)))) {
      throw new Error(`verify failed: ${path} differs from dist`);
    }
  }
  const delivered = new Set(plan.copies.map((path) => path.toLowerCase()));
  for (const path of plan.deletes) {
    if (delivered.has(path.toLowerCase())) continue;
    await rm(join(home, path), { force: true });
  }
  for (const mod of plan.retiredMods) await rm(join(home, "mods", mod), { recursive: true });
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
    const value: unknown = JSON.parse(json);
    return typeof value === "object" && value !== null && "layout" in value
      ? value.layout
      : undefined;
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
  console.log(`remove-live ${home}`);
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

export async function main(argv: string[]): Promise<number> {
  try {
    const deleteMode = argv.includes("--delete");
    const dryRun = argv.includes("--dry-run");
    const profile = profileFromArgs(
      argv.filter((arg) => arg !== "--delete" && arg !== "--dry-run"),
    );
    const base = profile === "production" ? ".vite" : `.vite/${profile}`;
    const dist = profile === "production" ? join(root, "dist") : join(root, base, "dist");
    const home = process.env.HERDR_APP_HOME || join(homedir(), ".config/herdr-app");

    if (deleteMode) return await runDelete(home, dryRun);
    if (!(await stat(join(home, "mods")).catch(() => undefined))) {
      throw new Error(`${home} has no mods/; set HERDR_APP_HOME to an installed Herdr home`);
    }
    const entries = loadBuildEntries(root);
    await assertDistInventory(
      dist,
      installInventory({
        entries,
        chunks: entryChunks(dist, entries),
        assets: staticAssetSources(root),
        generated: new Map([...staticConfigFiles(), ...modManifestFiles(profile)]),
      }),
    );
    verifyProfileArtifact(dist, profile, entries);
    const plan = await planApply(dist, home, new Set(entries.map(({ output }) => output)));

    console.log(`apply ${dist} → ${home}`);
    printPlan(plan);
    if (dryRun) return 0;
    await executeApply(dist, home, plan);

    console.log(
      JSON.stringify({
        profile,
        copied: plan.copies.length,
        deleted: plan.deletes.length + plan.retiredMods.length,
        preserved: plan.preserved.length,
      }),
    );
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

const invoked = process.argv[1];
if (invoked && realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = await main(process.argv.slice(2));
}
