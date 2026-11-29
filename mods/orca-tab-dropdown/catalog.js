import { withLocalProgramRuns } from "./manager-config.js";
import { knownAgents } from "herdr";

                                       
async function fetchAgentCatalog(machine) {
	const agents = await knownAgents({ on: machine });
	return machine ? agents : withLocalProgramRuns(agents);
}

export { fetchAgentCatalog };
