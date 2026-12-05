import { beforeEach, expect, it, vi } from "vite-plus/test";

const host = vi.hoisted(() => ({ runs: [] as unknown[][], overlays: [] as unknown[] }));

vi.mock("../../stubs/herdr.ts", () => ({
  run: (...args: unknown[]) => host.runs.push(args),
  openOverlay: (options: unknown) => host.overlays.push(options),
}));

const { requestTabClose, PINNED_TAB_CLOSE_CONFIRMATION_KEY } =
  await import("../../../services/tabs/close-request.js");

beforeEach(() => {
  host.runs.length = 0;
  host.overlays.length = 0;
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
});

it("an unsettled tab closes at once", () => {
  requestTabClose({ id: "t1" }, "build");
  expect(host.runs).toEqual([["tab.close", { id: "t1" }]]);
  expect(host.overlays).toEqual([]);
});

it("a settled tab asks for confirmation until the user opts out", () => {
  requestTabClose({ id: "t1", settled: true }, "build");
  expect(host.runs).toEqual([]);
  expect(host.overlays).toHaveLength(1);
  localStorage.setItem(PINNED_TAB_CLOSE_CONFIRMATION_KEY, "false");
  requestTabClose({ id: "t1", settled: true }, "build");
  expect(host.runs).toEqual([["tab.close", { id: "t1" }]]);
});
