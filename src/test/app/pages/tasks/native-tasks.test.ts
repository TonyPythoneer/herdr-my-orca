import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  agentConfigRuntime,
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import Tasks from "@/app/pages/tasks/Tasks.herdr";
import TaskCard from "@/app/pages/tasks/TaskCard.herdr";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import { SHARED, type Task } from "@/app/services/tasks/tasks";
import {
  TASKS__DELETE_TASK_BUTTON_ID_PREFIX,
  TASKS__RUN_TASK_BUTTON_ID_PREFIX,
  TASKS__TASK_ITEM_ID_PREFIX,
  TASKS__TOGGLE_TASK_ENABLED_SWITCH_ID_PREFIX,
} from "@/settings/definitions/ui-ids/tasks-ids";

const herdr = vi.hoisted(() => ({
  store: new Map<string, unknown>(),
  palette: {
    background: "#010101",
    surface: "#020202",
    border: "#030303",
    dim: "#040404",
    muted: "#050505",
    foreground: "#060606",
    hover: "#070707",
    accent: "#080808",
    input: "#090909",
    done: "#0a0a0a",
    blocked: "#0b0b0b",
    raised: "#0c0c0c",
    accent_foreground: "#0d0d0d",
  },
}));

vi.mock("@/test/stubs/herdr.ts", () => ({
  appHome: () => "/home/app",
  readTextFile: async () => null,
  writeTextFile: async () => null,
  run: () => null,
  setShared: (key: string, value: unknown) => {
    herdr.store.set(key, value);
  },
  shared: (key: string) => herdr.store.get(key) ?? null,
  layout: () => null,
  settings: () => ({}),
  theme: () => herdr.palette,
}));

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };
type Theme = Parameters<Tasks["taskCard"]>[1];

const THEME: Theme = {
  background: "#101010",
  surface: "#202020",
  border: "#303030",
  dim: "#404040",
  muted: "#505050",
  foreground: "#606060",
  hover: "#707070",
  accent: "#808080",
  input: "#909090",
  done: "#a0a0a0",
  blocked: "#b0b0b0",
  raised: "#c0c0c0",
  accent_foreground: "#d0d0d0",
};

function taskNamed(id: string, name = id, overrides: Partial<Task> = {}): Task {
  return {
    id,
    name,
    argv: ["claude"],
    agent: "claude",
    trigger: { type: "daily", time: "09:00" },
    enabled: true,
    ...overrides,
  };
}

function isRec(value: unknown): value is Rec {
  return typeof value === "object" && value !== null && "n" in value && "c" in value;
}

function nodesOf(value: unknown, out: Rec[] = []): Rec[] {
  if (Array.isArray(value)) value.forEach((item) => nodesOf(item, out));
  else if (isRec(value)) {
    out.push(value);
    for (const [, args] of value.c) nodesOf(args, out);
  }
  return out;
}

function idsOf(root: Rec): string[] {
  return nodesOf(root).flatMap((node) =>
    node.c.flatMap(([call, args]) =>
      call === "id" && typeof args[0] === "string" ? [args[0]] : [],
    ),
  );
}

function renderRows(list: Task[]): Rec[] {
  const tasks = new Tasks();
  const rows = list
    .map((task) => TaskCard({ item: tasks.taskCardItem(task) }))
    .map((row) => (row as unknown as { __node: Rec }).__node);
  for (const row of rows) assert.deepEqual(duplicateRecordedIds(row), []);
  return rows;
}

function cardOf(rows: Rec[], id: string): Rec {
  const card = rows.find((row) => idsOf(row)[0] === `${TASKS__TASK_ITEM_ID_PREFIX}${id}`);
  assert.ok(card, `card for ${id} is rendered`);
  return card;
}

function idsFor(rows: Rec[], id: string): string[] {
  return idsOf(cardOf(rows, id)).sort();
}

function expectedIds(id: string, enabled = true): string[] {
  return [
    `${TASKS__TASK_ITEM_ID_PREFIX}${id}`,
    `${TASKS__RUN_TASK_BUTTON_ID_PREFIX}${id}`,
    `${TASKS__DELETE_TASK_BUTTON_ID_PREFIX}${id}`,
    ...(enabled ? [`${TASKS__TOGGLE_TASK_ENABLED_SWITCH_ID_PREFIX}${id}`] : []),
  ].sort();
}

const alpha = taskNamed("task-alpha");
const beta = taskNamed("task-beta");
const gamma = taskNamed("task-gamma");

beforeEach(() => {
  herdr.store.clear();
  herdr.store.set(SHARED.state, {});
  herdr.store.set(SHARED.resets, {});
  setAgentConfigRuntime({ key: "tasks", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

test("a task keeps its card, run, enabled and delete IDs when sibling tasks are reordered", () => {
  const before = renderRows([alpha, beta, gamma]);
  const reordered = renderRows([beta, gamma, alpha]);

  assert.notEqual(
    before.indexOf(cardOf(before, "task-beta")),
    reordered.indexOf(cardOf(reordered, "task-beta")),
  );
  assert.deepEqual(idsFor(reordered, "task-beta"), idsFor(before, "task-beta"));
  assert.deepEqual(idsFor(before, "task-beta"), expectedIds("task-beta"));
});

test("a task keeps its card, run, enabled and delete IDs when a sibling task is inserted", () => {
  const before = renderRows([alpha, beta]);
  const inserted = renderRows([alpha, taskNamed("task-delta"), beta]);

  assert.deepEqual(idsFor(inserted, "task-beta"), idsFor(before, "task-beta"));
  assert.deepEqual(idsFor(inserted, "task-delta"), expectedIds("task-delta"));
});

test("a task keeps its card, run, enabled and delete IDs when sibling tasks are removed", () => {
  const before = renderRows([alpha, beta, gamma]);
  const afterRemoval = renderRows([beta]);

  assert.deepEqual(idsFor(afterRemoval, "task-beta"), idsFor(before, "task-beta"));
});

test("the card and its three controls each carry a distinct ID derived from the task id", () => {
  const ids = idsFor(renderRows([beta]), "task-beta");

  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, expectedIds("task-beta"));
});

test("IDs follow the task id, not the display name or the list position", () => {
  const renamed = renderRows([taskNamed("task-beta", "Renamed beta")]);
  const sameNameOtherId = renderRows([taskNamed("task-zeta", "beta")]);

  assert.deepEqual(idsFor(renamed, "task-beta"), expectedIds("task-beta"));
  assert.deepEqual(idsFor(sameNameOtherId, "task-zeta"), expectedIds("task-zeta"));
  assert.equal(
    idsFor(sameNameOtherId, "task-zeta").includes(`${TASKS__TASK_ITEM_ID_PREFIX}task-beta`),
    false,
  );
});

test("an exempt task has no enabled switch, while its card, run and delete IDs stay stable", () => {
  herdr.store.set(SHARED.resets, { claude: { metered5h: false } });
  const exempt = taskNamed("task-beta", "beta", {
    trigger: { type: "reset", provider: "claude", window: "h5" },
  });
  const before = renderRows([exempt, alpha]);
  const reordered = renderRows([alpha, exempt]);

  assert.deepEqual(idsFor(before, "task-beta"), expectedIds("task-beta", false));
  assert.deepEqual(idsFor(reordered, "task-beta"), idsFor(before, "task-beta"));
});

test("the enable control is a switch that reports whether its task is enabled", () => {
  const rows = renderRows([alpha, taskNamed("task-beta", "beta", { enabled: false })]);
  for (const [id, checked] of [
    ["task-alpha", true],
    ["task-beta", false],
  ] as const) {
    const control = nodesOf(cardOf(rows, id)).find((node) =>
      node.c.some(
        ([call, args]) =>
          call === "id" && args[0] === `${TASKS__TOGGLE_TASK_ENABLED_SWITCH_ID_PREFIX}${id}`,
      ),
    );
    assert.ok(control, `enable switch for ${id} is rendered`);
    assert.deepEqual(control.c.find(([call]) => call === "role")?.[1], ["switch"]);
    assert.deepEqual(control.c.find(([call]) => call === "checked")?.[1], [checked]);
  }
});

test("Run and Delete controls on one task invoke only their own actions", () => {
  const [row] = renderRows([beta]);
  assert.ok(row);
  const actions: string[] = [];
  const cx = {
    notify: () => actions.push("run"),
    spawn: () => actions.push("delete"),
  } as never;
  const activate = (id: string) => {
    const control = nodesOf(row).find((node) =>
      node.c.some(([call, args]) => call === "id" && args[0] === id),
    );
    assert.ok(control, `${id} is rendered`);
    const handler = agentConfigRuntime()?.handlers.find(
      ([name, , owner]) => name === "on_click" && owner === id,
    )?.[1];
    assert.ok(handler, `click handler for ${id}`);
    handler({}, cx);
  };

  activate(`${TASKS__RUN_TASK_BUTTON_ID_PREFIX}${beta.id}`);
  assert.deepEqual(actions, ["run"]);
  activate(`${TASKS__DELETE_TASK_BUTTON_ID_PREFIX}${beta.id}`);
  assert.deepEqual(actions, ["run", "delete"]);
});
