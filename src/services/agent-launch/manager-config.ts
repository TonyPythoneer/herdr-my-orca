import { appHome, readTextFile } from "herdr";
import { AGENT_MANAGER_FILE } from "../../config/definitions/agent-launch-storage.js";

export type ManagerSettings = { disabled: Set<string>; herdrEnv: boolean };

const MANAGER_FILE = `${appHome()}/${AGENT_MANAGER_FILE}`;

export function parseManagerSettings(text: string | null | undefined): ManagerSettings {
  try {
    const saved = JSON.parse(text ?? "{}") as { disabled?: unknown; herdrEnv?: unknown };
    return {
      disabled: new Set(
        Array.isArray(saved.disabled)
          ? saved.disabled.filter((key): key is string => typeof key === "string")
          : [],
      ),
      herdrEnv: saved.herdrEnv !== false,
    };
  } catch {
    return { disabled: new Set(), herdrEnv: true };
  }
}

export async function readManagerSettings(): Promise<ManagerSettings> {
  const text = await readTextFile(MANAGER_FILE).catch(() => null);
  return parseManagerSettings(text);
}

export function withHerdrEnvArgv(argv: string[], herdrEnv: boolean): string[] {
  return herdrEnv ? ["env", "HERDR_ENV=1", ...argv] : argv;
}

export async function withLocalProgramRuns<T extends { key?: string; run?: string[] }>(
  agents: T[] | null | undefined,
): Promise<T[]> {
  const text = await readTextFile(`${appHome()}/programs.json`).catch(() => undefined);
  if (text === undefined || text === null) return agents ?? [];
  let root: { programs?: Record<string, { run?: unknown }> } | null;
  try {
    root = JSON.parse(text) as typeof root;
  } catch {
    return agents ?? [];
  }
  return (agents ?? []).map((agent) => {
    const override = root?.programs?.[agent.key ?? ""]?.run;
    if (
      Array.isArray(override) &&
      override.length &&
      override.every((part) => typeof part === "string")
    )
      return { ...agent, run: [...override] };
    return agent;
  });
}
