import { afterEach, test } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "@/test/stubs/gpui-kit";
import Config from "@/app/overlays/agent-launch-options/AgentLaunchOptions.herdr";
import { installHost, resetHost } from "@/test/app/overlays/agent-launch-options/host";

afterEach(() => resetHost());

test("a fresh catalog restores the selection without probing, and explicit refresh replaces it", async () => {
  const models = [{ id: "saved", label: "Saved", efforts: ["low", "high"], fallbackEffort: "low" }];
  const files = new Map([
    [
      "/home/agent-config.json",
      JSON.stringify({
        codex: { model: "saved", effort: "high" },
        catalog: { codex: { models, checkedAt: Date.now(), schema: 4 } },
      }),
    ],
  ]);
  const probes: string[] = [];
  installHost({
    files,
    props: () => ({ key: "codex" }),
    exec: (command) => {
      probes.push(command);
      return { code: 0, stdout: "v1" };
    },
  });
  const menu = new Config();
  const jobs: ((context: Context) => unknown)[] = [];
  const cx = {
    notify() {},
    spawn(task: (context: Context) => unknown) {
      jobs.push(task);
    },
  } as Context;
  menu.init({}, cx);
  for (const job of jobs.splice(0)) await job(cx);
  assert.deepEqual([menu.model, menu.effort, probes], ["saved", "high", []]);
  menu.choose(models[0], "invalid");
  assert.equal(menu.effort, "high");
  menu.listModels = async () => [{ ...models[0], id: "next" }];
  menu.refresh(cx);
  for (const job of jobs) await job(cx);
  await menu.saving;
  assert.deepEqual([menu.model, menu.refreshing, probes], ["next", false, ["zsh"]]);
});

test("a failed explicit refresh keeps the persisted catalog for the next open", async () => {
  const models = [{ id: "saved", label: "Saved", efforts: ["low", "high"], fallbackEffort: "low" }];
  const checkedAt = Date.now();
  const files = new Map([
    [
      "/home/agent-config.json",
      JSON.stringify({
        codex: { model: "saved", effort: "high" },
        catalog: { codex: { models, checkedAt, schema: 4 } },
      }),
    ],
  ]);
  installHost({
    files,
    props: () => ({ key: "codex" }),
    exec: () => ({ code: 0, stdout: "v1" }),
  });
  const menu = new Config();
  const jobs: ((context: Context) => unknown)[] = [];
  const cx = {
    notify() {},
    spawn(task: (context: Context) => unknown) {
      jobs.push(task);
    },
  } as Context;
  menu.init({}, cx);
  for (const job of jobs.splice(0)) await job(cx);
  menu.listModels = async () => [];
  menu.refresh(cx);
  for (const job of jobs.splice(0)) await job(cx);
  await menu.saving;

  assert.equal(menu.error, "Could not list models: no models available");
  assert.equal(menu.refreshing, false);
  assert.equal(menu.model, "saved");
  const persisted = JSON.parse(files.get("/home/agent-config.json") ?? "{}") as {
    catalog?: { codex?: { models?: Array<{ id: string }>; checkedAt?: number } };
  };
  assert.deepEqual(persisted.catalog?.codex?.models, models);
  assert.equal(persisted.catalog?.codex?.checkedAt, checkedAt);
});
