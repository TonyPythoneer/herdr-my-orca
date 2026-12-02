import { APP_PREFIX } from "../../../config/definitions/app.js";
import assert from "node:assert/strict";
import { TASKS_FILE } from "../../../../src/config/definitions/tasks-storage.js";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  TASK__CLAUDE_PING_ARGV,
  TASK__NEW_TASK_NAME,
  TASK__NEW_TASK_TIME_OF_DAY,
  TASK__WRITE_ATTEMPT_COUNT,
} from "../../../../src/config/system-settings/task-policy.js";
import {
  CHANGED_WHILE_EDITING,
  CHANGED_WHILE_SAVING,
  SHARED,
  addDefaultTask,
  defaultTasks,
  editorFeedback,
  hasNoFiveHourLimit,
  removeTask,
  requestTaskRun,
  saveTaskMutation,
  saveTasksText,
  serializeTasks,
  toggleTask,
  type TaskConfig,
} from "../../../../src/services/tasks/tasks.js";

const env = vi.hoisted(() => ({
  shared: new Map<string, unknown>(),
  files: new Map<string, string>(),
  runs: [] as string[],
  writes: 0,
  runFails: false,
  beforeWrite: undefined as undefined | ((path: string) => void),
}));

vi.mock("herdr", () => ({
  appHome: () => "/home",
  readTextFile: async (path: string) => {
    const text = env.files.get(path);
    if (text === undefined) throw new Error("missing file");
    return text;
  },
  writeTextFile: async (path: string, text: string, expected: string | null) => {
    env.writes += 1;
    env.beforeWrite?.(path);
    const current = env.files.get(path) ?? null;
    if (expected !== null && current !== expected) throw new Error("changed on disk");
    env.files.set(path, text);
  },
  shared: (key: string) => env.shared.get(key),
  setShared: (key: string, value: unknown) => {
    env.shared.set(key, value);
  },
  run: (command: string) => {
    env.runs.push(command);
    if (env.runFails) throw new Error("scan unavailable");
  },
}));

const PATH = `/home/${TASKS_FILE}`;

function seed(config: TaskConfig = defaultTasks()): string {
  const text = serializeTasks(config);
  env.files.set(PATH, text);
  env.shared.set(SHARED.text, text);
  return text;
}

function renamed(name: string): string {
  const config = defaultTasks();
  return serializeTasks({ ...config, tasks: config.tasks.map((task) => ({ ...task, name })) });
}

function nameOf(text: string | undefined): string[] {
  return JSON.parse(text ?? "{}").tasks.map((task: { name: string }) => task.name);
}

beforeEach(() => {
  env.shared.clear();
  env.files.clear();
  env.runs.length = 0;
  env.writes = 0;
  env.runFails = false;
  env.beforeWrite = undefined;
});

test("a scan failure after a committed mutation keeps the save and applies the toggle exactly once", async () => {
  seed();
  env.runFails = true;
  const outcome = await saveTaskMutation((config) => toggleTask(config, "claude-reset-ping"));
  assert.equal(outcome.status, "saved");
  assert.equal(env.writes, 1);
  const stored = JSON.parse(env.files.get(PATH) ?? "{}").tasks;
  assert.equal(
    stored.find((task: { id: string }) => task.id === "claude-reset-ping").enabled,
    false,
  );
});

test("a scan failure after an editor save still reports the save as saved", async () => {
  seed();
  env.runFails = true;
  const outcome = await saveTasksText(JSON.stringify({ version: 1, tasks: [] }));
  assert.deepEqual(outcome, { status: "saved" });
  assert.deepEqual(JSON.parse(env.files.get(PATH) ?? "{}").tasks, []);
});

test("saves are refused while tasks.json is not loaded, so the file on disk is never replaced", async () => {
  env.files.set(PATH, renamed("user tasks"));
  const before = env.files.get(PATH);
  const mutation = await saveTaskMutation((config) => config);
  const editor = await saveTasksText(JSON.stringify({ version: 1, tasks: [] }));
  assert.equal(mutation.status, "invalid");
  assert.equal(editor.status, "invalid");
  assert.equal(env.writes, 0);
  assert.equal(env.files.get(PATH), before);
});

test("a mutation is written, shared, and followed by one scan", async () => {
  seed();
  const outcome = await saveTaskMutation((config) => ({ ...config, tasks: [] }));
  assert.equal(outcome.status, "saved");
  assert.deepEqual(outcome.status === "saved" ? outcome.config.tasks : null, []);
  assert.deepEqual(JSON.parse(env.files.get(PATH) ?? "{}").tasks, []);
  assert.deepEqual(env.runs, [`${APP_PREFIX}-bottom-navigation.tasks-scan`]);
  assert.equal(env.writes, 1);
});

test("a concurrent change is merged by retrying the mutation on the fresh file", async () => {
  seed();
  let changed = false;
  env.beforeWrite = (path) => {
    if (changed) return;
    changed = true;
    env.files.set(path, renamed("from another writer"));
  };
  const outcome = await saveTaskMutation((config) => ({
    ...config,
    tasks: config.tasks.map((task) => ({ ...task, enabled: true })),
  }));
  assert.equal(outcome.status, "saved");
  assert.equal(env.writes, 2);
  const stored = JSON.parse(env.files.get(PATH) ?? "{}").tasks;
  assert.ok(stored.every((task: { enabled: boolean }) => task.enabled === true));
  assert.deepEqual(nameOf(env.files.get(PATH)), nameOf(renamed("from another writer")));
});

test("when every attempt conflicts the save is reported as a conflict and nothing is scanned", async () => {
  seed();
  let attempt = 0;
  env.beforeWrite = (path) => {
    attempt += 1;
    env.files.set(path, renamed(`writer ${attempt}`));
  };
  const outcome = await saveTaskMutation((config) => config);
  assert.deepEqual(outcome, { status: "conflict", error: CHANGED_WHILE_SAVING });
  assert.equal(env.writes, TASK__WRITE_ATTEMPT_COUNT);
  assert.deepEqual(env.runs, []);
});

test("an unparseable shared text is rejected before any write", async () => {
  env.shared.set(SHARED.text, "{ not json");
  const outcome = await saveTaskMutation((config) => config);
  assert.equal(outcome.status, "invalid");
  assert.equal(env.writes, 0);
});

test("a mutation that throws is rejected with its message and writes nothing", async () => {
  seed();
  const outcome = await saveTaskMutation(() => {
    throw new Error("bad edit");
  });
  assert.deepEqual(outcome, { status: "invalid", error: "bad edit" });
  assert.equal(env.writes, 0);
});

test("the editor save writes the given text with a trailing newline and never retries", async () => {
  seed();
  const outcome = await saveTasksText(JSON.stringify({ version: 1, tasks: [] }));
  assert.deepEqual(outcome, { status: "saved" });
  assert.equal(env.files.get(PATH)?.endsWith("\n"), true);
  assert.deepEqual(env.runs, [`${APP_PREFIX}-bottom-navigation.tasks-scan`]);
});

test("an editor save that loses a concurrent change reports the editor conflict message", async () => {
  seed();
  env.beforeWrite = (path) => {
    env.files.set(path, renamed("elsewhere"));
  };
  const outcome = await saveTasksText(JSON.stringify({ version: 1, tasks: [] }));
  assert.deepEqual(outcome, { status: "conflict", error: CHANGED_WHILE_EDITING });
  assert.equal(env.writes, 1);
  assert.deepEqual(env.runs, []);
});

test("an invalid editor text is rejected without writing", async () => {
  seed();
  const outcome = await saveTasksText("[");
  assert.equal(outcome.status, "invalid");
  assert.equal(env.writes, 0);
});

test("toggle, remove, add and run-now operate on the task identities", () => {
  const config = defaultTasks();
  const first = config.tasks[0];
  assert.equal(toggleTask(config, first.id).tasks[0].enabled, !first.enabled);
  assert.equal(
    removeTask(config, first.id).tasks.some((task) => task.id === first.id),
    false,
  );
  const added = addDefaultTask(config, 36 * 36);
  const created = added.tasks[added.tasks.length - 1];
  assert.equal(created.id, "task-100");
  assert.equal(created.name, TASK__NEW_TASK_NAME);
  assert.equal(created.enabled, false);
  assert.deepEqual(created.trigger, { type: "daily", time: TASK__NEW_TASK_TIME_OF_DAY });
  assert.deepEqual(created.argv, [...TASK__CLAUDE_PING_ARGV]);
  requestTaskRun(first.id, 1234);
  assert.deepEqual(env.shared.get(SHARED.request), { id: first.id, at: 1234 });
  assert.deepEqual(env.runs, [`${APP_PREFIX}-bottom-navigation.tasks-scan`]);
});

test("only a reset task on a plan without a metered 5h window has no 5h limit", () => {
  const reset = defaultTasks().tasks[0];
  assert.equal(
    hasNoFiveHourLimit(reset, { claude: { h5: null, wk: null, metered5h: false } }),
    true,
  );
  assert.equal(
    hasNoFiveHourLimit(reset, { claude: { h5: null, wk: null, metered5h: true } }),
    false,
  );
  assert.equal(hasNoFiveHourLimit(reset, {}), false);
  const daily = {
    ...reset,
    trigger: { type: "daily", time: "09:00", window: "h5", provider: "claude" },
  };
  assert.equal(
    hasNoFiveHourLimit(daily, { claude: { h5: null, wk: null, metered5h: false } }),
    false,
  );
});

test("editor feedback marks a save as saved and carries failure messages without marking saved", () => {
  assert.deepEqual(editorFeedback({ status: "saved" }), { saved: true, error: "" });
  assert.deepEqual(editorFeedback({ status: "invalid", error: "bad" }), {
    saved: false,
    error: "bad",
  });
});
