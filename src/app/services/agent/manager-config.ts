import { appHome, readTextFile } from "herdr";
import { parseManagerConfig } from "@/app/stores/agent/state";
import { AGENT_MANAGER_FILE } from "@/settings/definitions/agent-launch-storage";

export type ManagerSettings = { disabled: Set<string>; herdrEnv: boolean };

const MANAGER_FILE = `${appHome()}/${AGENT_MANAGER_FILE}`;

export async function readManagerSettings(): Promise<ManagerSettings> {
  const parsed = parseManagerConfig(await readTextFile(MANAGER_FILE).catch(() => null));
  return "error" in parsed
    ? { disabled: new Set(), herdrEnv: true }
    : { disabled: parsed.disabled, herdrEnv: parsed.herdrEnv };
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
