import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { listenForHeaderCommands } from "../../../../src/composables/header-commands/header-commands.js";
import type { AsyncContext } from "gpui-kit";

let deliverCommand!: (command: string) => void;
vi.mock("herdr", () => ({
  nextCommand: () => new Promise<string>((resolve) => (deliverCommand = resolve)),
}));
vi.mock("../../../../src/services/tabs/new-tab.js", () => ({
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
