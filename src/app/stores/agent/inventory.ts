import { exec, knownAgents, type Program } from "herdr";
import { DEEPAI_CODE__APP_ID } from "@/settings/definitions/deepai-code";
import { FREEBUFF__APP_ID } from "@/settings/definitions/freebuff";
import {
  AGENT_SETTINGS__FRESH_CHECK_CACHE_MS,
  AGENT_SETTINGS__INSTALL_CHECK_TIMEOUT_MS,
} from "@/settings/system-settings/agent-settings-timeouts";
import {
  checkArgs,
  commandCheckScript,
  executableNames,
  parseCommandCheck,
} from "@/app/stores/agent/install-status";
import { MANAGER_PATH, PROGRAMS_PATH, readSettingsFile } from "@/app/storage/disk/agent-settings";
import { parseAgentInventory } from "@/app/stores/agent/inventory-state";

export type KnownAgent = Program & { run: string[]; installed: boolean };
export type DiskRead = {
  known: KnownAgent[] | null;
  failure: unknown;
  programs: string | null | undefined;
  manager: string | null | undefined;
};

export function splitInventory<T extends { key: string; installed: boolean }>(
  agents: readonly T[] | null | undefined,
  disabled: ReadonlySet<string> = new Set(),
): { installed: Array<T & { enabled: boolean }>; available: Array<T & { enabled: boolean }> } {
  const withEnabled = (agents ?? []).map((agent) => ({
    ...agent,
    enabled: Boolean(agent.installed) && !disabled.has(agent.key),
  }));
  return {
    installed: withEnabled.filter((agent) => agent.installed),
    available: withEnabled.filter((agent) => !agent.installed),
  };
}

export function publishedUnofficialInstalled(inventory: unknown, key: string): boolean | undefined {
  return parseAgentInventory(inventory)?.unofficial?.find((row) => row.key === key)?.installed;
}

export function applyFreshInstalled<T extends { key: string }>(
  agents: readonly T[] | null | undefined,
  freshByKey: ReadonlyMap<string, boolean>,
): T[] {
  return (agents ?? []).map((agent) =>
    freshByKey.has(agent.key) ? { ...agent, installed: freshByKey.get(agent.key) } : agent,
  );
}

export async function readDiskInventory(): Promise<DiskRead> {
  const disk: DiskRead = { known: null, failure: null, programs: undefined, manager: undefined };
  try {
    [disk.known, disk.programs, disk.manager] = await Promise.all([
      knownAgents().catch((error) => {
        disk.failure = error;
        return null;
      }),
      readSettingsFile(PROGRAMS_PATH),
      readSettingsFile(MANAGER_PATH),
    ]);
  } catch (error) {
    disk.failure = error;
  }
  return disk;
}

let freshCheckCache: { key: string; result: Map<string, boolean>; at: number } | null = null;

export async function checkFreshlyInstalled(
  rows: readonly { key: string; run: readonly string[] }[],
  shell: string,
  cachePolicy: "default" | "bypass" = "default",
): Promise<Map<string, boolean> | null> {
  const commands = [...executableNames(rows), FREEBUFF__APP_ID, DEEPAI_CODE__APP_ID];
  if (rows.length === 0) return null;
  const key = `${shell}\0${commands.join("\0")}`;
  const now = Date.now();
  if (
    cachePolicy === "default" &&
    freshCheckCache?.key === key &&
    now - freshCheckCache.at < AGENT_SETTINGS__FRESH_CHECK_CACHE_MS
  )
    return new Map(freshCheckCache.result);
  const script = commandCheckScript(shell);
  const attempt = async (interactive: boolean): Promise<Map<string, boolean>> => {
    const result = await exec(shell, checkArgs(shell, script, commands, interactive), {
      timeout: AGENT_SETTINGS__INSTALL_CHECK_TIMEOUT_MS,
    });
    if (result.code !== 0)
      throw new Error(result.stderr.trim() || `${shell} exited ${result.code}`);
    const answers = parseCommandCheck(result.stdout, commands.length);
    return new Map<string, boolean>([
      ...rows.map((row, index): [string, boolean] => [row.key, answers[index]]),
      [FREEBUFF__APP_ID, answers[rows.length]],
      [DEEPAI_CODE__APP_ID, answers[rows.length + 1]],
    ]);
  };
  const result = await (async () => {
    try {
      return await attempt(true);
    } catch (first) {
      try {
        return await attempt(false);
      } catch {
        throw first;
      }
    }
  })();
  if (cachePolicy === "default") freshCheckCache = { key, result, at: now };
  return result;
}
