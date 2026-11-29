import { appHome, readTextFile } from "herdr";

const MANAGER_FILE = `${appHome()}/agent-manager.json`;

export async function readManagerConfig(): Promise<ReturnType<typeof parseManager>> {
  const text = await readTextFile(MANAGER_FILE).catch(() => null);
  return parseManager(text);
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

export function parseManager(text: string | null | undefined): {
  disabled: Set<string>;
  herdrEnv: boolean;
} {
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
