import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  parseManagerSettings,
  readManagerSettings,
  withHerdrEnvArgv,
  withLocalProgramRuns,
} from "../../../services/agent/manager-config.js";

const env = vi.hoisted(() => ({ files: new Map<string, string>() }));

vi.mock("../../stubs/herdr.ts", () => ({
  appHome: () => "/home",
  readTextFile: async (path: string) => {
    const text = env.files.get(path);
    if (text === undefined) throw new Error("missing file");
    return text;
  },
}));

beforeEach(() => {
  env.files.clear();
});

test("a missing or unreadable manager file gives every agent enabled and HERDR_ENV on", () => {
  assert.deepEqual(parseManagerSettings(null), { disabled: new Set(), herdrEnv: true });
  assert.deepEqual(parseManagerSettings(undefined), { disabled: new Set(), herdrEnv: true });
});

test("malformed or non-object JSON falls back to the defaults", () => {
  for (const text of ["{", "null", "[", '"text"']) {
    assert.deepEqual(parseManagerSettings(text), { disabled: new Set(), herdrEnv: true }, text);
  }
});

test("only string entries of disabled count, and only an explicit false turns HERDR_ENV off", () => {
  assert.deepEqual(parseManagerSettings('{"disabled":["pi",4,"codex"],"herdrEnv":false}'), {
    disabled: new Set(["pi", "codex"]),
    herdrEnv: false,
  });
  assert.deepEqual(parseManagerSettings('{"disabled":"pi","herdrEnv":"no"}'), {
    disabled: new Set(),
    herdrEnv: true,
  });
});

test("the reader loads the agent manager file under the app home", async () => {
  env.files.set("/home/agent-manager.json", '{"disabled":["claude"],"herdrEnv":false}');
  assert.deepEqual(await readManagerSettings(), {
    disabled: new Set(["claude"]),
    herdrEnv: false,
  });
});

test("a missing manager file is read as the defaults, not an error", async () => {
  assert.deepEqual(await readManagerSettings(), { disabled: new Set(), herdrEnv: true });
});

test("local program run overrides replace only non-empty string arrays", async () => {
  env.files.set(
    "/home/programs.json",
    JSON.stringify({
      programs: {
        claude: { run: ["claude", "--fast"] },
        codex: { run: [] },
        gemini: { run: ["gemini", 1] },
      },
    }),
  );
  const agents = [
    { key: "claude", run: ["claude"] },
    { key: "codex", run: ["codex"] },
    { key: "gemini" },
  ];
  assert.deepEqual(await withLocalProgramRuns(agents), [
    { key: "claude", run: ["claude", "--fast"] },
    { key: "codex", run: ["codex"] },
    { key: "gemini" },
  ]);
});

test("invalid programs.json leaves the agents untouched", async () => {
  env.files.set("/home/programs.json", "{");
  const agents = [{ key: "claude", run: ["claude"] }];
  assert.deepEqual(await withLocalProgramRuns(agents), agents);
});

test("agent arguments use the manager environment setting and retain the original array when disabled", () => {
  const argv = ["opencode", "--standalone"];
  assert.deepEqual(withHerdrEnvArgv(argv, true), ["env", "HERDR_ENV=1", ...argv]);
  assert.equal(withHerdrEnvArgv(argv, false), argv);
});
