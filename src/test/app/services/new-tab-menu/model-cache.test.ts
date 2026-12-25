import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { cachedModels, checkModels, rememberModels } from "@/app/stores/provider/model-cache";

type Exec = (command: string, args?: string[]) => Promise<{ code: number; stdout?: string }>;
const host = vi.hoisted(() => ({ exec: undefined as Exec | undefined }));
const storage = vi.hoisted(() => new Map<string, string>());

vi.mock("@/test/stubs/herdr.ts", () => ({
  exec: (command: string, args?: string[]) =>
    host.exec?.(command, args) ?? Promise.resolve({ code: 0 }),
  home: () => "/home/test",
  readTextFile: async (path: string) =>
    path === "/home/test/.deepai-code/userdata/deepai/pi/deepai/models.json"
      ? JSON.stringify({
          providers: {
            deepai: {
              models: [
                { id: "paid", name: "Paid", theosPerRequest: "2" },
                { id: "gratis", name: "Gratis", theosPerRequest: "0" },
              ],
            },
          },
        })
      : null,
}));

beforeEach(() => {
  storage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(1_000);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
  host.exec = async () => ({
    code: 0,
    stdout: '{"models":[{"selector":"m","name":"Model"}]}',
  });
});

test("cachedModels returns a remembered model until its TTL expires", () => {
  const models = [{ id: "m", label: "Model" }];
  rememberModels("codex", models);
  assert.deepEqual(cachedModels("codex"), models);
  vi.advanceTimersByTime(10 * 60_000);
  assert.equal(cachedModels("codex"), null);
  vi.useRealTimers();
});

test("cachedModels treats malformed storage as a cache miss", () => {
  storage.set("new-menu.models.v1", "{");
  assert.equal(cachedModels("codex"), null);
  vi.useRealTimers();
});

test("concurrent probes for one agent share a single CLI call and remember the result", async () => {
  let calls = 0;
  let release!: (result: { code: number; stdout: string }) => void;
  host.exec = () => {
    calls += 1;
    if (calls === 1) return new Promise((resolve) => (release = resolve));
    return Promise.resolve({ code: 0, stdout: '{"models":[{"selector":"m","name":"Model"}]}' });
  };
  const first = checkModels("omp");
  const second = checkModels("omp");
  release({ code: 0, stdout: '{"models":[{"selector":"m","name":"Model"}]}' });
  const models = [{ id: "m", label: "Model" }];
  assert.deepEqual(await Promise.all([first, second]), [models, models]);
  assert.equal(calls, 1);
  assert.deepEqual(cachedModels("omp"), models);
  await checkModels("omp");
  assert.equal(calls, 2);
  vi.useRealTimers();
});

test("a failed probe is not remembered and does not block the next probe", async () => {
  host.exec = async () => {
    throw new Error("agent unavailable");
  };
  await assert.rejects(checkModels("omp"));
  assert.equal(cachedModels("omp"), null);
  host.exec = async () => ({ code: 0, stdout: '{"models":[]}' });
  assert.deepEqual(await checkModels("omp"), []);
  vi.useRealTimers();
});

test("deepai-code models list free ones first with their cost", async () => {
  assert.deepEqual(await checkModels("deepai-code"), [
    { id: "deepai/gratis", label: "Gratis · free" },
    { id: "deepai/paid", label: "Paid · 2 Theos" },
  ]);
  vi.useRealTimers();
});
