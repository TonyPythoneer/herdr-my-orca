import { readTextFile } from "herdr";
import type { SettingsFile } from "./model-catalog.js";

export function parseManagerSettings(text: string | null): {
  disabled: Set<string>;
  herdrEnv: boolean;
} {
  try {
    const saved = JSON.parse(text ?? "{}") as { disabled?: string[]; herdrEnv?: boolean };
    return {
      disabled: new Set(
        Array.isArray(saved.disabled)
          ? saved.disabled.filter((key) => typeof key === "string")
          : [],
      ),
      herdrEnv: saved.herdrEnv !== false,
    };
  } catch {
    return { disabled: new Set(), herdrEnv: true };
  }
}

export const gatewayEnabled = (text: string | null): boolean => {
  try {
    return (JSON.parse(text as string) as { enabled?: unknown }).enabled === true;
  } catch {
    return false;
  }
};

export async function readConfigurationWriteBase(
  file: string,
  snapshot: string | null,
  agentKey: string,
): Promise<{ all: SettingsFile; base: string | null }> {
  const base = await readTextFile(file);
  const all = JSON.parse(base ?? "{}") as SettingsFile;
  if (!all || typeof all !== "object" || Array.isArray(all))
    throw new Error("Invalid agent-config.json");
  const before = JSON.parse(snapshot ?? "{}") as SettingsFile;
  if (JSON.stringify(before[agentKey]) !== JSON.stringify(all[agentKey])) {
    throw new Error("This agent changed on disk. Reopen its settings before saving again.");
  }
  return { all, base };
}
