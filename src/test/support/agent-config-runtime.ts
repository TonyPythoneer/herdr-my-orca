import { AsyncLocalStorage } from "node:async_hooks";

export type AgentConfigWorld = {
  key: string;
  argv: string[];
  files?: Record<string, string>;
  exec?: Record<string, unknown>;
  checking?: boolean;
  machine?: string;
  launchNow?: boolean;
  dark?: boolean;
  managerCopy?: boolean;
};

export type AgentConfigContext = {
  notify(): void;
  sleep(ms: number): Promise<void>;
  spawn(job: (cx: AgentConfigContext) => unknown): void;
  timer: { after(ms: number, callback: () => void): void };
  stop_propagation(): void;
};

export type AgentConfigHandler = [string, (...args: unknown[]) => unknown, string?];
export type AgentConfigVirtualList = {
  id: string | number;
  count: number;
  sizes: number | number[];
  key: (index: number) => string;
  render: (range: { start: number; end: number }) => unknown[];
};

export type AgentConfigRuntime = {
  world: AgentConfigWorld;
  log: unknown[][];
  files: Map<string, string>;
  handlers: AgentConfigHandler[];
  jobs: Array<(cx: AgentConfigContext) => unknown>;
  timers: Array<[number, () => void]>;
  virtual: AgentConfigVirtualList | null;
};

type AgentConfigStore = {
  runtime: AgentConfigRuntime | null;
  herdrGlobals: Map<string, unknown>;
};

const fallbackStore: AgentConfigStore = { runtime: null, herdrGlobals: new Map() };
const store = new AsyncLocalStorage<AgentConfigStore>();

const currentStore = (): AgentConfigStore => store.getStore() ?? fallbackStore;

export function runWithAgentConfigRuntime<T>(run: () => T): T {
  return store.run({ runtime: null, herdrGlobals: new Map() }, run);
}

export function setAgentConfigRuntime(
  world: AgentConfigWorld,
  log: unknown[][] = [],
): AgentConfigRuntime {
  const runtime: AgentConfigRuntime = {
    world: {
      ...world,
      argv: [...world.argv],
      files: world.files ? { ...world.files } : undefined,
      exec: world.exec ? { ...world.exec } : undefined,
    },
    log,
    files: new Map(Object.entries(world.files ?? {})),
    handlers: [],
    jobs: [],
    timers: [],
    virtual: null,
  };
  currentStore().runtime = runtime;
  return runtime;
}

export function agentConfigRuntime(): AgentConfigRuntime | null {
  return currentStore().runtime;
}

export function clearAgentConfigRuntime(): void {
  currentStore().runtime = null;
}

export function setAgentConfigHerdrGlobal(key: string, value: unknown): void {
  if (value === undefined) currentStore().herdrGlobals.delete(key);
  else currentStore().herdrGlobals.set(key, value);
}

export function agentConfigHerdrGlobal(key: string): unknown {
  return currentStore().herdrGlobals.get(key);
}

export function clearAgentConfigHerdrGlobals(): void {
  currentStore().herdrGlobals.clear();
}
