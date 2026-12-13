import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { agentOpenState } from "@/app/stores/agents/agent-manager-state";
import { run } from "@/app/apis/native/herdr/core-routing";

export function openAgentSettings(agentKey?: string): void {
  agentOpenState.set(agentKey ? { key: agentKey } : null);
  run(HERDR__COMMAND_ID.layoutShow, { id: "agent-settings-page" });
}
