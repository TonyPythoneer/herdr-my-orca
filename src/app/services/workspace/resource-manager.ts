import {
  agents,
  exec,
  panes,
  readTextFile,
  spaces,
  terminals as listTerminals,
  type PaneInfo,
  type Program,
} from "herdr";
import { run } from "@/app/apis/native/herdr/core-routing";
import { unofficialAppOf } from "@/app/services/tabs/tab-label";
import { unofficialByTerminal, type UnofficialApp } from "@/settings/definitions/unofficial-apps";
import { PANE__COMMAND_ID } from "@/settings/definitions/pane-commands";
import { paneProcessId } from "@/app/apis/system/pane-process-id";
import { appProcessId } from "@/app/apis/system/app-process-id";
import {
  projectRuntimeSnapshot,
  readUserProjects,
  type UserProject,
} from "@/app/stores/workspace/project-catalog";

export const APP_RESOURCE_NAME = "Herdr";

export type ResourceMetric = { cpu: number | null; memory: number | null };
export type ResourceRow = {
  id: string;
  name: string;
  kind: "app" | "workspace" | "agent";
  metric: ResourceMetric;
  children: ResourceRow[];
  terminal?: ResourceTerminal;
};
export type ResourceTerminal = {
  id: string;
  pane: string;
  address: string;
  tab: string;
  space: string;
  workspace: string;
  name: string;
  processId: number | null;
  agent: boolean;
  app: string | null;
  program: Program | null;
};
export type ResourceEndError = "unverifiable" | "agent-owns" | "client-attached";
export type ResourceSnapshot = {
  observedAt: number;
  terminalCount: number | null;
  stale: boolean;
  capacity: number | null;
  tracked: number;
  app: ResourceMetric;
  agents: ResourceMetric;
  other: ResourceMetric;
  rows: ResourceRow[];
  terminals: ResourceTerminal[];
};
type ProcessSample = { pid: number; ppid: number; memory: number; cpu: number; name: string };
type ProcessRoot = { pid: number; kind: "app" | "agent" | "other" };
type Dependencies = {
  panes: () => PaneInfo[];
  terminals: () => ReturnType<typeof listTerminals>;
  spaces: () => ReturnType<typeof spaces>;
  agents: () => ReturnType<typeof agents>;
  projects: () => UserProject[];
  appPid: () => Promise<number | null>;
  panePid: (pane: PaneInfo) => Promise<number | null>;
  exec: (command: string, args: string[]) => Promise<{ code: number; stdout: string }>;
  read: (path: string) => Promise<string | null | undefined>;
  now: () => number;
  close: (pane: string) => void;
  focus: (pane: string) => void;
};

const parseProcesses = (text: string): ProcessSample[] =>
  text
    .trim()
    .split("\n")
    .flatMap((line) => {
      const [pid, ppid, memory, cpu, name] = line.trim().split(/\s+/);
      return Number.isSafeInteger(Number(pid)) &&
        Number(pid) > 1 &&
        Number.isSafeInteger(Number(ppid)) &&
        Number(ppid) >= 0 &&
        Number.isFinite(Number(memory)) &&
        Number(memory) >= 0 &&
        Number.isFinite(Number(cpu)) &&
        Number(cpu) >= 0
        ? [
            {
              pid: Number(pid),
              ppid: Number(ppid),
              memory: Number(memory) * 1024,
              cpu: Number(cpu),
              name: name ?? "",
            },
          ]
        : [];
    });

const hostCapacity = async (deps: Dependencies): Promise<number | null> => {
  try {
    const result = await deps.exec("sysctl", ["-n", "hw.memsize"]);
    const value = Number(result.stdout.trim());
    if (result.code === 0 && Number.isSafeInteger(value) && value > 0) return value;
  } catch {}
  try {
    const meminfo = await deps.read("/proc/meminfo");
    const value = Number(meminfo?.match(/^MemTotal:\s+(\d+)\s+kB/m)?.[1]);
    return Number.isSafeInteger(value) && value > 0 ? value * 1024 : null;
  } catch {
    return null;
  }
};

const metric = (samples: ProcessSample[]): ResourceMetric => ({
  cpu: samples.length ? samples.reduce((n, row) => n + row.cpu, 0) : 0,
  memory: samples.length ? samples.reduce((n, row) => n + row.memory, 0) : 0,
});

function treeMetrics(
  processes: ProcessSample[],
  roots: ProcessRoot[],
): Record<"app" | "agent" | "other", ResourceMetric> {
  const byPid = new Map(processes.map((p) => [p.pid, p]));
  const owned = {
    app: [] as ProcessSample[],
    agent: [] as ProcessSample[],
    other: [] as ProcessSample[],
  };
  for (const process of processes) {
    let current: ProcessSample | undefined = process;
    let owner: (typeof roots)[number] | undefined;
    const seen = new Set<number>();
    while (current && !seen.has(current.pid)) {
      seen.add(current.pid);
      const found = roots.find((root) => root.pid === current?.pid);
      if (found) {
        owner = found;
        break;
      }
      current = byPid.get(current.ppid);
    }
    if (owner) owned[owner.kind].push(process);
  }
  const category = (kind: "app" | "agent" | "other"): ResourceMetric => {
    const categoryRoots = roots.filter((root) => root.kind === kind);
    if (!categoryRoots.length) return { cpu: 0, memory: 0 };
    if (categoryRoots.some((root) => !byPid.has(root.pid))) return { cpu: null, memory: null };
    return metric(owned[kind]);
  };
  return { app: category("app"), agent: category("agent"), other: category("other") };
}

function workspaceFor(pane: PaneInfo, spacesNow: ReturnType<typeof spaces>): string {
  const found = spacesNow.find((space) => space.tabs.some((tab) => tab.id === pane.tab));
  return found?.name || found?.folder.split(/[\\/]/).filter(Boolean).at(-1) || "";
}

type RuntimeProjection = ReturnType<typeof projectRuntimeSnapshot>;

function readRuntime(deps: Dependencies): RuntimeProjection | null {
  try {
    return projectRuntimeSnapshot(deps.projects(), deps.spaces(), deps.panes(), deps.agents());
  } catch {
    return null;
  }
}

async function readPaneProcessId(deps: Dependencies, pane: PaneInfo): Promise<number | null> {
  try {
    return await deps.panePid(pane);
  } catch {
    return null;
  }
}

async function terminalEndError(
  deps: Dependencies,
  pane: PaneInfo,
  expectedPid: number,
  actualPid: number,
  protectAgents: boolean,
): Promise<ResourceEndError | null> {
  if (actualPid === expectedPid && !protectAgents) return null;
  const currentAgentOwner = await agentOwnsPane(deps, pane);
  if (currentAgentOwner === null) return "unverifiable";
  if (actualPid !== expectedPid) return currentAgentOwner ? "agent-owns" : "client-attached";
  return currentAgentOwner ? "agent-owns" : null;
}

function readUnofficialByTerminal(deps: Dependencies): Map<unknown, UnofficialApp> {
  try {
    return unofficialByTerminal(deps.terminals());
  } catch {
    return new Map();
  }
}

async function readTerminalRows(
  deps: Dependencies,
  runtime: RuntimeProjection,
): Promise<ResourceTerminal[]> {
  const agentPanes = new Set(runtime.agents.map((agent) => agent.pane));
  const unofficialByAddress = readUnofficialByTerminal(deps);
  return Promise.all(
    runtime.panes
      .filter((pane) => Boolean(pane.terminal))
      .map(async (pane) => ({
        id: pane.terminal!,
        pane: pane.pane,
        address: pane.terminal!,
        tab: pane.tab,
        space:
          runtime.spaces.find((space) => space.tabs.some((tab) => tab.id === pane.tab))?.id ?? "",
        workspace: workspaceFor(pane, runtime.spaces),
        name: pane.name || pane.title || "",
        processId: await deps.panePid(pane),
        agent: agentPanes.has(pane.pane),
        app: unofficialAppOf(pane, unofficialByAddress)?.key ?? pane.app ?? null,
        program: pane.program ?? null,
      })),
  );
}

async function readProcessSamples(
  deps: Dependencies,
): Promise<{ appPid: number | null; processes: ProcessSample[] }> {
  let appPid: number | null = null;
  let processes: ProcessSample[] = [];
  try {
    appPid = await deps.appPid();
  } catch {}
  try {
    const result = await deps.exec("ps", ["-A", "-o", "pid=,ppid=,rss=,%cpu=,ucomm="]);
    if (result.code === 0) processes = parseProcesses(result.stdout);
  } catch {}
  return { appPid, processes };
}

function processMetricReader(processes: ProcessSample[]): (pid: number | null) => ResourceMetric {
  const byPid = new Map(processes.map((process) => [process.pid, process]));
  const children = new Map<number, ProcessSample[]>();
  for (const process of processes)
    children.set(process.ppid, [...(children.get(process.ppid) ?? []), process]);
  return (root) => {
    if (root === null || !byPid.has(root)) return { cpu: null, memory: null };
    const found: ProcessSample[] = [];
    const queue = [root];
    while (queue.length) {
      const pid = queue.pop()!;
      const process = byPid.get(pid);
      if (process) found.push(process);
      queue.push(...(children.get(pid) ?? []).map((child) => child.pid));
    }
    return metric(found);
  };
}

function resourceRows(
  terminals: ResourceTerminal[],
  totals: ReturnType<typeof treeMetrics>,
  metricFor: (pid: number | null) => ResourceMetric,
): ResourceRow[] {
  const rows: ResourceRow[] = [
    { id: "app", name: APP_RESOURCE_NAME, kind: "app", metric: totals.app, children: [] },
  ];
  const grouped = new Map<string, ResourceTerminal[]>();
  for (const terminal of terminals)
    grouped.set(terminal.workspace, [...(grouped.get(terminal.workspace) ?? []), terminal]);
  for (const [workspace, group] of grouped) {
    rows.push({
      id: `space:${group[0]?.space ?? workspace}`,
      name: workspace,
      kind: "workspace",
      metric: addMetrics(group.map((row) => metricFor(row.processId))),
      children: group.map((terminal) => ({
        id: `terminal:${terminal.id}`,
        name: terminal.name,
        kind: terminal.agent ? "agent" : "workspace",
        metric: metricFor(terminal.processId),
        children: [],
        terminal,
      })),
    });
  }
  return rows;
}

function resourceTotals(
  processes: ProcessSample[],
  terminals: ResourceTerminal[],
  appPid: number | null,
) {
  const runtimePids = processes
    .filter((process) => process.name === "Herdr" || process.name === "herdr-core")
    .map((process) => process.pid);
  const appPids = runtimePids;
  if (appPids.length === 0 && appPid !== null) appPids.push(appPid);
  const roots = [
    ...appPids.map((pid) => ({ pid, kind: "app" as const })),
    ...terminals.flatMap((terminal) => {
      if (terminal.processId === null) return [];
      return [
        { pid: terminal.processId, kind: terminal.agent ? ("agent" as const) : ("other" as const) },
      ];
    }),
  ];
  const totals = treeMetrics(processes, roots);
  if (!appPids.length) totals.app = { cpu: null, memory: null };
  if (terminals.some((terminal) => terminal.agent && terminal.processId === null))
    totals.agent = { cpu: null, memory: null };
  if (terminals.some((terminal) => !terminal.agent && terminal.processId === null))
    totals.other = { cpu: null, memory: null };
  return totals;
}

async function agentOwnsPane(deps: Dependencies, pane: PaneInfo): Promise<boolean | null> {
  try {
    return deps.agents().some((agent) => agent.pane === pane.pane);
  } catch {
    return null;
  }
}

export class ResourceManagerController {
  private last: ResourceSnapshot | null = null;
  private generation = 0;
  private readonly deps: Dependencies;

  constructor(dependencies: Partial<Dependencies> = {}) {
    this.deps = {
      panes,
      terminals: () => listTerminals(),
      spaces,
      agents,
      projects: readUserProjects,
      appPid: appProcessId,
      panePid: paneProcessId,
      exec: (command, args) => exec(command, args),
      read: readTextFile,
      now: Date.now,
      close: (pane) => {
        run(PANE__COMMAND_ID.close, { pane });
      },
      focus: (pane) => {
        run(PANE__COMMAND_ID.focus, { pane });
      },
      ...dependencies,
    };
  }

  current(): ResourceSnapshot | null {
    return this.last;
  }

  cancel(): void {
    this.generation++;
  }

  async refresh(): Promise<ResourceSnapshot> {
    const generation = this.generation;
    const runtime = readRuntime(this.deps);
    if (!runtime) {
      const stale = this.last
        ? { ...this.last, stale: true, terminalCount: null }
        : emptySnapshot(this.deps.now());
      if (generation === this.generation) this.last = stale;
      return stale;
    }
    const paneRows = runtime.panes.filter((pane) => Boolean(pane.terminal));
    const terminals = await readTerminalRows(this.deps, runtime);
    const { appPid, processes } = await readProcessSamples(this.deps);
    const totals = resourceTotals(processes, terminals, appPid);
    const rows = resourceRows(terminals, totals, processMetricReader(processes));
    const tracked = [totals.app, totals.agent, totals.other].reduce(
      (sum, item) => sum + (item.memory ?? 0),
      0,
    );
    const result: ResourceSnapshot = {
      observedAt: this.deps.now(),
      terminalCount: paneRows.length,
      stale: false,
      capacity: await hostCapacity(this.deps),
      tracked,
      app: totals.app,
      agents: totals.agent,
      other: totals.other,
      rows,
      terminals,
    };
    if (generation === this.generation) this.last = result;
    return result;
  }

  focus(terminal: ResourceTerminal): void {
    this.deps.focus(terminal.pane);
  }

  async end(terminal: ResourceTerminal, protectAgents = false): Promise<ResourceEndError | null> {
    const runtime = readRuntime(this.deps);
    if (!runtime) return "unverifiable";
    const pane = runtime.panes.find((item) => item.pane === terminal.pane);
    if (!pane || pane.terminal !== terminal.address || pane.tab !== terminal.tab)
      return "unverifiable";
    const currentSpace =
      runtime.spaces.find((space) => space.tabs.some((tab) => tab.id === pane.tab))?.id ?? "";
    if (currentSpace !== terminal.space) return "client-attached";
    const pid = await readPaneProcessId(this.deps, pane);
    if (terminal.processId === null || pid === null) return "unverifiable";
    const error = await terminalEndError(this.deps, pane, terminal.processId, pid, protectAgents);
    if (error) return error;
    this.deps.close(pane.pane);
    return null;
  }
}

function addMetrics(values: ResourceMetric[]): ResourceMetric {
  if (values.some((value) => value.cpu === null || value.memory === null))
    return { cpu: null, memory: null };
  return values.reduce(
    (sum, value) => ({
      cpu: (sum.cpu ?? 0) + (value.cpu ?? 0),
      memory: (sum.memory ?? 0) + (value.memory ?? 0),
    }),
    { cpu: 0, memory: 0 },
  );
}

function emptySnapshot(observedAt: number): ResourceSnapshot {
  const unavailable = { cpu: null, memory: null };
  return {
    observedAt,
    terminalCount: null,
    stale: true,
    capacity: null,
    tracked: 0,
    app: unavailable,
    agents: unavailable,
    other: unavailable,
    rows: [],
    terminals: [],
  };
}

export const resourceManager = new ResourceManagerController();

export function terminalCount(): number | null {
  try {
    return projectRuntimeSnapshot(readUserProjects(), spaces(), panes()).panes.filter((pane) =>
      Boolean(pane.terminal),
    ).length;
  } catch {
    return null;
  }
}
