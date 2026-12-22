import { exec } from "herdr";
import { detectFreebuff } from "@/app/apis/agents/freebuff";
import { cachedAgentBar } from "@/app/stores/agent/agent-bar-cache";
import { readAgentSwitchState } from "@/app/stores/agent/switches";
import { FREEBUFF__APP_ID } from "@/settings/definitions/freebuff";

export function freebuffShown(installed: boolean | undefined, disabled: ReadonlySet<string>) {
  return installed === true && !disabled.has(FREEBUFF__APP_ID);
}

export async function resolveFreebuffShown(): Promise<boolean> {
  const { disabled } = await readAgentSwitchState(true);
  const installed = cachedAgentBar(null)?.freebuff ?? (await detectFreebuff(exec));
  return freebuffShown(installed, disabled);
}
