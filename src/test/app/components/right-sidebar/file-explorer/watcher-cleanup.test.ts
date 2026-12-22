import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import type { AsyncContext } from "@/test/stubs/gpui-kit";

const host = vi.hoisted(() => ({ watches: [] as { cancelled: boolean; fire(): void }[] }));

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  watchFolder: () => {
    let resolve: () => void = () => undefined;
    const watch = Object.assign(
      new Promise<void>((done) => {
        resolve = done;
      }),
      {
        cancelled: false,
        cancel() {
          watch.cancelled = true;
        },
        fire() {
          resolve();
        },
      },
    );
    host.watches.push(watch);
    return watch;
  },
}));

vi.mock("@/test/stubs/gpui-base.ts", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  EditorState: {
    new: (options: { value: string }) => ({
      value: () => options.value,
      release() {},
      on() {},
    }),
  },
}));

const { default: Files } = await import("@/app/components/right-sidebar/file-explorer/Files.herdr");

const WORKSPACE_KEY = '{"cwd":"/repo","on":null,"space":"s1"}';

beforeEach(() => {
  vi.stubGlobal("__herdrSpaces", () => [
    { id: "s1", active: true, machine: null, folder: "/repo" },
  ]);
});

afterEach(() => {
  host.watches.length = 0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Job = (cx: AsyncContext) => unknown;

function jobContext(): { cx: AsyncContext; run: () => unknown[] } {
  const jobs: Job[] = [];
  const cx = {
    spawn: (job: Job) => {
      jobs.push(job);
    },
    notify: () => undefined,
  } as unknown as AsyncContext;
  return { cx, run: () => jobs.splice(0).map((job) => job(cx)) };
}

function explorerAt(): Files {
  return Object.assign(new Files(), {
    context: { key: WORKSPACE_KEY, cwd: "/repo", on: null },
    root: "/repo",
    on: null,
    watched: null,
    watchGeneration: 0,
    folderWatch: null,
    closed: false,
    drafts: new Map(),
    doc: null,
    code: null,
    viewDraft: null,
    reloadDraft: null,
    file: null,
    fileError: null,
    loading: false,
  });
}

function stubReads(): { resolve(text: string | null): void }[] {
  const reads: { resolve(text: string | null): void }[] = [];
  vi.stubGlobal(
    "__herdrReadTextFile",
    () => new Promise<string | null>((resolve) => reads.push({ resolve })),
  );
  return reads;
}

test("a throwing name search clears the spinner and a retry finds matches", async () => {
  let query = "app";
  let failing = true;
  const view = Object.assign(explorerAt(), {
    name: { value: () => query },
    ignored: new Set<string>(),
    git: false,
    statusCodes: {},
    nfMap: null,
    nfCollapsed: new Set<string>(),
    nfLoading: false,
    fileList: async () => {
      if (failing) throw new Error("list exploded");
      return ["src/app.ts", "src/other.ts"];
    },
  });
  const cx = { notify: () => undefined } as unknown as AsyncContext;
  await view.nameMatches(cx);
  expect(view.nfLoading).toBe(false);
  expect(view.nfMap?.size).toBe(0);
  failing = false;
  await view.nameMatches(cx);
  expect(view.nfLoading).toBe(false);
  expect([...(view.nfMap?.keys() ?? [])]).toContain("");
  query = "other";
  await view.nameMatches(cx);
  expect(view.nfLoading).toBe(false);
});

test("stopping the explorer watch cancels the live folder watch and invalidates its loop", () => {
  const view = Object.assign(new Files(), { watchGeneration: 0, folderWatch: null, watched: null });
  let job: ((cx: AsyncContext) => unknown) | undefined;
  const cx = {
    spawn: (fn: (cx: AsyncContext) => unknown) => {
      job = fn;
    },
  } as unknown as AsyncContext;
  view.watch("/repo", cx);
  const running = job?.(cx);
  expect(host.watches).toHaveLength(1);
  view.stopWatching();
  expect(host.watches[0].cancelled).toBe(true);
  expect(view.folderWatch).toBeNull();
  expect(view.watched).toBeNull();
  expect(running).toBeInstanceOf(Promise);
});

test("closing the explorer stops its watch, and a late folder change neither refreshes nor restarts it", async () => {
  const view = explorerAt();
  const refresh = vi.spyOn(view, "refresh").mockImplementation(() => undefined);
  const jobs = jobContext();
  view.watch("/repo", jobs.cx);
  const [running] = jobs.run();
  expect(host.watches).toHaveLength(1);

  await view.close();
  expect(host.watches[0].cancelled).toBe(true);
  host.watches[0].fire();
  await running;

  expect(refresh).not.toHaveBeenCalled();
  expect(host.watches).toHaveLength(1);
  expect(view.folderWatch).toBeNull();
});

test("a reopened explorer starts one watch, and only its own folder changes refresh it", async () => {
  const closed = explorerAt();
  const closedJobs = jobContext();
  closed.watch("/repo", closedJobs.cx);
  const [closedRunning] = closedJobs.run();
  await closed.close();

  const reopened = explorerAt();
  const refresh = vi.spyOn(reopened, "refresh").mockImplementation(() => undefined);
  const reopenedJobs = jobContext();
  reopened.watch("/repo", reopenedJobs.cx);
  reopenedJobs.run();
  expect(host.watches).toHaveLength(2);
  expect(host.watches[0].cancelled).toBe(true);
  expect(host.watches[1].cancelled).toBe(false);

  host.watches[0].fire();
  await closedRunning;
  expect(refresh).not.toHaveBeenCalled();

  host.watches[1].fire();
  await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  reopened.stopWatching();
  expect(host.watches.at(-1)?.cancelled).toBe(true);
});

test("closing the explorer while a preview read is pending drops the late result", async () => {
  const reads = stubReads();
  const view = explorerAt();
  const jobs = jobContext();
  view.show("src/a.ts", jobs.cx);
  const [running] = jobs.run();
  expect(reads).toHaveLength(1);

  await view.close();
  reads[0].resolve("stale text");
  await running;

  expect(view.code).toBeNull();
  expect(view.fileError).toBeNull();
});

test("a reopened explorer renders its own preview and ignores the closed explorer's late read", async () => {
  const reads = stubReads();
  const closed = explorerAt();
  const closedJobs = jobContext();
  closed.show("src/a.ts", closedJobs.cx);
  const [closedRunning] = closedJobs.run();
  await closed.close();

  const reopened = explorerAt();
  const reopenedJobs = jobContext();
  reopened.show("src/a.ts", reopenedJobs.cx);
  const [reopenedRunning] = reopenedJobs.run();
  expect(reads).toHaveLength(2);

  reads[1].resolve("reopened text");
  await reopenedRunning;
  reads[0].resolve("closed text");
  await closedRunning;

  expect(reopened.code?.value()).toBe("reopened text");
  expect(reopened.fileError).toBeNull();
});
