import { exec, knownAgents, type Program } from "herdr";
import { FREEBUFF__APP_ID } from "../../config/definitions/freebuff.js";
import { AGENT_SETTINGS__INSTALL_CHECK_TIMEOUT_MS } from "../../config/system-settings/agent-settings-timeouts.js";
import {
  checkArgs,
  commandCheckScript,
  executableNames,
  parseCommandCheck,
} from "./install-status.js";
import {
  MANAGER_PATH,
  PROGRAMS_PATH,
  readSettingsFile,
} from "../../storage/disk/agent-settings.js";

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

export async function checkFreshlyInstalled(
  rows: readonly { key: string; run: readonly string[] }[],
  shell: string,
): Promise<Map<string, boolean> | null> {
  const commands = [...executableNames(rows), FREEBUFF__APP_ID];
  if (rows.length === 0) return null;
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
    ]);
  };
  try {
    return await attempt(true);
  } catch (first) {
    try {
      return await attempt(false);
    } catch {
      throw first;
    }
  }
}
