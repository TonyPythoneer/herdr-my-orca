import type { AsyncContext, Task } from "gpui-kit";
import { readTextFile, watchFolder, writeTextFile, type FolderWatch } from "herdr";
import { recordConsoleError } from "@/devtools/services/console-capture";

export const BRIDGE_FOLDER = "orca-devtools-bridge";
export const DEVTOOLS_HOME_SUFFIX = "-devtools";
export const DEVTOOLS_OUTPUT_FOLDER = "/tmp/herdr-app";

export const bridgeFolder = (mainHome: string): string =>
  `${DEVTOOLS_OUTPUT_FOLDER}/${BRIDGE_FOLDER}${mainHome.replaceAll("/", "-")}`;
export const BRIDGE_TICK_MS = 1000;
export const BRIDGE_ALIVE_MS = 3000;
export const BRIDGE_STALE_MS = 5000;
export const BRIDGE_START_GRACE_MS = 30000;
export const SNAPSHOT_THROTTLE_MS = 300;
export const ACTION_HISTORY = 50;
export const BRIDGE_EVENT_LIMIT = 512;

export type BridgeAction = Readonly<{ seq: number; name: string; args: readonly unknown[] }>;

export type BridgeTask = { cancel(): void };

const contexts = new Map<object, AsyncContext>();
const pending: (() => void)[] = [];
const armed = new Map<AsyncContext, Set<() => void>>();

export function addBridgeContext(owner: object, cx: AsyncContext): void {
  contexts.set(owner, cx);
  for (const arm of pending.splice(0)) arm();
}

export function removeBridgeContext(owner: object): void {
  const cx = contexts.get(owner);
  contexts.delete(owner);
  if (!cx) return;
  const rearms = armed.get(cx);
  armed.delete(cx);
  for (const rearm of rearms ?? []) rearm();
}

function liveContext(): AsyncContext | undefined {
  return contexts.values().next().value;
}

export function bridgeAfter(ms: number, run: () => void): BridgeTask {
  let cancelled = false;
  let task: Task | undefined;
  let release = (): void => undefined;
  const arm = (): void => {
    const cx = liveContext();
    if (!cx) {
      pending.push(arm);
      return;
    }
    const rearm = (): void => {
      task?.cancel();
      if (!cancelled) arm();
    };
    const tasks = armed.get(cx) ?? new Set<() => void>();
    tasks.add(rearm);
    armed.set(cx, tasks);
    release = () => tasks.delete(rearm);
    task = cx.timer.after(
      ms,
      () => {
        release();
        if (!cancelled) run();
      },
      { owner: null },
    );
  };
  arm();
  return {
    cancel() {
      cancelled = true;
      release();
      task?.cancel();
    },
  };
}

export function bridgeEvery(ms: number, run: () => void): BridgeTask {
  let cancelled = false;
  let current: BridgeTask | undefined;
  const arm = (): void => {
    current = bridgeAfter(ms, () => {
      if (cancelled) return;
      try {
        run();
      } catch (error) {
        reportError("Orca DevTools bridge tick")(error);
      } finally {
        if (!cancelled) arm();
      }
    });
  };
  arm();
  return {
    cancel() {
      cancelled = true;
      current?.cancel();
    },
  };
}

export function reportError(label: string): (error: unknown) => void {
  return (error) => recordConsoleError(label, error);
}

export function fieldOf(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && key in value
    ? Reflect.get(value, key)
    : undefined;
}

export function timestampOf(value: unknown): number {
  const at = fieldOf(value, "at");
  return typeof at === "number" ? at : 0;
}

export async function readJson(path: string): Promise<unknown> {
  const text = await readTextFile(path).catch(() => null);
  if (text === null) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function jsonWriter(path: string): (build: () => unknown) => Promise<void> {
  let expected: string | null | undefined;
  let queue: Promise<void> = Promise.resolve();
  let latestBuild: (() => unknown) | undefined;
  let scheduled = false;
  return (build) => {
    latestBuild = build;
    if (scheduled) return queue;
    scheduled = true;
    const write = queue.then(async () => {
      scheduled = false;
      const next = latestBuild;
      latestBuild = undefined;
      if (!next) return;
      const text = `${JSON.stringify(next())}\n`;
      expected ??= await readTextFile(path);
      if (text === expected) return;
      try {
        await writeTextFile(path, text, expected);
        expected = text;
      } catch (error) {
        expected = undefined;
        throw error;
      }
    });
    queue = write.catch(() => undefined);
    return write;
  };
}

function isBridgeAction(value: unknown): value is BridgeAction {
  return (
    typeof fieldOf(value, "seq") === "number" &&
    typeof fieldOf(value, "name") === "string" &&
    Array.isArray(fieldOf(value, "args"))
  );
}

export function actionsOf(value: unknown): BridgeAction[] {
  return Array.isArray(value) ? value.filter(isBridgeAction) : [];
}

export function highestSeq(actions: readonly BridgeAction[]): number {
  return actions.reduce((highest, action) => Math.max(highest, action.seq), 0);
}

export function watchFolderLoop(folder: string, onChange: () => Promise<void>): { cancel(): void } {
  let cancelled = false;
  let watch: FolderWatch | undefined;
  const wait = (ms: number) => new Promise<void>((resolve) => bridgeAfter(ms, resolve));
  void (async () => {
    while (!cancelled) {
      try {
        const current = watchFolder(folder);
        watch = current;
        const settled = await Promise.race([
          current.then(
            () => true,
            () => false,
          ),
          wait(BRIDGE_STALE_MS).then(() => false),
        ]);
        if (!settled) current.cancel();
        if (!cancelled) await onChange();
      } catch (error) {
        reportError("Orca DevTools bridge")(error);
        if (!cancelled) await wait(BRIDGE_TICK_MS);
      }
    }
  })();
  return {
    cancel() {
      cancelled = true;
      watch?.cancel();
    },
  };
}
