import { AGENT_DEFINITIONS } from "./definitions/agent-catalog.js";

export const PROGRAMS = {
  programs: Object.fromEntries(
    Object.entries(AGENT_DEFINITIONS).flatMap(([key, agent]) =>
      agent.hostProgram
        ? [[key, { ...(key === "omp" ? { name: agent.label } : {}), ...agent.hostProgram }]]
        : [],
    ),
  ),
};
