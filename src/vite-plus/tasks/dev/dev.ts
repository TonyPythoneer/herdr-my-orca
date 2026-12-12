import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { realpathSync, watch } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "@/vite-plus/tasks/deploy/build";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const DEBOUNCE_MS = 150;
const WATCHED_EXTENSIONS = new Set([".ts", ".tsx", ".json", ".svg"]);
const IGNORED = [/node_modules\//, /(^|\/)dist\//, /(^|\/)\.vite\//];
const TEST_FILE = /\.test\.tsx?$/;

export function isWatchedPath(path: string): boolean {
  const normalized = path.replace(/\\/g, "/");
  if (IGNORED.some((pattern) => pattern.test(normalized))) return false;
  if (TEST_FILE.test(normalized)) return false;
  return WATCHED_EXTENSIONS.has(extname(normalized));
}

export function createRebuildQueue(
  rebuild: () => Promise<boolean>,
  apply: () => Promise<void>,
  delayMs: number,
): { notify(path: string): void; idle(): Promise<void> } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false,
    pending = false;
  let lastNotifiedAt = 0;
  const idleWaiters: (() => void)[] = [];

  const settle = (): void => {
    if (running || timer !== undefined || pending) return;
    for (const resolve of idleWaiters.splice(0)) resolve();
  };

  const schedule = (delay: number): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      void run();
    }, delay);
    settle();
  };

  const run = async (): Promise<void> => {
    timer = undefined;
    running = true;
    let rebuilt = false;
    try {
      rebuilt = await rebuild();
    } catch (error) {
      console.error(error);
    }
    if (rebuilt) {
      try {
        await apply();
        console.log(JSON.stringify({ event: "applied", ms: Date.now() - lastNotifiedAt }));
      } catch (error) {
        console.error(error);
      }
    }
    running = false;
    if (pending) {
      pending = false;
      schedule(delayMs);
    }
    settle();
  };

  return {
    notify(_path: string): void {
      lastNotifiedAt = Date.now();
      if (running) {
        pending = true;
        return;
      }
      schedule(delayMs);
    },
    async idle(): Promise<void> {
      if (!running && timer === undefined && !pending) return;
      await new Promise<void>((resolve) => idleWaiters.push(resolve));
    },
  };
}

function applyDebug(): void {
  const result = spawnSync(
    "vpx",
    [
      "--tsconfig",
      "tsconfig.layout.json",
      "src/vite-plus/tasks/deploy/apply.ts",
      "--profile",
      "debug",
    ],
    { cwd: root, stdio: "inherit", env: process.env },
  );
  if (result.error) throw result.error;
  assert.equal(result.status, 0, "vpx apply --profile debug failed");
}

async function main(): Promise<void> {
  const startedAt = Date.now();
  await build("debug");
  applyDebug();
  console.log(JSON.stringify({ event: "applied", ms: Date.now() - startedAt }));
  const queue = createRebuildQueue(
    async () => {
      try {
        await build("debug");
        return true;
      } catch (error) {
        console.error(error);
        return false;
      }
    },
    async () => applyDebug(),
    DEBOUNCE_MS,
  );
  watch(join(root, "src"), { recursive: true }, (_event, file) => {
    if (file && isWatchedPath(file)) queue.notify(file);
  });
  console.log(JSON.stringify({ event: "watching", path: "src" }));
}

function isDirectEntry(): boolean {
  const invoked = process.argv[1];
  return (
    invoked !== undefined && realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url))
  );
}

if (isDirectEntry()) await main();
