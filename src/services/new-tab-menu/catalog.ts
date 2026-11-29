import { knownAgents } from "herdr";
import { withLocalProgramRuns } from "../agent-launch/manager-config.js";

export async function fetchAgentCatalog(machine: string | null) {
  const agents = await knownAgents({ on: machine });
  return machine ? agents : withLocalProgramRuns(agents);
}
