import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands";
import { setShared } from "herdr";
import { run } from "../../../apis/native/herdr/core-routing";

export function openAgentSettings(agentKey?: string): void {
  setShared("agent-manager.open-agent", agentKey ? { key: agentKey } : null);
  run(HERDR__COMMAND_ID.layoutShow, { id: "agent-settings-page" });
}
