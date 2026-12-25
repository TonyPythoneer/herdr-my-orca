import { DEEPAI_CODE__APP_ID } from "@/settings/definitions/deepai-code";

export type AgentDefinition = {
  readonly label: string;
  readonly defaultRun: readonly string[];
  readonly homepage: string;
  readonly launchOptions?: true;
  readonly hostProgram?: {
    readonly run: readonly string[];
    readonly icon?: string;
    readonly tint?: boolean;
    readonly tile?: string;
    readonly color?: string;
  };
};

export const AGENT_DEFINITIONS = {
  claude: {
    launchOptions: true,
    label: "Claude Code",
    defaultRun: ["claude"],
    homepage: "https://code.claude.com/docs",
    hostProgram: { run: ["claude", "--dangerously-skip-permissions"] },
  },
  codex: {
    launchOptions: true,
    label: "Codex",
    defaultRun: ["codex", "--no-daemon"],
    homepage: "https://github.com/openai/codex",
    hostProgram: {
      run: [
        "codex",
        "--no-daemon",
        "-c",
        "disable_paste_burst=true",
        "--dangerously-bypass-approvals-and-sandbox",
      ],
    },
  },
  pi: { label: "Pi", defaultRun: ["pi"], homepage: "https://pi.dev", launchOptions: true },
  opencode: {
    launchOptions: true,
    label: "OpenCode",
    defaultRun: ["opencode"],
    homepage: "https://opencode.ai/docs/cli/",
  },
  cursor: {
    label: "Cursor",
    defaultRun: ["agent"],
    homepage: "https://cursor.com/cli",
    hostProgram: { run: ["agent", "--yolo"] },
  },
  copilot: {
    label: "GitHub Copilot",
    defaultRun: ["copilot"],
    homepage: "https://docs.github.com/en/copilot/how-tos/set-up/install-copilot-cli",
    hostProgram: { run: ["copilot", "--yolo"] },
  },
  amp: {
    label: "Amp",
    defaultRun: ["amp"],
    homepage: "https://ampcode.com/manual#install",
    hostProgram: { run: ["amp", "--dangerously-allow-all"] },
  },
  gemini: {
    label: "Gemini",
    defaultRun: ["gemini"],
    homepage: "https://github.com/google-gemini/gemini-cli",
    hostProgram: { run: ["gemini", "--yolo"] },
  },
  grok: {
    label: "Grok",
    defaultRun: ["grok"],
    homepage: "https://x.ai/cli",
    hostProgram: { run: ["grok", "--permission-mode", "bypassPermissions"] },
  },
  antigravity: {
    label: "Antigravity",
    defaultRun: ["agy"],
    homepage: "https://antigravity.google/docs/cli-overview",
    hostProgram: { run: ["agy", "--dangerously-skip-permissions"] },
  },
  boldcreate: {
    label: "BoldCreate",
    defaultRun: ["boldcreate"],
    homepage: "https://docs.boldcreate.ai/cli/getting-started/installation",
  },
  crush: {
    label: "Crush",
    defaultRun: ["crush"],
    homepage: "https://github.com/charmbracelet/crush",
    hostProgram: { run: ["crush", "--yolo"] },
  },
  "dsh-tui": {
    label: "DSH TUI",
    defaultRun: ["dsh-tui"],
    homepage: "https://github.com/ccch1mneyyy/dsh-TUI#quick-start",
  },
  empryo: {
    label: "Empryo",
    defaultRun: ["empryo"],
    homepage: "https://empryo.com/docs/installation",
  },
  goose: {
    label: "Goose",
    defaultRun: ["goose"],
    homepage: "https://goose-docs.ai/docs/quickstart/",
  },
  hermes: {
    label: "Hermes",
    defaultRun: ["hermes"],
    homepage: "https://hermes-agent.nousresearch.com/docs/",
    hostProgram: { run: ["hermes", "--yolo"] },
  },
  kimi: {
    label: "Kimi Code",
    defaultRun: ["kimi"],
    homepage: "https://www.kimi.com/code/docs/en/kimi-code-cli/getting-started.html",
    hostProgram: { run: ["kimi", "--auto"] },
  },
  kiro: {
    label: "Kiro",
    defaultRun: ["kiro-cli"],
    homepage: "https://kiro.dev/docs/cli/",
    hostProgram: { run: ["kiro-cli", "--trust-all-tools"] },
  },
  omp: {
    label: "OMP",
    defaultRun: ["omp"],
    homepage: "https://omp.sh",
    hostProgram: {
      icon: "icons/omp.svg",
      tint: false,
      run: ["omp"],
      tile: "#1c1d21",
      color: "#ffffff",
    },
  },
  pig: {
    label: "PiG",
    defaultRun: ["pig"],
    homepage: "https://www.pi-in-go.dev/install/",
  },
  qoder: {
    label: "Qoder",
    defaultRun: ["qodercli"],
    homepage: "https://docs.qoder.com/cli/overview",
    hostProgram: { run: ["qodercli", "--dangerously-skip-permissions"] },
  },
  swival: {
    label: "Swival",
    defaultRun: ["swival"],
    homepage: "https://github.com/Swival/swival#quick-start",
  },
} as const satisfies Record<string, AgentDefinition>;

export type AgentKey = keyof typeof AGENT_DEFINITIONS;
export type AgentLaunchOptionsKey =
  | {
      [Key in AgentKey]: (typeof AGENT_DEFINITIONS)[Key] extends { launchOptions: true }
        ? Key
        : never;
    }[AgentKey]
  | typeof DEEPAI_CODE__APP_ID;

export const AGENT_KEYS = Object.keys(AGENT_DEFINITIONS) as AgentKey[];

export const AGENT = Object.fromEntries(AGENT_KEYS.map((key) => [key, key])) as {
  readonly [K in AgentKey]: K;
};

export type AgentHandoffSpec = {
  readonly id: string;
  readonly name: string;
  readonly run: readonly string[];
};

export const AGENT_HANDOFF_SPECS: readonly AgentHandoffSpec[] = [
  {
    id: AGENT.claude,
    name: AGENT_DEFINITIONS.claude.label,
    run: AGENT_DEFINITIONS.claude.defaultRun,
  },
  {
    id: AGENT.opencode,
    name: AGENT_DEFINITIONS.opencode.label,
    run: AGENT_DEFINITIONS.opencode.defaultRun,
  },
  { id: AGENT.codex, name: AGENT_DEFINITIONS.codex.label, run: ["codex"] },
  { id: AGENT.pi, name: AGENT_DEFINITIONS.pi.label, run: AGENT_DEFINITIONS.pi.defaultRun },
  {
    id: AGENT.gemini,
    name: AGENT_DEFINITIONS.gemini.label,
    run: AGENT_DEFINITIONS.gemini.defaultRun,
  },
  { id: "agy", name: AGENT_DEFINITIONS.antigravity.label, run: ["agy"] },
  { id: AGENT.cursor, name: "Cursor Agent", run: ["cursor-agent"] },
  { id: "aider", name: "Aider", run: ["aider"] },
];

export const AGENTS_WITH_ORIGINAL_LOGO_COLORS: ReadonlySet<string> = new Set<string>([
  AGENT.omp,
  "droid",
  "kilo",
  AGENT.gemini,
  AGENT.cursor,
  AGENT.grok,
  AGENT.qoder,
  AGENT.hermes,
  AGENT["dsh-tui"],
  "freebuff",
  DEEPAI_CODE__APP_ID,
]);
export const OFFICIAL_AGENT_KEYS: ReadonlySet<string> = new Set(AGENT_KEYS);

export const isAgentKey = (value: unknown): value is AgentKey =>
  typeof value === "string" && Object.hasOwn(AGENT_DEFINITIONS, value);

export const hasAgentLaunchOptions = (key: unknown): key is AgentLaunchOptionsKey =>
  key === DEEPAI_CODE__APP_ID || (isAgentKey(key) && "launchOptions" in AGENT_DEFINITIONS[key]);
