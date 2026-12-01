import assert from "node:assert/strict";
import { beforeEach, test } from "vite-plus/test";
import { createNewTabMenuModelSelection } from "../../../../src/composables/new-tab-menu/new-tab-menu-model-selection.js";

type Exec = (command: string, args?: string[]) => Promise<{ code: number; stdout?: string }>;
const globals = globalThis as typeof globalThis & { __herdrExec?: Exec };

beforeEach(() => {
  globals.__herdrExec = async () => ({ code: 0, stdout: '{"models":[]}' });
});

test("back invalidates an outstanding model probe", async () => {
  let finish!: (result: { code: number; stdout: string }) => void;
  globals.__herdrExec = () => new Promise((resolve) => (finish = resolve));
  const selection = createNewTabMenuModelSelection();
  const agent = { key: "omp", name: "Omp" };
  const request = selection.select(agent, 3);
  const pending = selection.load(agent, request!);
  selection.back();
  finish({ code: 0, stdout: '{"models":[{"selector":"provider/model"}]}' });
  await pending;
  assert.equal(selection.state.agent, null);
  assert.equal(selection.state.models, null);
  assert.equal(selection.state.backAt, 3);
});

test("a current model probe exposes failure state", async () => {
  globals.__herdrExec = async () => {
    throw new Error("agent unavailable");
  };
  const selection = createNewTabMenuModelSelection();
  const agent = { key: "omp" };
  const request = selection.select(agent, 0);
  await selection.load(agent, request!);
  assert.equal(selection.state.agent, agent);
  assert.equal(selection.state.failed, true);
});
