import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { agentOpenState } from "@/stores/agents/agent-manager-state";
import { run } from "@/apis/native/herdr/core-routing";

export function openAgentSettings(agentKey?: string): void {
  agentOpenState.set(agentKey ? { key: agentKey } : null);
  run(HERDR__COMMAND_ID.layoutShow, { id: "agent-settings-page" });
}
