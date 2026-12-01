import assert from "node:assert/strict";
import { it, vi } from "vite-plus/test";
import { startPortRefresh } from "../../../../src/composables/bottom-ports/port-refresh";
import { PORTS__SCAN_INTERVAL_MS } from "../../../../src/config/system-settings/ports";

type Host = typeof globalThis & { __herdrNextCommand?: () => Promise<string> };

it("refreshes on the scan interval and on host commands, and opens the panel on open", async () => {
  const host: Host = globalThis;
  const commands = ["open", "refresh"];
  let releaseCommand!: (command: string) => void;
  host.__herdrNextCommand = () =>
    commands.length
      ? Promise.resolve(commands.shift()!)
      : new Promise((resolve) => (releaseCommand = resolve));
  let tick: ((cx: unknown) => void) | undefined;
  let interval = 0;
  const timer = { cancel: vi.fn() };
  const cx = {
    timer: {
      every: (ms: number, fn: (cx: unknown) => void) => {
        interval = ms;
        tick = fn;
        return timer;
      },
    },
    spawn: (job: (cx: unknown) => Promise<void>) => void job(cx),
  };
  const refresh = vi.fn();
  const openPanel = vi.fn();
  const handle = startPortRefresh(cx as never, { refresh, openPanel });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(interval, PORTS__SCAN_INTERVAL_MS);
  assert.equal(openPanel.mock.calls.length, 1);
  assert.equal(refresh.mock.calls.length, 1);
  tick?.(cx);
  assert.equal(refresh.mock.calls.length, 2);
  handle();
  releaseCommand("open");
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(timer.cancel.mock.calls.length, 1);
  assert.equal(openPanel.mock.calls.length, 1);
});
