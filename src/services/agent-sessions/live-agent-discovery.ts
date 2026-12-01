import { agents, run, spaces, type AgentInfo, type SpaceInfo } from "herdr";

export function focusLiveAgent(address: string): void {
  run("agent.focus", { terminal: address });
}

export function discoverLiveAgents(): AgentInfo[] {
  return agents() ?? [];
}

export function discoverSpaces(): SpaceInfo[] {
  return spaces() ?? [];
}

export function liveAgents(
  all: AgentInfo[],
  scope: string,
  activeSpace: SpaceInfo | undefined,
  allSpaces: SpaceInfo[],
  isSameProject: (space: SpaceInfo | undefined) => boolean,
): AgentInfo[] {
  if (scope === "workspace" && activeSpace) {
    return all.filter((agent) => agent.space === activeSpace.id);
  }
  if (scope === "project") {
    return all.filter((agent) =>
      isSameProject(allSpaces.find((space) => space.id === agent.space)),
    );
  }
  return all;
}
