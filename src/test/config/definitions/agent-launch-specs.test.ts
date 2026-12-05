import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import type { Context } from "../../stubs/gpui-kit.ts";
import type { SelectTriggerOptions } from "../../../ui/components/select.ts";
import { SPECS } from "../../../config/definitions/agent-launch-specs.ts";

const CLAUDE_DEFAULT_PROMPT = [
  "You are the primary implementation agent.",
  "",
  "Delegate research to scout.",
  "Write and test code yourself.",
  "Ask checker to review significant changes.",
  "",
  "Consult the advisor:",
  "1. Before finalizing complex plans.",
  "2. When the same error occurs twice.",
  "3. Before declaring complex work complete.",
  "",
  "Before finishing, verify the change by running checks on the edge cases that matter for it. Then reply with only: your answer, the one or two checks that best prove it, anything that failed or remains risky, and decisions only a human can make. Leave out the rest of your process.",
].join("\n");

type SpecShape = {
  options: Record<string, unknown>;
  launch: string[];
  ui?: { sections?: Array<{ title: string; options: string[] }>; rows?: string[][] };
};

function ownReferenceProblems(agent: string, spec: SpecShape): string[] {
  const owned = new Set(Object.keys(spec.options));
  const references = [
    ...spec.launch.map((option) => ({ where: "launch", option })),
    ...(spec.ui?.sections ?? []).flatMap((section) =>
      section.options.map((option) => ({ where: `section "${section.title}"`, option })),
    ),
    ...(spec.ui?.rows ?? []).flat().map((option) => ({ where: "row", option })),
  ];
  return references
    .filter(({ option }) => !owned.has(option))
    .map(({ where, option }) => `${agent} ${where}: ${option}`);
}

it("keeps each agent's option order, launch order, sections, rows and defaults", () => {
  assert.deepEqual(Object.keys(SPECS.claude.options), [
    "provider",
    "model",
    "effort",
    "fast",
    "advisorModel",
    "outputStyle",
    "agents",
    "systemPrompt",
  ]);
  assert.deepEqual(SPECS.claude.launch, [
    "model",
    "effort",
    "fast",
    "advisorModel",
    "outputStyle",
    "agents",
    "systemPrompt",
  ]);
  assert.deepEqual(SPECS.claude.ui?.sections, [
    {
      title: "HARNESS CLI ARGUMENTS",
      options: ["provider", "model", "effort", "fast"],
      gap: 4,
    },
    {
      title: "HARNESS CLI ADVANCED ARGUMENTS",
      options: ["advisorModel", "outputStyle", "agents", "systemPrompt"],
    },
  ]);
  assert.deepEqual(SPECS.claude.ui?.rows, [
    ["provider", "model"],
    ["effort", "fast"],
    ["advisorModel", "outputStyle"],
  ]);
  assert.equal(SPECS.claude.ui?.reset, true);
  assert.equal(SPECS.claude.options.fast.default, false);
  assert.equal(SPECS.claude.options.advisorModel.default, "opus");
  assert.equal(SPECS.claude.options.outputStyle.default, "default");
  assert.equal(SPECS.claude.options.systemPrompt.default, CLAUDE_DEFAULT_PROMPT);

  assert.deepEqual(Object.keys(SPECS.codex.options), [
    "provider",
    "model",
    "effort",
    "fast",
    "codexOff",
  ]);
  assert.deepEqual(SPECS.codex.launch, ["model", "effort", "fast", "codexOff"]);
  assert.deepEqual(SPECS.codex.ui?.sections, [
    {
      title: "HARNESS CLI ARGUMENTS",
      options: ["provider", "model", "effort", "fast"],
      gap: 4,
    },
    { title: "HARNESS CLI ADVANCED ARGUMENTS", options: ["codexOff"] },
  ]);
  assert.deepEqual(SPECS.codex.ui?.rows, [["effort", "fast"]]);
  assert.equal(SPECS.codex.options.fast.default, false);

  assert.deepEqual(Object.keys(SPECS.opencode.options), ["provider", "model", "effort"]);
  assert.deepEqual(SPECS.opencode.launch, ["model", "effort"]);
  assert.deepEqual(SPECS.opencode.ui?.sections, [
    {
      title: "HARNESS CLI ARGUMENTS",
      options: ["provider", "model", "effort"],
      gap: 4,
    },
  ]);
  assert.equal(SPECS.opencode.ui?.rows, undefined);

  assert.deepEqual(Object.keys(SPECS.pi.options), [
    "provider",
    "model",
    "effort",
    "off",
    "systemPrompt",
  ]);
  assert.deepEqual(SPECS.pi.launch, ["model", "effort", "off", "systemPrompt"]);
  assert.deepEqual(SPECS.pi.ui?.sections, [
    {
      title: "HARNESS CLI ARGUMENTS",
      options: ["provider", "model", "effort"],
      gap: 4,
    },
    { title: "HARNESS CLI ADVANCED ARGUMENTS", options: ["off", "systemPrompt"] },
  ]);
  assert.equal(SPECS.pi.options.systemPrompt.default, "");
});

it("finds no launch, section or row reference to an option owned by another agent", () => {
  const problems = Object.entries(SPECS).flatMap(([agent, spec]) =>
    ownReferenceProblems(agent, spec),
  );
  assert.deepEqual(problems, []);
});

it("names the agent, the position and the foreign option when a reference is not owned", () => {
  const codex = SPECS.codex;
  assert.deepEqual(
    ownReferenceProblems("codex", { ...codex, launch: [...codex.launch, "advisorModel"] }),
    ["codex launch: advisorModel"],
  );
  assert.deepEqual(
    ownReferenceProblems("codex", {
      ...codex,
      ui: { ...codex.ui, rows: [["effort", "advisorModel"]] },
    }),
    ["codex row: advisorModel"],
  );
  const pi = SPECS.pi;
  assert.deepEqual(
    ownReferenceProblems("pi", {
      ...pi,
      ui: {
        sections: [{ title: "HARNESS CLI ADVANCED ARGUMENTS", options: ["off", "fast"] }],
      },
    }),
    ['pi section "HARNESS CLI ADVANCED ARGUMENTS": fast'],
  );
  assert.deepEqual(
    ownReferenceProblems("codex", { ...codex, launch: [...codex.launch, "codexOff"] }),
    [],
  );
});

it("rejects a wrong select callback and a wrong select slot and accepts the declared types", () => {
  type SelectProps = SelectTriggerOptions;
  // @ts-expect-error onToggle receives a Context, not a string
  const wrongCallback: SelectProps["onToggle"] = (cx: string) => void cx;
  const declaredCallback: SelectProps["onToggle"] = (cx: Context) => void cx;
  // @ts-expect-error valueEl must be an Element or null, not a string
  const wrongSlot: SelectProps["valueEl"] = "label";
  const declaredSlot: SelectProps["valueEl"] = null;
  assert.deepEqual(
    [typeof wrongCallback, typeof declaredCallback, wrongSlot, declaredSlot],
    ["function", "function", "label", null],
  );
});
