import type { AgentLaunchOptionsKey } from "@/settings/definitions/agent-catalog";

export type TemplateValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | TemplateValue[]
  | { [key: string]: TemplateValue };
type OptionItem = { id: string; label?: string; argv?: TemplateValue[]; expand?: string };
export type OptionSpec = {
  type: "provider" | "model" | "effort" | "toggle" | "select" | "editor" | "checklist";
  label: string;
  argv?: TemplateValue[];
  default?: TemplateValue;
  omit?: Array<string | null>;
  source?: string;
  choices?: string[];
  items?: OptionItem[];
  bulk?: boolean;
  language?: string;
  groups?: Array<{ id: string; label: string }>;
  group?: string;
};
export type AgentSpec<Options extends Record<string, OptionSpec> = Record<string, OptionSpec>> = {
  label: string;
  command: string;
  models: { shell: string; parser: string; default?: string };
  options: Options;
  launch: Array<keyof Options & string>;
  wrap?: { env?: Record<string, TemplateValue>; suffix?: string[]; after?: string };
  ui?: {
    sections?: Array<{ title: string; options: Array<keyof Options & string>; gap?: number }>;
    rows?: Array<Array<keyof Options & string>>;
    reset?: boolean;
  };
};

function defineAgentSpecs<const Specs extends Record<AgentLaunchOptionsKey, AgentSpec>>(
  specs: Specs &
    Record<Exclude<keyof Specs, AgentLaunchOptionsKey>, never> & {
      [Key in AgentLaunchOptionsKey]: AgentSpec<Specs[Key]["options"]>;
    },
): Specs {
  return specs;
}
export type ModelEntry = {
  id: string;
  label: string;
  efforts: string[];
  fallbackEffort?: string;
  fast?: boolean;
  group?: string;
  free?: boolean;
};

export const DEFAULT_AGENTS = {
  scout: {
    description: "Research repository and documentation",
    model: "haiku",
    tools: ["Read", "Grep", "Glob"],
    prompt: "Investigate the codebase. Return concise findings. Do not modify files.",
  },
  checker: {
    description: "Review significant code changes",
    model: "opus",
    tools: ["Read", "Grep", "Glob"],
    prompt: "Review changes for correctness, bugs, and risks. Do not modify files.",
  },
} satisfies Record<string, { description: string; model: string; tools: string[]; prompt: string }>;

export const DEFAULT_AGENTS_TEXT = JSON.stringify(DEFAULT_AGENTS, null, 2);

export const DEFAULT_PROMPT = `You are the primary implementation agent.

Delegate research to scout.
Write and test code yourself.
Ask checker to review significant changes.

Consult the advisor:
1. Before finalizing complex plans.
2. When the same error occurs twice.
3. Before declaring complex work complete.

Before finishing, verify the change by running checks on the edge cases that matter for it. Then reply with only: your answer, the one or two checks that best prove it, anything that failed or remains risky, and decisions only a human can make. Leave out the rest of your process.`;

const CODEX_ITEMS = [
  "plugins",
  "apps",
  "remote_plugin",
  "plugin_sharing",
  "browser_use",
  "browser_use_external",
  "computer_use",
  "image_generation",
  "in_app_browser",
  "skill_search",
  "skill_mcp_dependency_install",
].map((id) => ({
  id,
  argv: ["--disable", "{id}"],
}));

const PI_ITEMS = [
  { id: "extensions", argv: ["--no-extensions"] },
  { id: "mcp", argv: ["--no-mcp"] },
  { id: "skills", argv: ["--no-skills"] },
  { id: "prompt_templates", argv: ["--no-prompt-templates"] },
  { id: "themes", argv: ["--no-themes"] },
  { id: "context_files", argv: ["--no-context-files"] },
  { id: "session", argv: ["--no-session"] },
  { id: "offline", argv: ["--offline"] },
];

export const PI_THINKING = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

export const SPECS = defineAgentSpecs({
  claude: {
    label: "Claude",
    command: "claude",

    models: {
      shell: `printf '%s\\n' '{"type":"control_request","request_id":"orca-agent-flyout","request":{"subtype":"initialize"}}' | claude -p --input-format stream-json --output-format stream-json --verbose`,
      parser: "claudeInitialize",
    },
    options: {
      provider: { type: "provider", label: "MODEL SOURCE" },
      model: { type: "model", label: "MODEL", argv: ["--model", "{v}"] },
      effort: { type: "effort", label: "EFFORT", argv: ["--effort", "{v}"], omit: [""] },
      fast: { type: "toggle", label: "FAST", argv: ["--fast-mode"], default: false },
      advisorModel: {
        type: "select",
        label: "ADVISOR",
        choices: ["none", "opus", "haiku", "fable", "sonnet"],
        default: "opus",
        argv: ["--advisor", "{v}"],
        omit: ["none"],
      },
      outputStyle: {
        type: "select",
        label: "OUTPUT STYLE",
        source: "claudeOutputStyles",
        default: "default",
        argv: ["--settings", { json: { outputStyle: "{v}" } }],
        omit: ["default"],
      },
      agents: {
        type: "editor",
        label: "Agents",
        language: "json",
        default: DEFAULT_AGENTS_TEXT,
        argv: ["--agents", "{v}"],
      },
      systemPrompt: {
        type: "editor",
        label: "Append system prompt",
        default: DEFAULT_PROMPT,
        argv: ["--append-system-prompt", "{v}"],
      },
    },
    launch: ["model", "effort", "fast", "advisorModel", "outputStyle", "agents", "systemPrompt"],
    ui: {
      sections: [
        {
          title: "HARNESS CLI ARGUMENTS",
          options: ["provider", "model", "effort", "fast"],
          gap: 4,
        },
        {
          title: "HARNESS CLI ADVANCED ARGUMENTS",
          options: ["advisorModel", "outputStyle", "agents", "systemPrompt"],
        },
      ],
      rows: [
        ["provider", "model"],
        ["effort", "fast"],
        ["advisorModel", "outputStyle"],
      ],
      reset: true,
    },
  },
  codex: {
    label: "Codex",
    command: "codex",

    models: { shell: "codex debug models", parser: "codexCatalog" },
    options: {
      provider: { type: "provider", label: "MODEL SOURCE" },
      model: { type: "model", label: "MODEL", argv: ["-m", "{v}"] },
      effort: {
        type: "effort",
        label: "EFFORT",
        argv: ["-c", "model_reasoning_effort={v}"],
        omit: ["", null],
      },

      fast: {
        type: "toggle",
        label: "FAST",
        argv: ["-c", 'service_tier="priority"'],
        default: false,
      },
      codexOff: {
        type: "checklist",
        label: "DISABLE",
        bulk: true,
        items: [...CODEX_ITEMS, { id: "mcp", expand: "codexMcp" }],
      },
    },
    launch: ["model", "effort", "fast", "codexOff"],
    ui: {
      sections: [
        {
          title: "HARNESS CLI ARGUMENTS",
          options: ["provider", "model", "effort", "fast"],
          gap: 4,
        },
        { title: "HARNESS CLI ADVANCED ARGUMENTS", options: ["codexOff"] },
      ],
      rows: [["effort", "fast"]],
    },
  },
  opencode: {
    label: "OpenCode",
    command: "opencode",

    models: { shell: "opencode api GET /api/model", parser: "opencodeCatalog" },
    options: {
      provider: { type: "provider", label: "MODEL SOURCE" },
      model: {
        type: "model",
        label: "MODEL",

        groups: [
          { id: "all", label: "All" },
          { id: "free", label: "Free" },
          { id: "paid", label: "Paid" },
          { id: "omlx", label: "OMLX" },
        ],
        group: "free",
      },
      effort: { type: "effort", label: "EFFORT" },
    },
    launch: ["model", "effort"],

    wrap: {
      env: { OPENCODE_CONFIG_CONTENT: { json: { model: "{model}" } } },
      suffix: ["--standalone"],
      after: "opencodeVariant",
    },
    ui: {
      sections: [
        { title: "HARNESS CLI ARGUMENTS", options: ["provider", "model", "effort"], gap: 4 },
      ],
    },
  },
  pi: {
    label: "Pi",
    command: "pi",

    models: { shell: "pi --list-models", parser: "piTable", default: "Default" },
    options: {
      provider: { type: "provider", label: "MODEL SOURCE" },
      model: { type: "model", label: "MODEL", argv: ["--model", "{v}"] },
      effort: { type: "effort", label: "THINKING", argv: ["--thinking", "{v}"], omit: [""] },
      off: { type: "checklist", label: "TURN OFF", bulk: true, items: PI_ITEMS },
      systemPrompt: {
        type: "editor",
        label: "Append system prompt",
        default: "",
        argv: ["--append-system-prompt", "{v}"],
      },
    },
    launch: ["model", "effort", "off", "systemPrompt"],
    ui: {
      sections: [
        { title: "HARNESS CLI ARGUMENTS", options: ["provider", "model", "effort"], gap: 4 },
        { title: "HARNESS CLI ADVANCED ARGUMENTS", options: ["off", "systemPrompt"] },
      ],
    },
  },
});
