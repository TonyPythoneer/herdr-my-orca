import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import type { Context } from "@/test/stubs/gpui-kit";
import { asRecorder, theme, type Rec } from "@/test/support/recording";
import { GIT_OPTIONS } from "@/app/apis/system/git/options";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import HandoffDialog from "@/app/overlays/agent-handoff/HandoffDialog.herdr";
import HandoffAgentPicker from "@/app/overlays/agent-handoff/HandoffAgentPicker.herdr";

type ExecOptions = { cwd?: string };
type RunArgs = Record<string, unknown> | undefined;

const host = vi.hoisted(() => ({
  props: () => ({}) as Record<string, unknown>,
  exec: (_cmd: string, _args: string[], _opts?: ExecOptions): unknown => ({ code: 0 }),
  run: (_cmd: string, _args?: RunArgs) => {},
  closeOverlay: (_id?: string) => {},
  panes: () => [] as unknown[],
  agents: () => [] as unknown[],
  spaces: () => [] as unknown[],
  knownAgents: async (_options?: { on?: string | null }) => [] as unknown[],
  hc: async (_args: string[]) => ({ code: 0, stdout: "" }),
}));

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { element } = await import("@/test/support/recording");
  return { View: class View {}, div: element("div"), svg: element("svg") };
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { element } = await import("@/test/support/recording");
  return {
    v_flex: element("v_flex"),
    h_flex: element("h_flex"),
    Button: { new: (id: string) => element("Button")().id(id) },
  };
});
vi.mock("@/test/stubs/herdr.ts", async () => {
  const { theme } = await import("@/test/support/recording");
  return {
    run: (cmd: string, args?: RunArgs) => host.run(cmd, args),
    props: () => host.props(),
    closeOverlay: (id?: string) => host.closeOverlay(id),
    theme: () => theme,
    panes: () => host.panes(),
    agents: () => host.agents(),
    knownAgents: (options?: { on?: string | null }) => host.knownAgents(options),
    spaces: () => host.spaces(),
    hc: (args: string[]) => host.hc(args),
    exec: async (cmd: string, args?: string[], opts?: ExecOptions) =>
      host.exec(cmd, args ?? [], opts),
  };
});
vi.mock("@/app/apis/system/clipboard.ts", () => ({ copyText: () => {} }));

function recOf(value: unknown): Rec {
  const rec = asRecorder(value);
  if (!rec) throw new Error("render did not produce a recording");
  assert.deepEqual(duplicateRecordedIds(rec), []);
  return rec;
}

test.each([{ action: "executeHandoff" }, { action: "executeFork" }] as const)(
  "$action clears busy and reports when launching throws, then retries",
  async ({ action }) => {
    const closed: unknown[] = [];
    let failing = true;
    host.run = () => {
      if (failing) throw new Error("launch exploded");
    };
    host.closeOverlay = (id) => closed.push(id);
    host.exec = () => ({ code: 1, stdout: "", stderr: "" });
    const view = new HandoffDialog() as never as {
      busy: boolean;
      statusMessage: string;
      executeHandoff(cx: Context): Promise<void>;
      executeFork(cx: Context): Promise<void>;
    };
    const cx = { notify() {} } as Context;
    await view[action](cx);
    assert.equal(view.busy, false);
    assert.equal(view.statusMessage, "launch exploded");
    assert.deepEqual(closed, []);
    failing = false;
    await view[action](cx);
    assert.equal(closed.length, 1);
  },
);

test("fork launches once after Git probes, with the original folder and prompt", async () => {
  for (const [cwd, top, branch, name] of [
    ["/repo", 0, "topic\n", "Fork: topic-fork"],
    ["/repo", 0, "", "Fork: session-fork"],
    ["/repo", 0, null, "Fork: main-fork"],
    ["/repo", 1, null, "Session Fork"],
    ["", 1, null, "Session Fork"],
  ] as const) {
    const events: unknown[] = [];
    host.props = () => ({ overlay: "dialog" });
    host.exec = (cmd, args, opts) => {
      assert.equal(cmd, "git");
      assert.equal(opts?.cwd, cwd);
      const subcommand = args.slice(GIT_OPTIONS.length)[0];
      events.push(subcommand);
      if (subcommand === "rev-parse") return { code: top, stdout: cwd };
      if (branch === null) throw Error("unavailable");
      return { code: 0, stdout: branch };
    };
    host.run = (cmd, args) => {
      events.push([cmd, args]);
    };
    host.closeOverlay = (id) => {
      events.push(id);
    };
    const view = Object.assign(new HandoffDialog(), {
      cwd,
      capturedText: "progress",
      sourceAgent: "codex",
    });
    const cx = { notify: () => events.push("notify") };
    await view.executeFork(cx as unknown as Context);
    await view.executeFork(cx as unknown as Context);
    const probes = cwd ? ["rev-parse"] : [];
    if (cwd && top === 0) probes.push("branch");
    assert.deepEqual(events, [
      "notify",
      ...probes,
      ["tab.new", { name, folder: cwd || undefined, task: view.getForkPrompt() }],
      "dialog",
    ]);
  }
});

test("handoff picker, copy delay and busy fork footer reflect dialog state", async () => {
  const view = Object.assign(new HandoffDialog(), {
    action: "handoff",
    cwd: "/repo",
    capturedText: "progress",
    sourceAgent: "codex",
    selectedAgentIndex: 1,
    statusMessage: "ready",
  });
  const events: unknown[] = [];
  host.props = () => ({ overlay: "dialog" });
  host.closeOverlay = (id) => {
    events.push(id);
  };
  const cx = {
    notify() {},
    timer: {
      after(ms: number, fn: () => void) {
        events.push(ms);
        fn();
      },
    },
  };
  const render = () => JSON.stringify(recOf(view.render(cx as unknown as Context)));
  assert.match(render(), /agent-handoff--target-agent-selection-item-opencode/);
  assert.match(render(), /Start Session/);
  await view.copyCurrentPrompt(cx as unknown as Context);
  assert.deepEqual(events, [600, "dialog"]);
  assert.match(render(), /Copied!/);
  view.action = "fork";
  assert.doesNotMatch(render(), /agent-handoff--target-agent-selection-item-/);
  assert.match(render(), /Start Fork/);
  view.busy = true;
  assert.match(render(), /Launching…/);
});

test("agent picker rows in one render select only their own agent", () => {
  const view = Object.assign(new HandoffDialog(), {
    agentCatalog: [
      { id: "codex", name: "Codex" },
      { id: "claude", name: "Claude" },
    ],
    selectedAgentIndex: -1,
  });
  let notifications = 0;
  const tree = recOf(
    HandoffAgentPicker({
      agents: view.agentCatalog,
      selectedIndex: view.selectedAgentIndex,
      onSelect: (index, cx) => view.selectAgent(index, cx),
    }),
  );
  const rows = tree.kids?.flatMap((node) => node.kids ?? []) ?? [];
  assert.equal(rows.length, 2);
  for (const [index, row] of rows.entries()) {
    const click = row.fns?.on_click?.[0];
    assert.ok(click);
    click({}, { notify: () => notifications++ });
    assert.equal(view.selectedAgentIndex, index);
    assert.equal(notifications, index + 1);
  }
});

test("closing the dialog cancels the pending copy-close timer, and a second copy replaces it", async () => {
  const view = Object.assign(new HandoffDialog(), {
    action: "handoff",
    cwd: "/repo",
    capturedText: "progress",
    sourceAgent: "codex",
  });
  const closed: unknown[] = [];
  host.props = () => ({ overlay: "dialog" });
  host.closeOverlay = (id) => {
    closed.push(id);
  };
  const tasks: { cancelled: boolean; fire: () => void; cancel: () => void }[] = [];
  const cx = {
    notify() {},
    timer: {
      after(_ms: number, fn: () => void) {
        const task = {
          cancelled: false,
          fire: () => {
            if (!task.cancelled) fn();
          },
          cancel: () => {
            task.cancelled = true;
          },
        };
        tasks.push(task);
        return task;
      },
    },
  };
  await view.copyCurrentPrompt(cx as unknown as Context);
  await view.copyCurrentPrompt(cx as unknown as Context);
  assert.deepEqual(
    tasks.map((task) => task.cancelled),
    [true, false],
  );
  view.close();
  assert.equal(tasks[1].cancelled, true);
  for (const task of tasks) task.fire();
  assert.deepEqual(closed, []);
});

test("closing before discovery or capture resolves writes no state and does not notify", async () => {
  const view = new HandoffDialog();
  view.terminal = "term";
  const notified: unknown[] = [];
  const jobs: Promise<unknown>[] = [];
  const taskCx = { notify: () => notified.push("notify") };
  const cx = {
    spawn(job: (taskCx: unknown) => Promise<unknown>) {
      jobs.push(job(taskCx));
    },
  };
  const release: (() => void)[] = [];
  host.knownAgents = () =>
    new Promise((resolve) =>
      release.push(() => resolve([{ key: "x", name: "X", installed: true, run: ["x"] }])),
    );
  host.hc = () =>
    new Promise((resolve) => release.push(() => resolve({ code: 0, stdout: "captured" })));
  view.loadAgentCatalog(cx as never);
  view.startCapture(cx as never);
  const before = [view.agentCatalog, view.capturedText, view.statusMessage];
  view.close();
  for (const resolve of release) resolve();
  await Promise.all(jobs);
  assert.deepEqual(notified, []);
  assert.deepEqual([view.agentCatalog, view.capturedText, view.statusMessage], before);
});
