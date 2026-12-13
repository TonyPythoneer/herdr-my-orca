import { knownAgents } from "herdr";
import type { DiscoveredAgent } from "@/app/models/agent";

export async function discoverAgents(machine: string | null): Promise<DiscoveredAgent[]> {
  return (await knownAgents({ on: machine })) as DiscoveredAgent[];
}
