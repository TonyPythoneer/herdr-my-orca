import type { AsyncContext } from "gpui-kit";
import { appHome, checking, exec, home, notify, readTextFile, writeTextFile } from "herdr";
import { sharedStateFor } from "@/app/stores/shared-state";
import { nextCommand } from "@/app/apis/native/herdr/core-routing";
import {
  RESET_SCRIPT,
  SHARED as TASK_KEYS,
  defaultTasks,
  isDue,
  nextRunAt,
  parseResets,
  parseTasks,
  queuedTaskId,
  recordRun,
  runTask,
  serializeTasks,
  type ResetSnapshot,
  type Task,
  type TaskConfig,
} from "@/app/services/tasks/tasks";
import {
  BOTTOM_NAVIGATION__USAGE_CHECK_TIMEOUT_MS,
  BOTTOM_NAVIGATION__TICK_INTERVAL_MS,
} from "@/settings/system-settings/bottom-navigation-policy";
import { TASKS_FILE } from "@/settings/definitions/tasks-storage";
import { TASK__USAGE_RESET_CHECK_MAX_AGE_MS } from "@/settings/system-settings/task-policy";

const FILE = `${appHome()}/${TASKS_FILE}`;
const SHELL = "sh";
const SCAN_COMMAND = "tasks-scan";
const NOT_STARTED_NOTE = "Could not start.";
const NOT_STARTED_CODE = -1;
const WARNING_LEVEL = "warning";

type RunRecord = ReturnType<typeof recordRun>;
type TaskSnapshot = { last: RunRecord | null; running: boolean; nextAt: number | null };
type RunnerState = {
  text: string | undefined;
  config: TaskConfig | null;
  error: string;
  resets: Partial<ResetSnapshot>;
  checkedAt: number;
  busy: boolean;
  runs: Map<string, RunRecord>;
  running: Set<string>;
};
type AgentConfigFile = {
  catalog?: { codex?: { models?: ArrayLike<{ id?: unknown }> | null } | null } | null;
} | null;
type Thrown = { message?: unknown } | null | undefined;

function publish(key: string, value: unknown): void {
  const state = sharedStateFor(key);
  if (JSON.stringify(state.get()) !== JSON.stringify(value)) state.set(value);
}

async function codexModel(): Promise<string | null> {
  try {
    const saved = JSON.parse(
      (await readTextFile(`${appHome()}/agent-config.json`)) ?? "{}",
    ) as AgentConfigFile;
    const models = saved?.catalog?.codex?.models ?? [];
    const id = models[models.length - 1]?.id;
    if (typeof id === "string" && id) return id;
  } catch {}
  return null;
}

async function load(state: RunnerState): Promise<void> {
  const text = await readTextFile(FILE);
  if (text === null) {
    const seed = defaultTasks({ codexModel: await codexModel() });
    const seeded = serializeTasks(seed);
    await writeTextFile(FILE, seeded, null);
    adopt(state, seeded, seed, "");
    return;
  }
  if (text === state.text) return;
  const parsed = parseTasks(text);
  adopt(state, text, parsed.config, parsed.error ?? "");
}

function adopt(state: RunnerState, text: string, config: TaskConfig | null, error: string): void {
  state.text = text;
  state.config = config;
  state.error = error;
  publish(TASK_KEYS.text, text);
  publish(TASK_KEYS.config, config);
  publish(TASK_KEYS.error, error);
}

async function checkUsageResets(state: RunnerState): Promise<void> {
  state.checkedAt = Date.now();
  try {
    const { stdout } = await exec(SHELL, ["-c", RESET_SCRIPT], {
      timeout: BOTTOM_NAVIGATION__USAGE_CHECK_TIMEOUT_MS,
    });
    state.resets = parseResets(stdout);
    publish(TASK_KEYS.resets, state.resets);
  } catch {}
}

function snapshot(state: RunnerState, now: number): Record<string, TaskSnapshot> {
  const out: Record<string, TaskSnapshot> = {};
  for (const task of state.config?.tasks ?? []) {
    const last = state.runs.get(task.id) ?? null;
    out[task.id] = {
      last,
      running: state.running.has(task.id),
      nextAt:
        task.enabled !== false ? nextRunAt({ ...task, last }, { now, resets: state.resets }) : null,
    };
  }
  return out;
}

function publishState(state: RunnerState, now = Date.now()): void {
  publish(TASK_KEYS.state, snapshot(state, now));
}

async function fire(state: RunnerState, task: Task): Promise<void> {
  state.running.add(task.id);
  publishState(state);
  let last: RunRecord;
  try {
    last = recordRun(
      { last: state.runs.get(task.id) ?? null },
      await runTask(exec, task, { cwd: (task.cwd || home()) as string }),
    );
  } finally {
    state.running.delete(task.id);
  }
  state.runs.set(task.id, last);

  state.checkedAt = 0;
  publishState(state);
  if (last.code !== 0) {
    notify({
      title: `${task.name} failed`,
      body:
        last.code === NOT_STARTED_CODE
          ? last.note || NOT_STARTED_NOTE
          : `Exit ${last.code}${last.note ? ` · ${last.note}` : ""}`,
      level: WARNING_LEVEL,
    });
  }
}

async function serveRunRequest(state: RunnerState): Promise<void> {
  const id = queuedTaskId();
  if (id === null) return;
  if (!state.config) {
    sharedStateFor(TASK_KEYS.request).set(null);
    notify({ title: "Queued task could not run", body: state.error || id, level: WARNING_LEVEL });
    return;
  }
  sharedStateFor(TASK_KEYS.request).set(null);
  const asked = state.config.tasks.find((task) => task.id === id);
  if (asked) await fire(state, asked);
  else notify({ title: "Queued task no longer exists", body: id, level: WARNING_LEVEL });
}

async function runDueTasks(state: RunnerState, now: number): Promise<void> {
  for (const task of state.config?.tasks ?? []) {
    const last = state.runs.get(task.id) ?? null;
    if (
      task.enabled !== false &&
      !state.running.has(task.id) &&
      isDue({ ...task, last }, { now, resets: state.resets })
    ) {
      await fire(state, task);
    }
  }
}

async function runCycle(state: RunnerState): Promise<void> {
  await load(state);
  if (Date.now() - state.checkedAt > TASK__USAGE_RESET_CHECK_MAX_AGE_MS)
    await checkUsageResets(state);
  publish(TASK_KEYS.error, state.error || "");
  const now = Date.now();
  await serveRunRequest(state);
  await runDueTasks(state, now);
  publishState(state);
}

export function startTaskRunner(cx: AsyncContext): () => void {
  if (checking()) return () => {};
  let active = true;

  const state: RunnerState = {
    text: undefined,
    config: null,
    error: "",
    resets: {},
    checkedAt: 0,
    busy: false,
    runs: new Map(),
    running: new Set(),
  };

  const tick = (tickCx: AsyncContext): void => {
    if (!active || state.busy) return;
    state.busy = true;
    tickCx.spawn(async () => {
      try {
        await runCycle(state);
      } catch (error: unknown) {
        publish(TASK_KEYS.error, String((error as Thrown)?.message ?? error));
      } finally {
        state.busy = false;
      }
    });
  };

  const timer = cx.timer.every(BOTTOM_NAVIGATION__TICK_INTERVAL_MS, (timerCx) => tick(timerCx));

  cx.spawn(async (jobCx) => {
    while (active) {
      const command = await nextCommand();
      if (!active) return;
      if (command === SCAN_COMMAND) tick(jobCx);
    }
  });
  tick(cx);
  return () => {
    active = false;
    timer.cancel();
  };
}
