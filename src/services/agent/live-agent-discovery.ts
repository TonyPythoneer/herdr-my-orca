import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";
import { agents, spaces, type AgentInfo, type SpaceInfo } from "herdr";
import { run } from "../../apis/native/herdr/core-routing.js";
import {
  projectRuntimeSnapshot,
  readUserProjects,
} from "../../stores/workspace/project-catalog.js";

export function focusLiveAgent(address: string): void {
  run(HERDR__COMMAND_ID.agentFocus, { terminal: address });
}

export function discoverLiveAgents(): AgentInfo[] {
  return projectRuntimeSnapshot(readUserProjects(), spaces(), [], agents() ?? []).agents;
}

export function discoverSpaces(): SpaceInfo[] {
  return projectRuntimeSnapshot(readUserProjects(), spaces()).spaces;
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
