export type ProviderMark = { path: string; image?: boolean };

export const PROVIDER_MARKS: Partial<Record<string, ProviderMark>> = {
  antigravity: { path: "antigravity.png", image: true },
  commandcode: { path: "command-code.svg" },
  "github-copilot": { path: "copilot.svg" },
  claude: { path: "claude.svg" },
  anthropic: { path: "claude.svg" },
  codex: { path: "codex.svg" },
  openai: { path: "codex.svg" },
  opencode: { path: "opencode.svg" },
  cursor: { path: "cursor.png", image: true },
  omp: { path: "omp.svg", image: true },
};

export const PROVIDER_ORDER = [
  "antigravity",
  "claude",
  "anthropic",
  "codex",
  "openai",
  "opencode",
  "commandcode",
  "github-copilot",
  "cursor",
];
