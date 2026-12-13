export type ProviderLogoIcon = { path: string; image?: boolean };

export const STATUS_BAR_PROVIDER_LOGO_ICONS: Partial<Record<string, ProviderLogoIcon>> = {
  antigravity: { path: "antigravity.svg", image: true },
  commandcode: { path: "command-code.svg" },
  "github-copilot": { path: "copilot.svg" },
  claude: { path: "claude.svg" },
  anthropic: { path: "claude.svg" },
  codex: { path: "codex.svg" },
  openai: { path: "codex.svg" },
  opencode: { path: "opencode.svg" },
  cursor: { path: "cursor.svg", image: true },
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
