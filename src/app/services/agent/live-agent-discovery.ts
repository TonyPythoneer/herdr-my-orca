import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { agents, spaces, type AgentInfo, type SpaceInfo } from "herdr";
import { run } from "@/app/apis/native/herdr/core-routing";
import { projectRuntimeSnapshot, readUserProjects } from "@/app/stores/workspace/project-catalog";

export function focusLiveAgent(address: string): void {
  run(HERDR__COMMAND_ID.agentFocus, { terminal: address });
}

export function discoverRuntime() {
  return projectRuntimeSnapshot(readUserProjects(), spaces(), [], agents() ?? []);
}

export function discoverLiveAgents(): AgentInfo[] {
  return discoverRuntime().agents;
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
