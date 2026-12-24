import { afterEach, expect, test, vi } from "vite-plus/test";
import { MOD__CORE_ID, MOD__DEVTOOLS_ID } from "@/settings/definitions/mod-ids";
import type { ComponentTreeSnapshot } from "@/devtools/services/component-tree";
import { stopDevtoolsPublisher } from "@/devtools/services/devtools-publisher";
import { createLocalDevtoolsStore } from "@/devtools/stores/local";
import { openDevtoolsWindow, resumeDevtoolsWindow } from "@/devtools/services/devtools-window";

type Host = typeof globalThis & {
  __herdrChecking?: () => boolean;
  __herdrExec?: (command: string, args?: string[]) => Promise<{ code: number; stderr?: string }>;
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string, expected?: string | null) => Promise<null>;
};

const host = globalThis as Host;
const MAIN = "/home";
const HOME = "/home-devtools";
const BRIDGE = "/tmp/herdr-app/orca-devtools-bridge-home";

afterEach(() => {
  stopDevtoolsPublisher();
  delete host.__herdrChecking;
  delete host.__herdrExec;
  delete host.__herdrReadTextFile;
  delete host.__herdrWriteTextFile;
});

function fixture(files: Record<string, string>) {
  const execs: string[][] = [];
  const writes = new Map<string, string>();
  host.__herdrChecking = () => false;
  host.__herdrExec = async (command, args = []) => {
    execs.push([command, ...args]);
    return { code: 0 };
  };
  host.__herdrReadTextFile = async (path) => writes.get(path) ?? files[path] ?? null;
  host.__herdrWriteTextFile = async (path, text) => {
    writes.set(path, text);
    return null;
  };
  const snapshot: ComponentTreeSnapshot = {
    revision: 1,
    views: [],
    droppedViews: 0,
    picker: { enabled: false, candidates: [], droppedCandidates: 0 },
  };
  const collector = {
    snapshot: () => snapshot,
    subscribe: () => () => undefined,
    setPicking: vi.fn(),
    setRecording: vi.fn(),
  };
  const actions = {
    setOverride: vi.fn(),
    clearOverrides: vi.fn(),
    highlight: vi.fn(),
    clearHighlights: vi.fn(),
    refreshTargets: vi.fn(),
  };
  return { execs, writes, collector, actions, store: createLocalDevtoolsStore(collector, actions) };
}

const alive = () => `${JSON.stringify({ at: Date.now() })}\n`;
const stale = () => `${JSON.stringify({ at: Date.now() - 60_000 })}\n`;

test.for([
  { name: "no DevTools window has run yet", files: {}, sharedExists: false },
  {
    name: "a previous DevTools window has closed",
    files: { [`${BRIDGE}/devtools.json`]: stale(), [`${HOME}/shared.json`]: "{}" },
    sharedExists: true,
  },
])(
  "opening DevTools when $name prepares its own home and launches Herdr",
  async ({ files, sharedExists }) => {
    const { execs, writes, store } = fixture(files);
    await openDevtoolsWindow(store);

    expect(execs).toEqual([
      ["/bin/mkdir", "-p", `${HOME}/mods`, `${HOME}/layouts`, `${HOME}/themes`, BRIDGE],
      ["/bin/rm", "-rf", `${HOME}/mods/${MOD__CORE_ID}`],
      ["/bin/cp", "-R", `${MAIN}/mods/${MOD__CORE_ID}`, `${HOME}/mods/${MOD__CORE_ID}`],
      ["/bin/cp", "-R", `${MAIN}/themes/.`, `${HOME}/themes/`],
      ["/usr/bin/open", "-n", "-a", "Herdr", "--env", `HERDR_APP_HOME=${HOME}`],
    ]);
    expect(JSON.parse(writes.get(`${HOME}/layouts/orca-devtools.json`) ?? "null")).toEqual({
      id: "root",
      type: "column",
      theme: "orca-dark",
      children: [
        {
          id: "devtools",
          type: "block",
          content: { mod: MOD__CORE_ID, props: { remote: true, role: MOD__DEVTOOLS_ID } },
        },
      ],
    });
    expect(writes.has(`${HOME}/shared.json`)).toBe(!sharedExists);
    await vi.waitFor(() =>
      expect(JSON.parse(writes.get(`${BRIDGE}/main.json`) ?? "{}")).toMatchObject({ open: true }),
    );
  },
);

test("running the command while DevTools is open asks it to close", async () => {
  const { execs, writes, store } = fixture({ [`${BRIDGE}/devtools.json`]: alive() });
  await openDevtoolsWindow(store);
  expect(execs).toEqual([]);
  expect(JSON.parse(writes.get(`${BRIDGE}/main.json`) ?? "{}")).toMatchObject({ open: false });
});

test.each([{ calls: 2 }, { calls: 3 }])(
  "concurrent open requests share one in-flight launch ($calls calls)",
  async ({ calls }) => {
    const { execs, store } = fixture({});
    await Promise.all(Array.from({ length: calls }, () => openDevtoolsWindow(store)));
    expect(execs.filter(([command]) => command === "/usr/bin/open")).toHaveLength(1);
    expect(execs.filter(([command]) => command === "/bin/mkdir")).toHaveLength(1);
  },
);

test.for([
  {
    name: "an open DevTools window",
    checking: false,
    files: () => ({ [`${BRIDGE}/devtools.json`]: alive() }),
    resumes: true,
  },
  {
    name: "a closed DevTools window",
    checking: false,
    files: () => ({ [`${BRIDGE}/devtools.json`]: stale() }),
    resumes: false,
  },
  {
    name: "a mod check",
    checking: true,
    files: () => ({ [`${BRIDGE}/devtools.json`]: alive() }),
    resumes: false,
  },
])("a reloaded main app resumes publishing only to $name", async ({ checking, files, resumes }) => {
  const { execs, collector, actions, store } = fixture(files());
  host.__herdrChecking = () => checking;
  await resumeDevtoolsWindow(store);
  expect(execs).toEqual([]);
  expect(collector.setRecording.mock.calls).toEqual(resumes ? [[true]] : []);
  expect(actions.refreshTargets).toHaveBeenCalledTimes(resumes ? 1 : 0);
});
