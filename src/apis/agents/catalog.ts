import { knownAgents } from "herdr";
import type { DiscoveredAgent } from "../../models/agent";

export async function discoverAgents(machine: string | null): Promise<DiscoveredAgent[]> {
  return (await knownAgents({ on: machine })) as DiscoveredAgent[];
}
