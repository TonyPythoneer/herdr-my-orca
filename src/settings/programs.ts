import { AGENT_DEFINITIONS, type AgentKey } from "@/settings/definitions/agent-catalog";

const PROGRAM_ORDER: readonly AgentKey[] = [
  "omp",
  "codex",
  "claude",
  "cursor",
  "copilot",
  "amp",
  "gemini",
  "grok",
  "antigravity",
  "crush",
  "hermes",
  "kimi",
  "kiro",
  "qoder",
];

export const PROGRAMS = {
  programs: Object.fromEntries(
    PROGRAM_ORDER.flatMap((key) => {
      const agent = AGENT_DEFINITIONS[key];
      return "hostProgram" in agent && agent.hostProgram
        ? [[key, { ...(key === "omp" ? { name: agent.label } : {}), ...agent.hostProgram }]]
        : [];
    }),
  ),
};
