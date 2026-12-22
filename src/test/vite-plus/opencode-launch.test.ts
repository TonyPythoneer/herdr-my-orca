import { it } from "vite-plus/test";
import assert from "node:assert/strict";

type LaunchGlobals = typeof globalThis & {
  __herdrProps?: () => unknown;
  __herdrSpaces?: () => unknown[];
  __herdrFiles?: Map<string, string>;
  __herdrRun?: (command: string) => void;
};

const host = globalThis as LaunchGlobals;
const { createAgentConfigClass } =
  await import("@/app/overlays/agent-launch-options/agent-config-view");
const { SPECS } = await import("@/app/services/agent/agent-launch");

it("OpenCode waits for its variant before opening the tab", async () => {
  host.__herdrProps = () => ({ key: "opencode", argv: ["opencode"] });
  host.__herdrSpaces = () => [];
  host.__herdrFiles = new Map();
  const runs: string[] = [];
  host.__herdrRun = (command: string) => runs.push(command);
  let finish: () => void = () => {};
  let started: () => void = () => {};
  const variantStarted = new Promise<void>((resolve) => {
    started = resolve;
  });
  const AgentLaunchOptions = createAgentConfigClass();
  const view = Object.assign(Object.create(AgentLaunchOptions.prototype), {
    key: "opencode",
    providerId: "none",
    spec: SPECS.opencode,
    values: { model: "m", effort: "high" },
    models: [{ id: "m" }],
    editors: {},
    hidden: new Set<string>(),
    favorites: new Set<string>(),
    launching: false,
    rememberVariant: () =>
      new Promise<void>((resolve) => {
        finish = resolve;
        started();
      }),
    remember() {},
  });
  const launch = view.launch({ notify() {} });
  const reachedVariant = await Promise.race([
    variantStarted.then(() => true),
    launch.then(() => false),
  ]);
  assert.equal(
    reachedVariant,
    true,
    "launch should reach variant persistence before opening the tab",
  );
  assert.equal(runs.includes("tab.new"), false);
  finish();
  await launch;
  assert.equal(runs.includes("tab.new"), true);
});
