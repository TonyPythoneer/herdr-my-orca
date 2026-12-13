import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { AGENT_DEFINITIONS, AGENT_KEYS } from "@/settings/definitions/agent-catalog";
import {
  argsEditable,
  argsFromText,
  argsToText,
  createRunOverrideReader,
  defaultRun,
  draftRun,
  formatArgv,
  homepageFor,
  isBuiltinAgent,
  parseManagerConfig,
  programsUpdate,
  readRunOverride,
  serializeManagerConfig,
  validateDraft,
  validateExecutable,
  writeRunOverride,
  writeRunOverrides,
  type ManagerConfig,
  type ManagerParse,
  type RunDraft,
  type RunRead,
  type RunWrite,
} from "@/app/stores/agent/state";

function configOf(result: ManagerParse): ManagerConfig {
  assert.ok(!("error" in result));
  return result;
}

function runOf(result: RunRead): string[] | null {
  assert.ok(!("error" in result));
  return result.run;
}

function writeOf(result: RunWrite): { text: string; changed: boolean } {
  assert.ok(!("error" in result));
  return result;
}

function readError(result: RunRead | RunWrite): string {
  assert.ok("error" in result);
  return result.error;
}

function draftError(result: RunDraft): string {
  assert.ok("error" in result);
  return result.error;
}

test("arguments keep spaces, quotes and backslashes byte for byte", () => {
  const argv = ["--flag=a b", `"quoted"`, "back\\slash", "single'quote", "$HOME", "two  spaces"];
  assert.deepEqual(argsFromText(argsToText(argv)), argv);
});

test("blank lines are not arguments, CRLF is accepted", () => {
  assert.deepEqual(argsFromText("\n--a\r\n\r\n--b\n\n"), ["--a", "--b"]);
  assert.deepEqual(argsFromText(""), []);
  assert.deepEqual(argsFromText(null), []);
});

test("validation keeps the executable and each argument apart", () => {
  assert.deepEqual(validateDraft("  /path/with space/claude  ", "--model\nopus"), {
    run: ["/path/with space/claude", "--model", "opus"],
  });
  assert.deepEqual(validateDraft("", ""), { error: "Enter the executable name or path." });
  assert.match(draftError(validateDraft("a\nb", "")), /line break/);
});

test("preview quoting is display only and round-trippable by a shell", () => {
  assert.equal(
    formatArgv(["claude", "--model", "two words", "a'b"]),
    "claude --model 'two words' 'a'\\''b'",
  );
});

test("an executable-only edit keeps empty and multi-line arguments intact", () => {
  assert.deepEqual(draftRun("newbin", "ignored", ["", "a\nb"]), { run: ["newbin", "", "a\nb"] });
  assert.deepEqual(draftRun("newbin", "--model\nopus", ["--old"]), {
    run: ["newbin", "--model", "opus"],
  });
  assert.match(draftError(draftRun("", "x", [""])), /executable/);
  assert.equal(argsEditable(["a", "b c"]), true);
  assert.equal(argsEditable([]), true);
  assert.equal(argsEditable([""]), false);
  assert.equal(argsEditable(["a\nb"]), false);
  assert.deepEqual(validateExecutable("  /opt/claude  "), { command: "/opt/claude" });
  assert.deepEqual(draftRun("newbin", "ignored", undefined), { run: ["newbin", "ignored"] });
});

test("a fresh programs.json read never replaces a dirty draft", () => {
  assert.deepEqual(programsUpdate(undefined, "{}", false), { kind: "apply", text: "{}" });
  assert.deepEqual(programsUpdate("a", "a", true), { kind: "none" });
  assert.deepEqual(programsUpdate("a", undefined, false), { kind: "none" });
  assert.deepEqual(programsUpdate("a", "b", true), { kind: "conflict", text: "b" });
  assert.deepEqual(programsUpdate("a", "b", false), { kind: "apply", text: "b" });
});

test("built-in defaults cover the agents Herdr offers", () => {
  for (const key of AGENT_KEYS) {
    const run = defaultRun(key);
    assert.ok(Array.isArray(run) && run.length > 0);
    assert.ok(isBuiltinAgent(key));
    assert.match(AGENT_DEFINITIONS[key].homepage, /^https:\/\//);
  }
  assert.equal(defaultRun("user-added"), null);
  assert.equal(isBuiltinAgent("user-added"), false);
  assert.ok(AGENT_DEFINITIONS.claude.homepage.startsWith("https://"));
});

test("reads an override without treating other entries as errors", () => {
  const text = JSON.stringify({
    programs: { claude: { run: ["my-claude", "--x"] }, other: { name: "X" } },
  });
  assert.deepEqual(runOf(readRunOverride(text, "claude")), ["my-claude", "--x"]);
  assert.equal(runOf(readRunOverride(text, "other")), null);
  assert.equal(runOf(readRunOverride(null, "claude")), null);
});

test("malformed programs.json is reported and never rewritten", () => {
  assert.match(readError(readRunOverride("{ nope", "claude")), /not valid JSON/);
  assert.match(readError(writeRunOverride("{ nope", "claude", ["claude"])), /not valid JSON/);
  assert.match(
    readError(writeRunOverride('{"programs":[]}', "claude", ["claude"])),
    /must be an object/,
  );
  assert.match(
    readError(readRunOverride('{"programs":{"claude":{"run":"claude"}}}', "claude")),
    /non-empty array of strings/,
  );
  assert.match(
    readError(writeRunOverride('{"programs":{"claude":42}}', "claude", ["claude"])),
    /entry must be an object/,
  );
});

test("writing one run preserves unrelated fields, entries and key order", () => {
  const before = `${JSON.stringify(
    {
      programs: {
        omp: { name: "OMP", icon: "icons/omp.svg", run: ["omp"] },
        claude: { name: "Claude", custom: { keep: true } },
      },
      shells: ["xonsh"],
    },
    null,
    2,
  )}\n`;
  const written = writeOf(
    writeRunOverride(before, "claude", ["/opt/claude bin/claude", "--model", "two words"]),
  );
  const after = JSON.parse(written.text) as {
    programs: Record<string, { name?: string; custom?: unknown; run?: string[] }>;
    shells: string[];
  };
  assert.deepEqual(after.programs.claude.run, ["/opt/claude bin/claude", "--model", "two words"]);
  assert.deepEqual(after.programs.claude.custom, { keep: true });
  assert.equal(after.programs.claude.name, "Claude");
  assert.deepEqual(after.programs.omp, { name: "OMP", icon: "icons/omp.svg", run: ["omp"] });
  assert.deepEqual(after.shells, ["xonsh"]);
  assert.deepEqual(Object.keys(after.programs), ["omp", "claude"]);
});

test("reset removes only the run and drops a now-empty entry", () => {
  const before = JSON.stringify({
    programs: { claude: { run: ["x"] }, codex: { run: ["y"], name: "C" } },
  });
  const one = writeOf(writeRunOverride(before, "claude", null));
  assert.deepEqual(JSON.parse(one.text).programs, { codex: { run: ["y"], name: "C" } });
  const two = writeOf(writeRunOverride(before, "codex", null));
  assert.deepEqual(JSON.parse(two.text).programs, { claude: { run: ["x"] }, codex: { name: "C" } });
});

test("manager config stores only disabled keys and rejects damage", () => {
  assert.deepEqual([...configOf(parseManagerConfig(null)).disabled], []);
  assert.deepEqual(
    [...configOf(parseManagerConfig('{"disabled":["codex","claude"]}')).disabled].sort(),
    ["claude", "codex"],
  );
  assert.match(readError(parseManagerConfig("{ nope")), /not valid JSON/);
  assert.match(readError(parseManagerConfig('{"disabled":"claude"}')), /array of agent keys/);
  assert.equal(
    serializeManagerConfig(new Set(["codex", "claude"])),
    '{\n  "version": 1,\n  "disabled": [\n    "claude",\n    "codex"\n  ]\n}\n',
  );
});

test("a manager file without permissions reads as each agent's own settings", () => {
  assert.deepEqual(configOf(parseManagerConfig(undefined)).permissions, {
    default: "own",
    overrides: {},
  });
  assert.deepEqual(configOf(parseManagerConfig('{"version":1,"disabled":[]}')).permissions, {
    default: "own",
    overrides: {},
  });
  assert.deepEqual(
    configOf(
      parseManagerConfig('{"permissions":{"default":"ask","overrides":{"claude":"full-access"}}}'),
    ).permissions,
    { default: "ask", overrides: { claude: "full-access" } },
  );
  assert.match(
    readError(parseManagerConfig('{"permissions":{"default":"yolo"}}')),
    /permissions.default/,
  );
});

test("permissions round-trip and stay out of the file until they are set", () => {
  const none = serializeManagerConfig(new Set(), { default: "own", overrides: {} });
  assert.doesNotMatch(none, /permissions/);
  assert.equal(none, serializeManagerConfig(new Set()));

  const set = serializeManagerConfig(new Set(["omp"]), {
    default: "ask",
    overrides: { claude: "full-access" },
  });
  assert.deepEqual(JSON.parse(set), {
    version: 1,
    disabled: ["omp"],
    permissions: { default: "ask", overrides: { claude: "full-access" } },
  });
  assert.deepEqual(configOf(parseManagerConfig(set)).permissions, {
    default: "ask",
    overrides: { claude: "full-access" },
  });

  const sorted = serializeManagerConfig(new Set(), {
    default: "own",
    overrides: { grok: "ask", claude: "ask" },
  });
  assert.deepEqual(Object.keys(JSON.parse(sorted).permissions.overrides), ["claude", "grok"]);
});

test("a batch run write applies every entry in one parse and refuses a half write", () => {
  const before = JSON.stringify({
    programs: { claude: { name: "Claude", run: ["claude"] }, codex: { run: ["codex"] } },
  });
  const written = writeOf(
    writeRunOverrides(before, [
      ["claude", ["claude", "--permission-mode", "ask"]],
      ["codex", null],
    ]),
  );
  const after = JSON.parse(written.text).programs as Record<
    string,
    { name?: string; run?: string[] } | undefined
  >;
  assert.deepEqual(after.claude, { name: "Claude", run: ["claude", "--permission-mode", "ask"] });

  assert.equal(after.codex, undefined);
  assert.equal(written.changed, true);

  const refused = writeRunOverrides(before, [
    ["claude", ["claude"]],
    ["codex", []],
  ]);
  assert.match(readError(refused), /needs an executable/);
  assert.equal(writeOf(writeRunOverride(before, "claude", ["claude"])).changed, true);
});

test("inventory snapshot parses once and preserves single-read validation", () => {
  const inputs: Array<string | null> = [
    null,
    "",
    "{ nope",
    '{"programs":[]}',
    JSON.stringify({
      programs: {
        claude: { run: ["claude", "--x"] },
        codex: { run: "bad" },
        pi: 42,
        other: { name: "X" },
      },
    }),
  ];
  for (const input of inputs) {
    const read = createRunOverrideReader(input);
    for (const key of ["claude", "codex", "pi", "other", "missing"]) {
      assert.deepEqual(read(key), readRunOverride(input, key));
    }
  }
  const input = JSON.stringify({
    programs: { claude: { run: ["claude", "--x"] }, codex: { run: ["codex"] } },
  });
  const original = JSON.parse;
  let parses = 0;
  JSON.parse = ((...args: Parameters<typeof JSON.parse>) => {
    parses += 1;
    return original(...args);
  }) as typeof JSON.parse;
  try {
    const read = createRunOverrideReader(input);
    const first = runOf(read("claude"));
    assert.ok(first);
    first.push("--changed");
    assert.deepEqual(runOf(read("claude")), ["claude", "--x"]);
    assert.deepEqual(runOf(read("codex")), ["codex"]);
    assert.equal(parses, 1);
  } finally {
    JSON.parse = original;
  }
});

test("empty arguments, NUL characters and non-object files are rejected", () => {
  assert.equal(formatArgv(undefined), "");
  assert.equal(argsToText(undefined), "");
  assert.deepEqual(validateExecutable("claude\0x"), {
    error: "The executable cannot contain a NUL character.",
  });
  assert.deepEqual(validateDraft("claude", "arg\0"), {
    error: "An argument cannot contain a NUL character.",
  });
  assert.match(String((parseManagerConfig("5") as { error: string }).error), /JSON object/);
  assert.match(String((readRunOverride("[]", "claude") as { error: string }).error), /JSON object/);
  assert.deepEqual(readRunOverride("{}", "claude"), { run: null, entry: null });
  assert.match(
    String((parseManagerConfig('{"herdrEnv":"yes"}') as { error: string }).error),
    /herdrEnv/,
  );
  assert.equal(homepageFor("not-an-agent"), null);
  assert.equal(typeof homepageFor("claude"), "string");
});

test("serialized permissions order their overrides by key", () => {
  const text = serializeManagerConfig(
    new Set(["codex", "claude"]),
    { default: "own", overrides: { codex: "ask", claude: "full-access" } },
    false,
  );
  const parsed = JSON.parse(text);
  assert.deepEqual(Object.keys(parsed.permissions.overrides), ["claude", "codex"]);
  assert.deepEqual(parsed.disabled, ["claude", "codex"]);
  assert.equal(parsed.herdrEnv, false);
});
