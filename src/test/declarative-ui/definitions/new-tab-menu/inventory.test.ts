import { APP_PREFIX } from "../../../../config/definitions/app.js";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import NewTabMenu from "../../../../declarative-ui/definitions/new-tab-menu/native-new-tab-menu.js";
import type { AgentRow } from "../../../../declarative-ui/definitions/new-tab-menu/rows.js";
import { AGENT_KEYS } from "../../../../config/definitions/agent-catalog.js";
import { NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT } from "../../../../config/ui-settings/new-tab-menu.js";

type Job = (cx: unknown) => unknown;
type TestHost = typeof globalThis & {
  __herdrShared?: (key: string) => unknown;
  __herdrSetShared?: (key: string, value: unknown) => void;
  __herdrSpaces?: () => unknown[];
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrChecking?: () => boolean;
};
const globals = globalThis as TestHost;

const host = vi.hoisted(() => ({ known: [] as AgentRow[] }));
vi.mock("herdr", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  knownAgents: async () => host.known,
  keys: () => [],
}));

beforeEach(() => {
  globals.__herdrChecking = () => true;
  globals.__herdrSpaces = () => [];
  globals.__herdrReadTextFile = async () => null;
});

afterEach(() => {
  vi.restoreAllMocks();
  globals.__herdrShared = undefined;
  globals.__herdrSetShared = undefined;
});

function context() {
  const jobs: Job[] = [];
  const cx = {
    focus_handle: () => ({ focus() {} }),
    spawn: (job: Job) => {
      jobs.push(job);
    },
    notify() {},
    timer: { after: (_ms: number, fn: () => void) => fn() },
  };
  return { cx, jobs };
}

test(`${APP_PREFIX}-new-tab-menu falls back to Herdr after the manager inventory expires`, async () => {
  const known: AgentRow = { key: "codex", installed: false, run: ["codex"] };
  const fresh: AgentRow = { key: "codex", installed: true, run: ["/custom/codex"] };
  const shared = new Map<string, unknown>([
    ["agent-manager.inventory", { at: 1000, agents: [fresh] }],
  ]);
  let now = 2000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  globals.__herdrShared = (key) => shared.get(key);
  globals.__herdrSetShared = (key, value) => {
    shared.set(key, value);
  };
  host.known = [known];

  const first = new NewTabMenu();
  const firstContext = context();
  first.init({}, firstContext.cx as never);
  for (const job of firstContext.jobs) await job(firstContext.cx);
  assert.deepEqual(first.currentState().agents, [
    { ...known, installed: true, run: ["/custom/codex"] },
  ]);

  now = 121000;
  assert.deepEqual(first.currentState().agents, [known]);

  const reopened = new NewTabMenu();
  const reopenedContext = context();
  reopened.init({}, reopenedContext.cx as never);
  assert.deepEqual(reopened.currentState().agents, [known]);
  for (const job of reopenedContext.jobs) await job(reopenedContext.cx);
  assert.deepEqual(reopened.currentState().agents, [known]);
});

test.for([
  { label: "local", machine: undefined, count: 6, overflow: true },
  { label: "remote", machine: "box", count: 3, overflow: false },
])(
  `${APP_PREFIX}-new-tab-menu paints the remembered $label agent bar before any refresh`,
  async ({ machine, count, overflow }) => {
    const shared = new Map<string, unknown>();
    globals.__herdrShared = (key) => shared.get(key);
    globals.__herdrSetShared = (key, value) => {
      shared.set(key, value);
    };
    globals.__herdrSpaces = () => [{ active: true, machine }];
    host.known = AGENT_KEYS.slice(0, count).map((key) => ({ key, installed: true, run: [key] }));

    const first = new NewTabMenu();
    const firstContext = context();
    first.init({}, firstContext.cx as never);
    for (const job of firstContext.jobs) await job(firstContext.cx);
    const rows = first.agentRows().map((row) => row.id);

    const reopened = new NewTabMenu();
    reopened.init({}, context().cx as never);
    assert.equal(reopened.currentState().ready, true);
    assert.deepEqual(
      reopened.agentRows().map((row) => row.id),
      rows,
    );
    assert.equal(rows.length > NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT, overflow);
  },
);
