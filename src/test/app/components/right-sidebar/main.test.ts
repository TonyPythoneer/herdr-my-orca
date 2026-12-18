import { APP_NAME } from "@/settings/definitions/app";
import { APP_PREFIX } from "@/settings/definitions/app";
import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import RightSidebarHeader from "@/app/components/right-sidebar/RightSidebarHeader.herdr";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import { VIEW_REVEALS } from "@/app/components/right-sidebar/right-sidebar-tool-views";
import { staticConfigFiles } from "@/vite-plus/tasks/deploy/static-config";

type RecordedNode = { n: string; a: unknown[]; c: [string, unknown][] };
type Spawn = (cx: { notify: () => void }) => unknown;

const harness = vi.hoisted(() => {
  type Node = { __node: RecordedNode };
  type Builder = Node & Record<string, unknown>;
  const state = {
    calls: [] as Array<[string, unknown[]]>,
    spawned: [] as Spawn[],
    exec: vi.fn(
      async (
        _command: string,
        _args: string[],
        _options: { cwd?: string; on?: string | null },
      ) => ({
        code: 0,
        stdout: "/repo\n",
        stderr: "",
      }),
    ),
    spaces: null as unknown,
    panes: null as unknown,
    focus: null as unknown,
    layout: null as unknown,
    commandQueue: [] as Array<string | null>,
    notifications: 0,
  };
  const clean = (value: unknown): unknown => {
    if (typeof value === "function") return "fn";
    if (value && typeof value === "object") {
      const node = (value as Node).__node;
      if (node) return node;
      if (Array.isArray(value)) return value.map(clean);
      return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, clean(child)]));
    }
    return value;
  };
  const element = (name: string, args: unknown[] = []): Builder => {
    const recorded: RecordedNode = { n: name, a: args.map(clean), c: [] };
    const proxy = new Proxy({ __node: recorded } as Builder, {
      get(target, key) {
        if (key === "__node") return target.__node;
        if (key === "then" || typeof key === "symbol") return undefined;
        return (...values: unknown[]) => {
          state.calls.push([String(key), values]);
          if (key === "when") {
            if (values[0]) (values[1] as (node: Builder) => unknown)(proxy);
            return proxy;
          }
          if (key === "hover") {
            const hover = element("hover");
            (values[0] as (node: Builder) => unknown)(hover);
            recorded.c.push(["hover", hover.__node]);
            return proxy;
          }
          recorded.c.push([String(key), values.map(clean)]);
          return proxy;
        };
      },
    });
    return proxy;
  };
  return { state, element };
});

vi.mock("@/test/stubs/gpui-kit.ts", () => ({
  View: class {},
  div: () => harness.element("div"),
  svg: (path: string) => harness.element("svg", [path]),
}));
vi.mock("@/test/stubs/gpui-base.ts", () => ({
  Button: { new: (id: string) => harness.element("Button.new", [id]) },
  h_flex: () => harness.element("h_flex"),
}));
vi.mock("@/test/stubs/herdr.ts", () => ({
  theme: () => ({ foreground: "#112233", muted: "#muted" }),
  run: (name: string, args?: unknown) => harness.state.calls.push([name, [args]]),
  layout: () => harness.state.layout,
  panes: () => harness.state.panes,
  spaces: () => harness.state.spaces,
  focused: () => harness.state.focus,
  exec: (...args: Parameters<typeof harness.state.exec>) => harness.state.exec(...args),
  nextCommand: () => {
    const command = harness.state.commandQueue.shift();
    return command === undefined
      ? new Promise<string>(() => {})
      : Promise.resolve(command as string);
  },
}));

const REPO = { code: 0, stdout: "/repo\n", stderr: "" };
const NOT_REPO = { code: 128, stdout: "", stderr: "fatal" };
const CHECK_TTL = 5000;
let now = 1_000_000;

function folderOf(id: string, folder: string, machine: string | null = null) {
  return { id, folder, machine, active: true };
}

function context() {
  return {
    spawn: (job: Spawn) => {
      harness.state.spawned.push(job);
      return undefined;
    },
    notify: () => {
      harness.state.notifications += 1;
    },
  } as never;
}

function render() {
  const result = new RightSidebarHeader().render(context()) as unknown as { __node: RecordedNode };
  assert.deepEqual(duplicateRecordedIds(result.__node), []);
  return result;
}

function record(node: unknown): unknown {
  if (node && typeof node === "object" && "__node" in node)
    return (node as { __node: RecordedNode }).__node;
  return node;
}

function descend(node: unknown, predicate: (value: RecordedNode) => boolean): RecordedNode | null {
  if (!node || typeof node !== "object") return null;
  const current = record(node);
  if (!current || typeof current !== "object" || !("n" in current)) return null;
  const typed = current as RecordedNode;
  if (predicate(typed)) return typed;
  for (const [, args] of typed.c) {
    const found = descend(args, predicate);
    if (found) return found;
  }
  return null;
}

function buttons(node = record(render())): RecordedNode[] {
  const found: RecordedNode[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== "object") return;
    const raw = record(value);
    if (!raw || typeof raw !== "object" || !("n" in raw)) return;
    const typed = raw as RecordedNode;
    if (typed.n === "Button.new") found.push(typed);
    typed.c.forEach(([, args]) => visit(args));
  };
  visit(node);
  return found;
}

function buttonIds(node?: unknown): string[] {
  return buttons(node).map((button) =>
    String(button.a[0]).replace(/^right-sidebar-header--panel-toggle-button-/, ""),
  );
}

async function drain(job: Spawn): Promise<void> {
  await job({
    notify: () => {
      harness.state.notifications += 1;
    },
  });
}

function arrange({
  spaces = [],
  panes = [],
  focus = null,
  active = "right-sidebar-explorer",
  layoutPresent = true,
}: {
  spaces?: unknown;
  panes?: unknown;
  focus?: unknown;
  active?: string;
  layoutPresent?: boolean;
} = {}): void {
  harness.state.spaces = spaces;
  harness.state.panes = panes;
  harness.state.focus = focus;
  harness.state.layout = layoutPresent
    ? { id: "root", children: [{ id: "right-sidebar-content", active }] }
    : undefined;
}

beforeEach(() => {
  harness.state.calls.length = 0;
  harness.state.spawned.length = 0;
  harness.state.notifications = 0;
  harness.state.commandQueue.length = 0;
  harness.state.exec.mockReset();
  harness.state.exec.mockResolvedValue(REPO);
  now = 1_000_000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  arrange();
  render();
});

function renderWithContext(cx: ReturnType<typeof context>): void {
  new RightSidebarHeader().render(cx);
}

function renderWithContextResult(): unknown {
  return render();
}

test("all 13 working-directory locations compute the correct git cwd", async () => {
  const locations: Record<
    string,
    {
      spaces?: unknown[] | null;
      panes?: unknown[] | null;
      focus?: unknown;
    }
  > = {
    noSpaceNoFocus: { spaces: null, panes: null },
    paneCwd: {
      spaces: [folderOf("s1", "/proj")],
      focus: { pane: "p1", cwd: "/ignored" },
      panes: [{ pane: "p1", cwd: "/proj/src" }],
    },
    focusCwdOnly: { spaces: [folderOf("s1", "/proj")], focus: { pane: "p9", cwd: "/proj/lib" } },
    outsideProject: {
      spaces: [folderOf("s1", "/proj")],
      focus: { pane: "p1" },
      panes: [{ pane: "p1", cwd: "/tmp" }],
    },
    siblingPrefix: {
      spaces: [folderOf("s1", "/proj")],
      focus: { pane: "p1" },
      panes: [{ pane: "p1", cwd: "/proj2" }],
    },
    sameAsProject: {
      spaces: [folderOf("s1", "/proj")],
      focus: { pane: "p1" },
      panes: [{ pane: "p1", cwd: "/proj" }],
    },
    projectOnly: { spaces: [folderOf("s1", "/proj")] },
    liveOnly: { focus: { pane: "p1", cwd: "/live" } },
    spaceMachine: { spaces: [folderOf("s1", "/proj", "box")], focus: { pane: "p1", cwd: "/proj" } },
    hostTerminal: {
      spaces: [folderOf("s1", "/proj")],
      focus: { pane: null, terminal: "hostA/term", cwd: "/remote" },
    },
    hostTerminalNoSlash: {
      spaces: [folderOf("s1", "/proj")],
      focus: { pane: null, terminal: "term", cwd: "/remote" },
    },
    hostTerminalNone: { spaces: [folderOf("s1", "/proj")], focus: { pane: null, cwd: "/remote" } },
    inactiveSpaceIgnored: {
      spaces: [{ id: "s2", folder: "/other", machine: null, active: false }],
      focus: { pane: "p1", cwd: "/live" },
    },
  };
  for (const [name, scenario] of Object.entries(locations)) {
    arrange();
    renderWithContext(context());
    arrange(scenario);
    harness.state.spawned.length = 0;
    harness.state.exec.mockClear();
    const cx = context();
    renderWithContext(cx);
    for (const job of harness.state.spawned.splice(0)) await drain(job);
    const spawnedJob = harness.state.exec.mock.calls[0];
    const seen = spawnedJob
      ? { cmd: spawnedJob[0], tail: spawnedJob[1].slice(-2), options: spawnedJob[2] }
      : null;
    // Verify we get the expected git cwd based on scenario
    // Actual behavior:
    // 1. If focus has pane AND focus has cwd AND that pane exists in panes array, use pane's cwd from panes array
    // 2. Else if focus has pane AND focus has cwd, use focus cwd
    // 3. Else if space exists, use space folder
    // 4. Else if focus has cwd, use focus cwd
    // 5. Else no check
    if (
      scenario.focus &&
      typeof scenario.focus === "object" &&
      "pane" in scenario.focus &&
      scenario.focus.pane &&
      "cwd" in scenario.focus
    ) {
      const paneId = (scenario.focus as { pane: string }).pane;
      const pane = Array.isArray(scenario.panes)
        ? scenario.panes.find((p: unknown) => (p as { pane?: string }).pane === paneId)
        : null;
      if (pane && typeof pane === "object" && "cwd" in pane) {
        // Pane found in panes array - use its cwd
        const paneCwd = (pane as { cwd: string }).cwd;
        assert.ok(seen, `${name}: should have spawned a git check`);
        assert.deepEqual(seen?.options?.cwd, paneCwd, `${name}: git cwd should be the pane cwd`);
      } else {
        // Pane not found, but focus has cwd
        const focusCwd = (scenario.focus as { cwd: string }).cwd;
        assert.ok(seen, `${name}: should have spawned a git check`);
        assert.deepEqual(
          seen?.options?.cwd,
          focusCwd,
          `${name}: git cwd should be the focus cwd (pane not found)`,
        );
      }
    } else if (scenario.spaces && Array.isArray(scenario.spaces) && scenario.spaces.length > 0) {
      // No focus pane with cwd, use space folder
      const folder = (scenario.spaces[0] as { folder?: string }).folder;
      if (folder) {
        assert.ok(seen, `${name}: should have spawned a git check`);
        assert.deepEqual(seen?.options?.cwd, folder, `${name}: git cwd should be the space folder`);
      }
    } else if (scenario.focus && typeof scenario.focus === "object" && "cwd" in scenario.focus) {
      // No space, but focus has cwd (e.g., host terminal)
      const focusCwd = (scenario.focus as { cwd: string }).cwd;
      assert.ok(seen, `${name}: should have spawned a git check`);
      assert.deepEqual(seen?.options?.cwd, focusCwd, `${name}: git cwd should be the focus cwd`);
    } else {
      // No space, no focus cwd - no git check
      assert.equal(seen, null, `${name}: no git check should be spawned`);
    }
    harness.state.spawned.length = 0;
  }
});

test("repo, folder, and SSH tool IDs match expected behavior", async () => {
  const shown: Record<string, string[]> = {};
  const states = [
    ["repo", REPO, { spaces: [folderOf("s1", "/repo")], focus: { pane: "p1", cwd: "/repo" } }],
    [
      "folder",
      NOT_REPO,
      { spaces: [folderOf("s1", "/folder")], focus: { pane: "p1", cwd: "/folder" } },
    ],
    [
      "sshRepo",
      REPO,
      { spaces: [folderOf("s1", "/ssh", "box")], focus: { pane: "p1", cwd: "/ssh" } },
    ],
    [
      "hostTerminal",
      REPO,
      {
        ...{
          spaces: [folderOf("s1", "/host")],
          focus: { pane: null, terminal: "hostA/term", cwd: "/host" },
        },
      },
    ],
  ] as const;
  for (const [name, answer, scenario] of states) {
    arrange(scenario);
    harness.state.exec.mockResolvedValue(answer);
    harness.state.spawned.length = 0;
    renderWithContext(context());
    const spawnedJob = harness.state.spawned.shift();
    if (spawnedJob) await drain(spawnedJob);
    shown[name] = buttonIds(record(renderWithContextResult()));
  }
  // Verify expected button IDs for each state
  assert.ok(shown.repo.includes("files"));
  assert.ok(shown.repo.includes("agents"));
  assert.ok(shown.repo.includes("changes"));
  assert.ok(shown.repo.includes("checks"));
  assert.ok(shown.folder.includes("files"));
  assert.ok(shown.folder.includes("agents"));
  assert.ok(shown.folder.includes("workspaces"));
  assert.ok(shown.folder.includes("pr-checks-tab"));
  assert.ok(shown.sshRepo.includes("files"));
  assert.ok(shown.sshRepo.includes("agents"));
  assert.ok(shown.sshRepo.includes("changes"));
  assert.ok(shown.sshRepo.includes("checks"));
  assert.ok(shown.sshRepo.includes("ports"));
  assert.ok(shown.hostTerminal.includes("files"));
  assert.ok(shown.hostTerminal.includes("agents"));
  assert.ok(shown.hostTerminal.includes("changes"));
  assert.ok(shown.hostTerminal.includes("checks"));
  assert.ok(shown.hostTerminal.includes("ports"));
});

test("render trees produce valid output for folder and repo states", async () => {
  const states = [
    ["folderFilesActive", NOT_REPO, "right-sidebar-explorer"],
    ["folderWorkspacesActive", NOT_REPO, "right-sidebar-attached-worktrees"],
    ["repoChangesActive", REPO, "right-sidebar-source-control"],
  ] as const;
  for (const [name, answer, active] of states) {
    arrange({
      spaces: [folderOf("s1", `/golden-${name}`, "box")],
      panes: [{ pane: "p1", cwd: `/golden-${name}` }],
      focus: { pane: "p1", cwd: `/golden-${name}` },
      active,
    });
    harness.state.exec.mockResolvedValue(answer);
    harness.state.spawned.length = 0;
    render();
    const spawnedJob = harness.state.spawned.shift();
    if (spawnedJob) await drain(spawnedJob);
    const tree = record(render());
    assert.ok(tree, `${name}: render should produce a tree`);
    assert.equal(typeof tree, "object");
    // Verify the tree has the expected structure
    const root = tree as RecordedNode;
    assert.equal(root.n, "h_flex");
    assert.ok(root.c.length > 0);
    // Check that buttons are present
    const ids = buttonIds(tree);
    assert.ok(ids.length > 0, `${name}: should have panel toggle buttons`);
  }
});

test("a rejected git check resolves as a folder and repaints once", async () => {
  arrange({ spaces: [folderOf("s1", "/reject")], focus: { pane: "p1", cwd: "/reject" } });
  harness.state.exec.mockRejectedValue(new Error("spawn failed"));
  harness.state.spawned.length = 0;
  render();
  assert.ok(buttonIds(record(render())).includes("changes"));
  const spawnedJob = harness.state.spawned.shift();
  assert.ok(spawnedJob);
  await drain(spawnedJob!);
  assert.equal(harness.state.notifications, 1);
  assert.ok(buttonIds(record(render())).includes("workspaces"));
});

test("git checks use the complete read-only command arguments", async () => {
  arrange({ spaces: [folderOf("s1", "/read-only")], focus: { pane: "p1", cwd: "/read-only" } });
  harness.state.spawned.length = 0;
  render();
  const spawnedJob = harness.state.spawned.shift();
  assert.ok(spawnedJob);
  await drain(spawnedJob!);
  assert.deepEqual(harness.state.exec.mock.calls[0], [
    "git",
    [
      "--no-optional-locks",
      "-c",
      "core.fsmonitor=false",
      "-c",
      "diff.autoRefreshIndex=false",
      "rev-parse",
      "--show-toplevel",
    ],
    { cwd: "/read-only", on: null },
  ]);
});

test("git check cache expires after five seconds and repaints only when its answer changes", async () => {
  arrange({ spaces: [folderOf("s1", "/cache")], focus: { pane: "p1", cwd: "/cache" } });
  harness.state.exec
    .mockResolvedValueOnce(REPO)
    .mockResolvedValueOnce(REPO)
    .mockResolvedValueOnce(NOT_REPO);
  harness.state.spawned.length = 0;
  render();
  const first = harness.state.spawned.shift();
  assert.ok(first);
  render();
  assert.equal(harness.state.spawned.length, 0);
  await drain(first!);
  now += CHECK_TTL;
  render();
  assert.equal(harness.state.spawned.length, 0);
  now += 1;
  render();
  const sameAnswer = harness.state.spawned.shift();
  assert.ok(sameAnswer);
  await drain(sameAnswer!);
  assert.equal(harness.state.notifications, 1);
  now += CHECK_TTL + 1;
  render();
  const changedAnswer = harness.state.spawned.shift();
  assert.ok(changedAnswer);
  await drain(changedAnswer!);
  assert.equal(harness.state.notifications, 2);
  assert.equal(harness.state.exec.mock.calls.length, 3);
});

test("a known folder answer stays visible while its expired check refreshes", async () => {
  arrange({ spaces: [folderOf("s1", "/refresh")], focus: { pane: "p1", cwd: "/refresh" } });
  harness.state.exec.mockResolvedValueOnce(NOT_REPO);
  harness.state.spawned.length = 0;
  render();
  const initialSpawn = harness.state.spawned.shift();
  assert.ok(initialSpawn);
  await drain(initialSpawn!);
  assert.ok(buttonIds(record(render())).includes("workspaces"));

  now += CHECK_TTL + 1;
  let resolveRefresh: ((value: typeof REPO) => void) | undefined;
  harness.state.exec.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveRefresh = resolve;
      }),
  );
  harness.state.spawned.length = 0;
  render();
  const refresh = harness.state.spawned.shift();
  assert.ok(refresh);
  const pendingRefresh = drain(refresh!);
  assert.ok(buttonIds(record(render())).includes("workspaces"));
  resolveRefresh?.(NOT_REPO);
  await pendingRefresh;
});

test("a changed target restarts a pending check and drops the stale answer", async () => {
  arrange({ spaces: [folderOf("s1", "/stale-a")], focus: { pane: "p1", cwd: "/stale-a" } });
  let resolveA: ((value: typeof REPO) => void) | undefined;
  let resolveB: ((value: typeof REPO) => void) | undefined;
  harness.state.exec
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveA = resolve;
        }),
    )
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveB = resolve;
        }),
    );
  harness.state.spawned.length = 0;
  render();
  const first = harness.state.spawned.shift();
  arrange({ spaces: [folderOf("s1", "/stale-b")], focus: { pane: "p1", cwd: "/stale-b" } });
  render();
  const second = harness.state.spawned.shift();
  assert.ok(first && second);
  const pendingA = drain(first!);
  resolveA?.(REPO);
  await pendingA;
  assert.equal(harness.state.notifications, 0);
  const pendingB = drain(second!);
  resolveB?.(REPO);
  await pendingB;
  assert.equal(harness.state.notifications, 1);
  assert.equal(harness.state.exec.mock.calls.length, 2);
});

test("no folder is a resolved non-repo and null pane/space lists are safe", () => {
  arrange({ spaces: null, panes: null, focus: null });
  harness.state.exec.mockClear();
  harness.state.spawned.length = 0;
  const tree = record(render());
  assert.equal(harness.state.exec.mock.calls.length, 0);
  assert.deepEqual(buttonIds(tree), ["files", "agents", "workspaces", "pr-checks-tab"]);
  arrange({
    spaces: [folderOf("s1", "/focus")],
    panes: null,
    focus: { pane: "p1", cwd: "/focus" },
  });
  harness.state.spawned.length = 0;
  render();
  assert.equal(harness.state.spawned.length, 1);
});

test("a missing panel stack uses the default active tab without a default-tool spawn", () => {
  arrange({ layoutPresent: false });
  harness.state.spawned.length = 0;
  render();
  assert.equal(harness.state.spawned.length, 0);
});

test("gated active tabs fall back asynchronously, and visible tabs do not", async () => {
  arrange({
    spaces: [folderOf("s1", "/fallback")],
    focus: { pane: "p1", cwd: "/fallback" },
    active: "right-sidebar-source-control",
  });
  harness.state.exec.mockResolvedValue(NOT_REPO);
  harness.state.spawned.length = 0;
  render();
  const spawnedJob = harness.state.spawned.shift();
  assert.ok(spawnedJob);
  await drain(spawnedJob!);
  harness.state.spawned.length = 0;
  harness.state.calls.length = 0;
  render();
  assert.equal(
    harness.state.calls.some(([name]) => name === "layout.select"),
    false,
  );
  const defaultToolSpawn = harness.state.spawned.find((job) => job.length === 0);
  assert.ok(defaultToolSpawn);
  defaultToolSpawn!({
    notify: () => {
      harness.state.notifications += 1;
    },
  });
  assert.deepEqual(
    harness.state.calls.filter(([name]) => name === "layout.select").map(([, args]) => args),
    [[{ stack: "right-sidebar-content", child: "right-sidebar-explorer" }]],
  );

  arrange({
    spaces: [folderOf("s1", "/visible")],
    focus: { pane: "p1", cwd: "/visible" },
    active: "right-sidebar-attached-worktrees",
  });
  harness.state.exec.mockResolvedValue(NOT_REPO);
  harness.state.spawned.length = 0;
  render();
  const visibleSpawn = harness.state.spawned.shift();
  if (visibleSpawn) await drain(visibleSpawn);
  harness.state.spawned.length = 0;
  render();
  assert.equal(
    harness.state.spawned.some((job) => job.length === 0),
    false,
  );
});

test("a throwing repo check clears pending and retries after the TTL", async () => {
  arrange({
    spaces: [folderOf("s1", "/retry-repo")],
    focus: { pane: "p1", cwd: "/retry-repo" },
  });
  harness.state.exec.mockRejectedValueOnce(new Error("git exploded"));
  harness.state.spawned.length = 0;
  render();
  const first = harness.state.spawned.shift();
  assert.ok(first);
  await drain(first!);
  harness.state.spawned.length = 0;
  render();
  assert.equal(harness.state.spawned.length, 0);
  now = now + CHECK_TTL + 1;
  harness.state.exec.mockResolvedValue(REPO);
  render();
  const retry = harness.state.spawned.shift();
  assert.ok(retry);
  await drain(retry!);
  assert.ok(buttonIds(record(render())).includes("changes"));
});

test("the default tool fallback is requested only once across renders", async () => {
  arrange({
    spaces: [folderOf("s1", "/fallback-once")],
    focus: { pane: "p1", cwd: "/fallback-once" },
    active: "right-sidebar-source-control",
  });
  harness.state.exec.mockResolvedValue(NOT_REPO);
  const header = new RightSidebarHeader();
  harness.state.spawned.length = 0;
  header.render(context());
  const check = harness.state.spawned.shift();
  assert.ok(check);
  await drain(check!);
  harness.state.spawned.length = 0;
  header.render(context());
  header.render(context());
  header.render(context());
  const fallbacks = harness.state.spawned.filter((job) => job.length === 0);
  assert.equal(fallbacks.length, 1);
});

test("view commands run in order, unknown commands repaint, and empty commands are ignored", async () => {
  harness.state.commandQueue.push("search", "agents", null, "ports");
  harness.state.spawned.length = 0;
  new RightSidebarHeader().init({}, context());
  const loop = harness.state.spawned.shift();
  assert.ok(loop);
  const running = drain(loop!);
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(
    harness.state.calls.filter(
      ([name]) =>
        name === "layout.show" || name === "layout.select" || name === `${APP_PREFIX}-files.search`,
    ),
    [
      ["layout.show", [{ id: "right-sidebar" }]],
      ["layout.select", [{ stack: "right-sidebar-content", child: "right-sidebar-explorer" }]],
      [`${APP_PREFIX}-files.search`, [undefined]],
      ["layout.show", [{ id: "right-sidebar" }]],
      ["layout.select", [{ stack: "right-sidebar-content", child: "right-sidebar-ports" }]],
    ],
  );
  assert.equal(harness.state.notifications, 3);
  void running;
});

test("panel controls expose their IDs, labels, roles, selected state, and click handlers", () => {
  arrange({
    spaces: [folderOf("s1", "/controls")],
    focus: { pane: "p1", cwd: "/controls" },
    active: "right-sidebar-source-control",
  });
  harness.state.exec.mockResolvedValue(REPO);
  harness.state.spawned.length = 0;
  render();
  const spawnedJob = harness.state.spawned.shift();
  assert.ok(spawnedJob);
  return drain(spawnedJob!).then(() => {
    harness.state.calls.length = 0;
    const root = record(render()) as RecordedNode;
    const controls = buttons(root);
    assert.deepEqual(
      controls.map(({ a }) => a[0]),
      [
        "right-sidebar-header--panel-toggle-button-files",
        "right-sidebar-header--panel-toggle-button-agents",
        "right-sidebar-header--panel-toggle-button-changes",
        "right-sidebar-header--panel-toggle-button-checks",
      ],
    );
    for (const control of controls) {
      const calls = control.c;
      assert.ok(calls.some(([name, args]) => name === "role" && args[0] === "button"));
      assert.ok(calls.some(([name]) => name === "accessibility_label"));
      assert.ok(calls.some(([name, args]) => name === "on_click" && args[0] === "fn"));
    }
    assert.ok(
      controls.some(
        ({ a, c }) =>
          a[0] === "right-sidebar-header--panel-toggle-button-changes" &&
          c.some(([name, args]) => name === "selected" && args[0] === true),
      ),
    );
    const clickHandlers = harness.state.calls
      .filter(([name]) => name === "on_click")
      .map(([, args]) => args[0]);
    assert.equal(clickHandlers.length, controls.length);
    harness.state.calls.length = 0;
    const firstHandler = clickHandlers[0];
    assert.equal(typeof firstHandler, "function");
    (firstHandler as (event: unknown, cx: unknown) => void)({}, context());
    const firstAction = harness.state.calls.filter(([name]) => name === "layout.select");
    harness.state.calls.length = 0;
    const secondHandler = clickHandlers[1];
    assert.equal(typeof secondHandler, "function");
    (secondHandler as (event: unknown, cx: unknown) => void)({}, context());
    const secondAction = harness.state.calls.filter(([name]) => name === "layout.select");
    assert.equal(firstAction.length, 1);
    assert.equal(secondAction.length, 1);
    assert.notDeepEqual(firstAction, secondAction);
  });
});

test("sidebar view trigger left mouse down stops propagation without selecting; click selects once", () => {
  arrange({
    spaces: [folderOf("s1", "/controls")],
    focus: { pane: "p1", cwd: "/controls" },
    active: "right-sidebar-source-control",
  });
  harness.state.exec.mockResolvedValue(REPO);
  harness.state.spawned.length = 0;
  render();
  for (const job of harness.state.spawned.splice(0)) void drain(job);

  const downHandlers = harness.state.calls
    .filter(([name]) => name === "on_mouse_down")
    .map(([, args]) => args[1] as (event: unknown, cx: { stop_propagation(): void }) => void);
  const clickHandlers = harness.state.calls
    .filter(([name]) => name === "on_click")
    .map(([, args]) => args[0] as (event: unknown, cx: unknown) => void);
  assert.ok(downHandlers.length > 0, "no on_mouse_down handlers recorded");
  assert.ok(clickHandlers.length > 0, "no on_click handlers recorded");

  harness.state.calls.length = 0;
  const stopped = vi.fn();
  downHandlers[0]({}, { stop_propagation: stopped });
  assert.equal(stopped.mock.calls.length, 1);
  assert.equal(
    harness.state.calls.filter(([name]) => name === "layout.select").length,
    0,
    "left mouse down must not run layout.select",
  );

  harness.state.calls.length = 0;
  clickHandlers[0]({}, context());
  const selects = harness.state.calls.filter(([name]) => name === "layout.select");
  assert.equal(selects.length, 1, "click must run layout.select exactly once");
  assert.equal(selects[0]?.[1]?.[0].stack, "right-sidebar-content");
  assert.ok(
    typeof selects[0]?.[1]?.[0].child === "string" && selects[0]?.[1]?.[0].child.length > 0,
  );
});

test(`every bridged ${APP_NAME} header key names a registered view reveal`, () => {
  const keys = JSON.parse(String(staticConfigFiles().get("keys.json"))) as {
    [`layout:${APP_PREFIX}`]: Record<string, unknown>;
  };
  const bridged = Object.values(keys[`layout:${APP_PREFIX}`])
    .filter((action) => String(action).startsWith(`${APP_PREFIX}.right-sidebar-header--`))
    .map((action) => String(action).slice(`${APP_PREFIX}.right-sidebar-header--`.length));
  assert.ok(bridged.length >= 4);
  for (const view of bridged) assert.ok(Object.hasOwn(VIEW_REVEALS, view), `${view} has no reveal`);
});
