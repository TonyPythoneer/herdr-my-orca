import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "vite-plus/test";
import { NEW_TAB_MENU__MODEL_SPECS } from "../../../../src/config/definitions/new-tab-models.js";
import { checkModels } from "../../../../src/services/new-tab-menu/model-cache.js";
import { hasAgentLaunchOptions } from "../../../config/definitions/agent-catalog.js";

type Exec = (command: string, args?: string[]) => Promise<{ code: number; stdout?: string }>;
const globals = globalThis as typeof globalThis & { __herdrExec?: Exec };

const tried: string[] = [];
let answer: (program: string) => string | Error = () => new Error("missing");

beforeEach(() => {
  tried.length = 0;
  answer = () => new Error("missing");
  globals.__herdrExec = async (command, args = []) => {
    tried.push([command, ...args].join(" "));
    const reply = answer(command);
    if (reply instanceof Error) throw reply;
    return { code: 0, stdout: reply };
  };
});

afterEach(() => {
  globals.__herdrExec = undefined;
});

async function check(key: string): Promise<unknown> {
  return checkModels(key);
}

test("the check tries the bare command, then each install directory in order, and keeps the first that runs", async () => {
  answer = (program) =>
    program === "/home/test/.volta/bin/omp" ? '{"models":[]}' : new Error("missing");
  assert.deepEqual(await check("omp"), []);
  assert.deepEqual(tried, [
    "omp models --json",
    "/home/test/.bun/bin/omp models --json",
    "/home/test/.local/bin/omp models --json",
    "/home/test/.volta/bin/omp models --json",
  ]);
});

test("when no location runs the agent, the check rejects with the bare command's error after trying all of them", async () => {
  answer = (program) => new Error(`not found: ${program}`);
  await assert.rejects(check("omp"), { message: "not found: omp" });
  assert.equal(tried.length, 9);
});

test("omp models are read from the JSON inside its output, with selector, provider/id and name fallbacks", async () => {
  answer = () =>
    'update notice {\n"models":[{"selector":"openai/gpt-5","name":"GPT 5"},{"provider":"anthropic","id":"sonnet","name":""},{"provider":"local","id":"tiny"},{"selector":"sel/only"},{"id":"orphan"},{"selector":"default","name":"Default"},null,{"provider":"x","name":"no id"}]}\ntrailing text';
  assert.deepEqual(await check("omp"), [
    { id: "openai/gpt-5", label: "GPT 5" },
    { id: "anthropic/sonnet", label: "sonnet" },
    { id: "local/tiny", label: "tiny" },
    { id: "sel/only", label: "sel/only" },
  ]);
});

test("omp output with no JSON object, or without a models array, lists nothing; malformed JSON rejects", async () => {
  answer = () => "no json here";
  assert.deepEqual(await check("omp"), []);
  answer = () => "}x{";
  assert.deepEqual(await check("omp"), []);
  answer = () => '{"models":{"id":"x"}}';
  assert.deepEqual(await check("omp"), []);
  answer = () => "{not json}";
  await assert.rejects(check("omp"));
});

test("agy models are tab-separated id and label pairs, trimmed, with incomplete lines dropped", async () => {
  answer = () => "gpt-x\tGPT X\nbad-line\nempty-label\t   \n  spaced  \t  Spaced Label  \n";
  assert.deepEqual(await check("antigravity"), [
    { id: "gpt-x", label: "GPT X" },
    { id: "spaced", label: "Spaced Label" },
  ]);
  assert.deepEqual(tried, ["agy models"]);
});

test("the built-in specs mark the popup agents, the static model lists and the checked lists", () => {
  assert.equal(hasAgentLaunchOptions("claude"), true);
  assert.equal(hasAgentLaunchOptions("gemini"), false);
  assert.equal(NEW_TAB_MENU__MODEL_SPECS.gemini.flag, "-m");
  assert.equal(NEW_TAB_MENU__MODEL_SPECS.gemini.check, undefined);
  assert.deepEqual(
    NEW_TAB_MENU__MODEL_SPECS.grok.models?.map((model) => model.id),
    ["grok-4.7", "grok-4.6", "grok-4.5"],
  );
  assert.equal(NEW_TAB_MENU__MODEL_SPECS.antigravity.flag, "--model");
  assert.equal(NEW_TAB_MENU__MODEL_SPECS.antigravity.check, "agy");
  assert.equal(NEW_TAB_MENU__MODEL_SPECS.omp.check, "omp");
});
