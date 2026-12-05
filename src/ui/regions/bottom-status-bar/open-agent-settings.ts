import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { setShared } from "herdr";
import { run } from "../../../apis/native/herdr/core-routing.js";

export function openAgentSettings(agentKey?: string): void {
  setShared("agent-manager.open-agent", agentKey ? { key: agentKey } : null);
  run(HERDR__COMMAND_ID.layoutShow, { id: "agent-settings-page" });
}
