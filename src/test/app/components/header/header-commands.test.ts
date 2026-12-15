import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  listenForHeaderCommands,
  registerHeaderCommand,
} from "@/app/components/header/header-commands";
import type { AsyncContext } from "@/test/stubs/gpui-kit";

let deliverCommand!: (command: string) => void;
vi.mock("@/app/apis/system/usage-stats-scan.js", () => ({
  readUsageCache: async () => ({
    cache: { version: 1, files: {} },
    text: null,
    freebuff: null,
    freebuffText: null,
  }),
  importFreebuffText: async (previous: unknown) => previous,
}));
vi.mock("@/app/apis/system/clipboard.js", () => ({
  copyText: () => undefined,
  readClipboardText: async () => null,
}));
const notices = vi.hoisted(() => ({ values: [] as Array<{ title?: unknown }> }));
const freebuffHost = vi.hoisted(() => ({ shown: true }));
vi.mock("@/test/stubs/herdr.ts", () => ({
  nextCommand: () => new Promise<string>((resolve) => (deliverCommand = resolve)),
  notify: (notice: { title?: unknown }) => notices.values.push(notice),
}));
vi.mock("@/app/services/usage/freebuff-palette", () => ({
  resolveFreebuffShown: async () => freebuffHost.shown,
}));
vi.mock("@/app/services/tabs/new-tab.js", () => ({
  openNewTabInActiveSpace: vi.fn(),
}));

it("stops handling a command that arrives after cleanup", async () => {
  const jobs: Array<(cx: AsyncContext) => Promise<void>> = [];
  const cx = {
    spawn: (job: (cx: AsyncContext) => Promise<void>) => jobs.push(job),
  } as AsyncContext;
  let toggles = 0;
  const stop = listenForHeaderCommands(cx, {
    toggleAgentSettings: () => {},
    requestSidebarToggle: () => toggles++,
    requestRightSidebarToggle: () => {},
  });
  const job = jobs[0](cx);
  stop();
  deliverCommand("toggle-sidebar");
  await job;
  assert.equal(toggles, 0);
});

it("routes registered debug commands without invoking product actions", async () => {
  const jobs: Array<(cx: AsyncContext) => Promise<void>> = [];
  const cx = {
    spawn: (job: (cx: AsyncContext) => Promise<void>) => jobs.push(job),
  } as AsyncContext;
  let opened = 0;
  let stop = () => {};
  const unregister = registerHeaderCommand("devtools", () => {
    opened++;
    stop();
  });
  try {
    stop = listenForHeaderCommands(cx, {
      toggleAgentSettings: () => {},
      requestSidebarToggle: () => {},
      requestRightSidebarToggle: () => {},
    });

    const job = jobs[0](cx);
    deliverCommand("devtools");
    await new Promise((resolve) => setTimeout(resolve, 0));
    stop();
    deliverCommand("ignored");
    await job;

    assert.equal(opened, 1);
  } finally {
    stop();
    unregister();
  }
});

async function freebuffCommandTest(shown: boolean) {
  freebuffHost.shown = shown;
  notices.values = [];
  const jobs: Array<(cx: AsyncContext) => Promise<void>> = [];
  let opened = 0;
  const cx = {
    spawn: (job: (cx: AsyncContext) => Promise<void>) => jobs.push(job),
    open_url: () => opened++,
  } as unknown as AsyncContext;
  const stop = listenForHeaderCommands(cx, {
    toggleAgentSettings: () => {},
    requestSidebarToggle: () => {},
    requestRightSidebarToggle: () => {},
  });
  const job = jobs[0](cx);
  deliverCommand("freebuff-go-to");
  await new Promise((resolve) => setTimeout(resolve, 0));
  stop();
  deliverCommand("ignored");
  await job;
  return { opened, titles: notices.values.map((notice) => notice.title) };
}

it("runs the FreeBuff command while FreeBuff is shown", async () => {
  const result = await freebuffCommandTest(true);
  assert.equal(result.opened, 1);
  assert.deepEqual(result.titles, ["Freebuff export script copied"]);
});

it("only prompts when FreeBuff is not shown", async () => {
  const result = await freebuffCommandTest(false);
  assert.equal(result.opened, 0);
  assert.deepEqual(result.titles, ["FreeBuff is unavailable"]);
});
