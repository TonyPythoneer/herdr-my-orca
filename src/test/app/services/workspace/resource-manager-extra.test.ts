import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  ResourceManagerController,
  type ResourceTerminal,
} from "@/app/services/workspace/resource-manager";
import type { PaneInfo } from "@/test/stubs/herdr";

type Globals = typeof globalThis & { __herdrRun?: (...args: unknown[]) => void };

const pane = (id: string, terminal: string, tab = "tab-a"): PaneInfo =>
  ({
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
  }) as PaneInfo;

function harness() {
  const activePanes = [pane("pane-agent", "term-agent"), pane("pane-shell", "term-shell")];
  const activeSpaces = [
    { id: "space-a", name: "Project", folder: "/work/project", tabs: [{ id: "tab-a" }] },
  ];
  const state = {
    panesUnavailable: false,
    pidByPane: new Map<string, number | null>([
      ["pane-agent", 200],
      ["pane-shell", 300],
    ]),
    appPid: 100 as number | null,
    psOutput: "100 1 1000 2\n200 100 500 3\n201 200 250 1\n300 100 400 4\n",
    meminfo: "MemTotal: 32 kB\n" as string | null,
    sysctlThrows: false,
  };
  const closes: string[] = [];
  const focuses: string[] = [];
  const controller = new ResourceManagerController({
    panes: () => {
      if (state.panesUnavailable) throw new Error("host unavailable");
      return activePanes;
    },
    spaces: () => activeSpaces as never,
    agents: () => [{ pane: "pane-agent", space: "space-a", status: "working" }] as never,
    projects: () => [{ folder: "/work/project", machine: null }],
    appPid: async () => state.appPid,
    panePid: async (item) => state.pidByPane.get(item.pane) ?? null,
    exec: async (command) => {
      if (command === "ps") return { code: 0, stdout: state.psOutput };
      if (command === "sysctl") {
        if (state.sysctlThrows) throw new Error("no sysctl");
        return { code: 1, stdout: "" };
      }
      return { code: 1, stdout: "" };
    },
    read: async () => state.meminfo,
    now: () => 1000,
    close: (id) => closes.push(id),
    focus: (id) => focuses.push(id),
  });
  return { controller, closes, focuses, state };
}

const terminalOf = (
  snapshot: { terminals: ResourceTerminal[] },
  paneId: string,
): ResourceTerminal => snapshot.terminals.find((terminal) => terminal.pane === paneId)!;

test("the capacity falls back to /proc/meminfo when sysctl fails", async () => {
  const first = harness();
  let snapshot = await first.controller.refresh();
  assert.equal(snapshot.capacity, 32 * 1024);
  first.state.meminfo = null;
  snapshot = await first.controller.refresh();
  assert.equal(snapshot.capacity, null);
  const second = harness();
  second.state.sysctlThrows = true;
  snapshot = await second.controller.refresh();
  assert.equal(snapshot.capacity, 32 * 1024);
});

test("end reports an unverifiable pane when the inventory is unreadable", async () => {
  const { controller, state } = harness();
  const snapshot = await controller.refresh();
  state.panesUnavailable = true;
  assert.equal(await controller.end(terminalOf(snapshot, "pane-shell")), "unverifiable");
});

test("end reports an unverifiable pane for an unknown terminal", async () => {
  const { controller } = harness();
  const snapshot = await controller.refresh();
  const ghost: ResourceTerminal = { ...terminalOf(snapshot, "pane-shell"), pane: "ghost" };
  assert.equal(await controller.end(ghost), "unverifiable");
  const moved: ResourceTerminal = { ...terminalOf(snapshot, "pane-shell"), address: "other" };
  assert.equal(await controller.end(moved), "unverifiable");
});

test("end reports a client attachment when the pane moved spaces", async () => {
  const { controller } = harness();
  const snapshot = await controller.refresh();
  const moved: ResourceTerminal = { ...terminalOf(snapshot, "pane-shell"), space: "space-b" };
  assert.equal(await controller.end(moved), "client-attached");
});

test("focus forwards the pane to the host", () => {
  const { controller, focuses } = harness();
  controller.focus({
    id: "term-shell",
    pane: "pane-shell",
    address: "term-shell",
    tab: "tab-a",
    space: "space-a",
    workspace: "Project",
    name: "pane-shell",
    processId: 300,
    agent: false,
    app: null,
    program: null,
  });
  assert.deepEqual(focuses, ["pane-shell"]);
});

test("a controller without a previous snapshot reports an empty stale one", async () => {
  const { controller, state } = harness();
  state.panesUnavailable = true;
  const snapshot = await controller.refresh();
  assert.equal(snapshot.stale, true);
  assert.equal(snapshot.terminalCount, null);
  assert.deepEqual(snapshot.rows, []);
  assert.deepEqual(snapshot.terminals, []);
  assert.equal(controller.current()?.stale, true);
});

test("cancel discards a late snapshot", async () => {
  const { controller } = harness();
  const pending = controller.refresh();
  controller.cancel();
  const snapshot = await pending;
  assert.equal(snapshot.stale, false);
  assert.equal(controller.current(), null);
});

test("a missing app process marks the app totals unavailable", async () => {
  const { controller, state } = harness();
  state.psOutput = "200 1 500 3\n201 200 250 1\n300 1 400 4\n";
  state.appPid = null;
  const snapshot = await controller.refresh();
  assert.deepEqual(snapshot.app, { cpu: null, memory: null });
});

test("an agent pane without a process id marks the agent totals unavailable", async () => {
  const { controller, state } = harness();
  state.pidByPane = new Map(state.pidByPane).set("pane-agent", null);
  const snapshot = await controller.refresh();
  assert.deepEqual(snapshot.agents, { cpu: null, memory: null });
});

test("the default dependencies route close and focus through the host", async () => {
  const runs: unknown[][] = [];
  const host = globalThis as Globals;
  host.__herdrRun = (...args) => runs.push(args);
  try {
    const controller = new ResourceManagerController({
      panes: () => [pane("pane-shell", "term-shell")],
      spaces: () =>
        [{ id: "space-a", name: "Project", folder: "/work", tabs: [{ id: "tab-a" }] }] as never,
      agents: () => [] as never,
      projects: () => [{ folder: "/work", machine: null }],
      appPid: async () => 100,
      panePid: async () => 300,
      exec: async (command) =>
        command === "ps"
          ? { code: 0, stdout: "100 1 1000 2\n300 100 400 4\n" }
          : { code: 1, stdout: "" },
      read: async () => null,
      now: () => 1000,
    });
    const snapshot = await controller.refresh();
    const terminal = terminalOf(snapshot, "pane-shell");
    assert.equal(await controller.end(terminal), null);
    controller.focus(terminal);
  } finally {
    delete host.__herdrRun;
  }
  assert.ok(
    runs.some(([command]) => String(command).includes("close")),
    `expected a close command, saw ${JSON.stringify(runs)}`,
  );
  assert.ok(
    runs.some(([command]) => String(command).includes("focus")),
    `expected a focus command, saw ${JSON.stringify(runs)}`,
  );
});
