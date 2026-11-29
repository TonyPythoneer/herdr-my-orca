import { appHome, exec, home, knownAgents, readTextFile, watchFolder } from "herdr";
import { STATUS_BAR__WATCHED_USAGE_FOLDERS } from "../../config/system-settings/status-bar.js";
import type { Cx } from "../worktrees/follow-terminal.js";
import { gatewayReadings } from "./gateway-usage.js";
import { probeLocal } from "./local-usage.js";
import { probeAllProviders, type UsageReading } from "./usage.js";

export async function readProviderUsage(): Promise<UsageReading[]> {
  const { providers } = await probeAllProviders({ exec, home: home() });
  const installed = await knownAgents()
    .then(
      (agents) => new Set(agents.filter((agent) => agent.installed).map((agent) => agent.run[0])),
    )
    .catch(() => null);
  return [...(await probeLocal(exec, installed)), ...providers];
}

export async function readGatewayUsage(): Promise<UsageReading[] | null> {
  const root = `${appHome()}/litellm-gateway/events.jsonl`;
  const texts = await Promise.all(
    [root + ".1", root].map((path) => readTextFile(path).catch(() => null)),
  );
  return texts.every((text) => text === null) ? null : gatewayReadings(texts);
}

export function watchUsageFolders(cx: Cx, onChange: (cx: Cx) => void): void {
  for (const dir of STATUS_BAR__WATCHED_USAGE_FOLDERS(home())) {
    cx.spawn(async (jobCx) => {
      try {
        for (;;) {
          await watchFolder(dir);
          onChange(jobCx);
        }
      } catch {}
    });
  }
}
