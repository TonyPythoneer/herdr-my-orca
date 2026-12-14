import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  ResourceManagerController,
  type ResourceTerminal,
} from "@/app/services/workspace/resource-manager";
import type { PaneInfo } from "@/test/stubs/herdr";

const pane = (id: string, terminal: string, tab = "tab-a"): PaneInfo => ({
  pane: id,
  terminal,
  tab,
  title: id,
  name: id,
  cwd: null,
  branch: null,
  status: null,
  app: null,
  program: {
    key: "",
    name: "",
    icon: null,
    tint: false,
    tile: null,
    color: null,
    shell: false,
    agent: false,
  },
  focused: false,
  zoomed: false,
  movable: true,
});

function harness() {
  let activePanes = [pane("pane-agent", "term-agent"), pane("pane-shell", "term-shell")];
  let activeTerminals: Array<Record<string, unknown>> = [];
  let activeSpaces = [
    { id: "space-a", name: "Project", folder: "/work/project", tabs: [{ id: "tab-a" }] },
  ];
  let pidByPane = new Map<string, number | null>([
    ["pane-agent", 200],
    ["pane-shell", 300],
  ]);
  let confirmedAppPid: number | null = 100;
  let agents: Array<{ pane: string; space?: string; status: string }> = [
    { pane: "pane-agent", space: "space-a", status: "working" },
  ];
  let panesUnavailable = false;
  let agentsUnavailable = false;
  let execOverride:
    | ((command: string, args: string[]) => Promise<{ code: number; stdout: string }>)
    | null = null;
  const closes: string[] = [];
  const controller = new ResourceManagerController({
    panes: () => {
      if (panesUnavailable) throw new Error("host unavailable");
      return activePanes;
    },
    terminals: () => activeTerminals as never,
    spaces: () => activeSpaces as never,
    agents: () => {
      if (agentsUnavailable) throw new Error("host unavailable");
      return agents as never;
    },
    projects: () => [{ folder: "/work/project", machine: null }],
    appPid: async () => confirmedAppPid,
    panePid: async (item) => pidByPane.get(item.pane) ?? null,
    exec: async (command, args) =>
      execOverride
        ? execOverride(command, args)
        : command === "ps"
          ? { code: 0, stdout: "100 1 1000 2\n200 100 500 3\n201 200 250 1\n300 100 400 4\n" }
          : command === "sysctl"
            ? { code: 0, stdout: "17179869184" }
            : { code: 1, stdout: "" },
    read: async () => null,
    now: () => 1000,
    close: (id) => closes.push(id),
  });
  return {
    controller,
    closes,
    setPanes(value: PaneInfo[]) {
      activePanes = value;
    },
    setTerminals(value: Array<Record<string, unknown>>) {
      activeTerminals = value;
    },
    setSpaces(value: typeof activeSpaces) {
      activeSpaces = value;
    },
    setPanesUnavailable(value: boolean) {
      panesUnavailable = value;
    },
    setPid(id: string, value: number | null) {
      pidByPane = new Map(pidByPane).set(id, value);
    },
    setAppPid(value: number | null) {
      confirmedAppPid = value;
    },
    setAgents(value: typeof agents) {
      agents = value.map((agent) => ({ ...agent, space: "space-a" }));
    },
    setAgentsUnavailable(value: boolean) {
      agentsUnavailable = value;
    },
    setExec(value: typeof execOverride) {
      execOverride = value;
    },
  };
}

test("refresh uses verified process trees and groups terminal panes by workspace", async () => {
  const { controller } = harness();
  const snapshot = await controller.refresh();
  assert.equal(snapshot.terminalCount, 2);
  assert.equal(snapshot.capacity, 17_179_869_184);
  assert.equal(snapshot.app.memory, 1_024_000);
  assert.equal(snapshot.agents.memory, 768_000);
  assert.equal(snapshot.other.memory, 409_600);
  assert.equal(snapshot.terminals[0]?.workspace, "Project");
  assert.equal(snapshot.rows[1]?.name, "Project");
  assert.equal(snapshot.rows[1]?.children[0]?.terminal?.id, snapshot.terminals[0]?.id);
  assert.equal(snapshot.rows[0]?.kind, "app");
});

test("freebuff panes resolve to the freebuff app key for their icon", async () => {
  const state = harness();
  const freebuffPane = {
    ...pane("pane-freebuff", "term-freebuff"),
    app: "node",
    program: {
      key: "node",
      name: "node",
      icon: "node-js.svg",
      tint: false,
      tile: null,
      color: null,
      shell: false,
      agent: false,
    },
  };
  state.setPanes([freebuffPane, pane("pane-shell", "term-shell")]);
  state.setTerminals([{ address: "term-freebuff", argv: ["freebuff"] }]);
  const snapshot = await state.controller.refresh();
  const freebuff = snapshot.terminals.find((item) => item.id === "term-freebuff");
  const shell = snapshot.terminals.find((item) => item.id === "term-shell");
  assert.equal(freebuff?.app, "freebuff");
  assert.equal(freebuff?.program?.icon, "node-js.svg");
  assert.equal(shell?.app, null);
});

test("resource monitoring excludes workspaces outside the added project", async () => {
  const state = harness();
  state.setSpaces([
    { id: "space-a", name: "Project", folder: "/work/project", tabs: [{ id: "tab-a" }] },
    { id: "space-b", name: "Other", folder: "/work/other", tabs: [{ id: "tab-b" }] },
  ]);
  state.setPanes([
    pane("pane-agent", "term-agent", "tab-a"),
    pane("pane-shell", "term-shell", "tab-a"),
    pane("pane-other", "term-other", "tab-b"),
  ]);
  const snapshot = await state.controller.refresh();

  assert.equal(snapshot.terminalCount, 2);
  assert.deepEqual(
    snapshot.terminals.map(({ pane: paneId }) => paneId),
    ["pane-agent", "pane-shell"],
  );
});

test("app totals include every Herdr runtime process", async () => {
  const state = harness();
  state.setExec(async (command) =>
    command === "ps"
      ? {
          code: 0,
          stdout:
            "100 1 1000 2 herdr-core\n400 1 2000 5 Herdr\n200 100 500 3 shell\n300 100 400 4 shell\n",
        }
      : command === "sysctl"
        ? { code: 0, stdout: "17179869184" }
        : { code: 1, stdout: "" },
  );
  const snapshot = await state.controller.refresh();
  assert.equal(snapshot.app.memory, 3_072_000);
  assert.equal(snapshot.other.memory, 409_600);
});
test("idle agent terminals stay in the agent category", async () => {
  const { controller, setAgents } = harness();
  setAgents([{ pane: "pane-agent", status: "idle" }]);
  const snapshot = await controller.refresh();
  assert.equal(snapshot.terminals.find((item) => item.pane === "pane-agent")?.agent, true);
});
test("failed panes read reports an unknown count and retains only the stale snapshot", async () => {
  const { controller, setPanesUnavailable } = harness();
  const first = await controller.refresh();
  setPanesUnavailable(true);
  const stale = await controller.refresh();
  assert.equal(stale.terminalCount, null);
  assert.equal(stale.stale, true);
  assert.equal(stale.observedAt, first.observedAt);
});

test("end re-reads pane ownership and closes only the unchanged verified process", async () => {
  const state = harness();
  const snapshot = await state.controller.refresh();
  const terminal = snapshot.terminals.find(
    (item) => item.pane === "pane-agent",
  ) as ResourceTerminal;
  state.setPid("pane-agent", 999);
  assert.equal(await state.controller.end(terminal), "agent-owns");
  assert.deepEqual(state.closes, []);
  state.setPid("pane-agent", 200);
  assert.equal(await state.controller.end(terminal), null);
  assert.deepEqual(state.closes, ["pane-agent"]);
});

test.each(["idle", "working"] as const)(
  "kill-non-agents preserves an agent that appears after selection (%s)",
  async (status) => {
    const state = harness();
    const snapshot = await state.controller.refresh();
    const shell = snapshot.terminals.find((item) => item.pane === "pane-shell") as ResourceTerminal;
    assert.equal(shell.agent, false);

    const ending = state.controller.end(shell, true);
    state.setAgents([{ pane: "pane-shell", status }]);
    assert.equal(await ending, "agent-owns");
    assert.deepEqual(state.closes, []);
  },
);

test("kill-non-agents closes a target that remains outside the agent inventory", async () => {
  const state = harness();
  const snapshot = await state.controller.refresh();
  const shell = snapshot.terminals.find((item) => item.pane === "pane-shell") as ResourceTerminal;

  assert.equal(await state.controller.end(shell, true), null);
  assert.deepEqual(state.closes, ["pane-shell"]);
});

test("kill-non-agents leaves the pane open when the current agent inventory is unavailable", async () => {
  const state = harness();
  const snapshot = await state.controller.refresh();
  const shell = snapshot.terminals.find((item) => item.pane === "pane-shell") as ResourceTerminal;
  const ending = state.controller.end(shell, true);
  state.setAgentsUnavailable(true);

  assert.equal(await ending, "unverifiable");
  assert.deepEqual(state.closes, []);
});

test("missing process ids keep per-pane figures unavailable and prevent ending a pane", async () => {
  const state = harness();
  state.setPid("pane-shell", null);
  state.setAppPid(null);
  const snapshot = await state.controller.refresh();
  const shell = snapshot.terminals.find((item) => item.pane === "pane-shell") as ResourceTerminal;
  assert.deepEqual(snapshot.app, { cpu: null, memory: null });
  assert.equal(snapshot.other.memory, null);
  assert.equal(shell.processId, null);
  assert.equal(await state.controller.end(shell), "unverifiable");
  assert.deepEqual(state.closes, []);
});

test("closing during an uncancellable process sample discards its late result", async () => {
  const state = harness();
  let finish: ((result: { code: number; stdout: string }) => void) | undefined;
  let started: (() => void) | undefined;
  const processSampleStarted = new Promise<void>((resolve) => {
    started = resolve;
  });
  state.setExec(async (command) =>
    command === "ps"
      ? new Promise((resolve) => {
          finish = resolve;
          started?.();
        })
      : { code: 0, stdout: "17179869184" },
  );
  const pending = state.controller.refresh();
  await processSampleStarted;
  state.controller.cancel();
  assert.ok(finish);
  finish({ code: 0, stdout: "100 1 10 1" });
  await pending;
  assert.equal(state.controller.current(), null);
});

test.each([
  ["", 0],
  ["100 1 10 1\n200 100 20 1.5\n300 100 40 2\ninvalid\n", 3],
  ["400 10 -1 1\n401 10 20 NaN\n", 0],
])("process snapshot parser ignores malformed row input (%s)", async (text, validRows) => {
  const state = harness();
  const proc = state.controller as unknown as {
    deps: { exec: (command: string, args: string[]) => Promise<{ code: number; stdout: string }> };
  };
  proc.deps.exec = async (command) =>
    command === "ps" ? { code: 0, stdout: text } : { code: 1, stdout: "" };
  const result = await state.controller.refresh();
  assert.equal(result.terminalCount, 2);
  assert.equal(
    Number(result.app.cpu !== null) +
      Number(result.agents.cpu !== null) +
      Number(result.other.cpu !== null),
    validRows,
  );
});
