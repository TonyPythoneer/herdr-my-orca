import { agents, exec, panes, readTextFile, run, spaces, type PaneInfo, type Program } from "herdr";
import { PANE__COMMAND_ID } from "../../config/definitions/pane-commands.js";
import { paneProcessId } from "../process-identity/pane-process-id.js";
import { appProcessId } from "../process-identity/app-process-id.js";
import {
  projectRuntimeSnapshot,
  readUserProjects,
  type UserProject,
} from "../projects/project-catalog.js";

export const APP_RESOURCE_NAME = "Herdr";

export type ResourceMetric = { cpu: number | null; memory: number | null };
export type ResourceRow = {
  id: string;
  name: string;
  kind: "app" | "workspace" | "agent";
  metric: ResourceMetric;
  children: ResourceRow[];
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
type Dependencies = {
  panes: () => PaneInfo[];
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
  roots: { pid: number; kind: "app" | "agent" | "other" }[],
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

export class ResourceManagerController {
  private last: ResourceSnapshot | null = null;
  private generation = 0;
  private readonly deps: Dependencies;

  constructor(dependencies: Partial<Dependencies> = {}) {
    this.deps = {
      panes,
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
    let paneList: PaneInfo[];
    let runtime: ReturnType<typeof projectRuntimeSnapshot>;
    try {
      paneList = this.deps.panes();
      runtime = projectRuntimeSnapshot(
        this.deps.projects(),
        this.deps.spaces(),
        paneList,
        this.deps.agents(),
      );
      paneList = runtime.panes;
    } catch {
      const stale = this.last
        ? { ...this.last, stale: true, terminalCount: null }
        : emptySnapshot(this.deps.now());
      if (generation === this.generation) this.last = stale;
      return stale;
    }
    const spacesNow = runtime.spaces;
    const agentPanes = new Set(runtime.agents.map((a) => a.pane));
    const paneRows = paneList.filter((pane) => Boolean(pane.terminal));
    const terminals: ResourceTerminal[] = await Promise.all(
      paneRows.map(async (pane) => ({
        id: pane.terminal!,
        pane: pane.pane,
        address: pane.terminal!,
        tab: pane.tab,
        space: spacesNow.find((space) => space.tabs.some((tab) => tab.id === pane.tab))?.id ?? "",
        workspace: workspaceFor(pane, spacesNow),
        name: pane.name || pane.title || "",
        processId: await this.deps.panePid(pane),
        agent: agentPanes.has(pane.pane),
        app: pane.app ?? null,
        program: pane.program ?? null,
      })),
    );
    let appPid: number | null = null;
    let processes: ProcessSample[] = [];
    try {
      appPid = await this.deps.appPid();
    } catch {}
    try {
      const result = await this.deps.exec("ps", ["-A", "-o", "pid=,ppid=,rss=,%cpu=,ucomm="]);
      if (result.code === 0) processes = parseProcesses(result.stdout);
    } catch {}
    const runtimePids = processes
      .filter((process) => process.name === "Herdr" || process.name === "herdr-core")
      .map((process) => process.pid);
    const appPids = runtimePids.length ? runtimePids : appPid ? [appPid] : [];
    const roots = [
      ...appPids.map((pid) => ({ pid, kind: "app" as const })),
      ...terminals.flatMap((terminal) =>
        terminal.processId === null
          ? []
          : [
              {
                pid: terminal.processId,
                kind: terminal.agent ? ("agent" as const) : ("other" as const),
              },
            ],
      ),
    ];
    const totals = treeMetrics(processes, roots);
    if (!appPids.length) totals.app = { cpu: null, memory: null };
    if (terminals.some((terminal) => terminal.agent && terminal.processId === null))
      totals.agent = { cpu: null, memory: null };
    if (terminals.some((terminal) => !terminal.agent && terminal.processId === null))
      totals.other = { cpu: null, memory: null };
    const byPid = new Map(processes.map((p) => [p.pid, p]));
    const children = new Map<number, ProcessSample[]>();
    for (const p of processes) children.set(p.ppid, [...(children.get(p.ppid) ?? []), p]);
    const metricFor = (root: number | null): ResourceMetric => {
      if (root === null || !byPid.has(root)) return { cpu: null, memory: null };
      const found: ProcessSample[] = [];
      const queue = [root];
      while (queue.length) {
        const pid = queue.pop()!;
        const item = byPid.get(pid);
        if (item) found.push(item);
        queue.push(...(children.get(pid) ?? []).map((child) => child.pid));
      }
      return metric(found);
    };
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
        })),
      });
    }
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
    let runtime: ReturnType<typeof projectRuntimeSnapshot>;
    try {
      runtime = projectRuntimeSnapshot(
        this.deps.projects(),
        this.deps.spaces(),
        this.deps.panes(),
        this.deps.agents(),
      );
    } catch {
      return "unverifiable";
    }
    const pane = runtime.panes.find((item) => item.pane === terminal.pane);
    if (!pane || pane.terminal !== terminal.address || pane.tab !== terminal.tab)
      return "unverifiable";
    const currentSpace =
      runtime.spaces.find((space) => space.tabs.some((tab) => tab.id === pane.tab))?.id ?? "";
    if (currentSpace !== terminal.space) return "client-attached";
    let pid: number | null = null;
    try {
      pid = await this.deps.panePid(pane);
    } catch {}
    if (terminal.processId === null || pid === null) return "unverifiable";
    if (pid !== terminal.processId || protectAgents) {
      let nowAgent: boolean;
      try {
        nowAgent = this.deps.agents().some((agent) => agent.pane === pane.pane);
      } catch {
        return "unverifiable";
      }
      if (pid !== terminal.processId) return nowAgent ? "agent-owns" : "client-attached";
      if (nowAgent) return "agent-owns";
    }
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
