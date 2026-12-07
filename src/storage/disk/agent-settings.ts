import { appHome, exec, readTextFile, writeTextFile } from "herdr";
import { AGENT_MANAGER_FILE } from "@/config/definitions/agent-launch-storage";
import { PROVIDER_FILE, writeProviderFile } from "@/apis/agents/codex-provider";
import { BUILD_PROFILE } from "@/observability/profile";
import type { ObservationTraceId } from "@/observability/contracts";
import { observeStorageOperation } from "@/observability/recorder";

export const PROGRAMS_PATH = `${appHome()}/programs.json`;
export const MANAGER_PATH = `${appHome()}/${AGENT_MANAGER_FILE}`;
export const PROVIDERS_PATH = `${appHome()}/${PROVIDER_FILE}`;
export const PROVIDER_ICON_DIR = "provider-icons";

export function ownedProviderIcon(path: string | null | undefined): string | null {
  const prefix = `${appHome()}/${PROVIDER_ICON_DIR}/`;
  const rest = String(path ?? "").slice(prefix.length);
  return String(path ?? "").startsWith(prefix) &&
    rest !== "" &&
    !rest.includes("/") &&
    rest !== ".."
    ? (path ?? null)
    : null;
}

export const readSettingsFile = (path: string): Promise<string | null | undefined> =>
  readTextFile(path).catch(() => undefined);

export const removeSettingsFile = (path: string): Promise<unknown> =>
  exec("rm", ["-f", path]).catch(() => undefined);

export const readSettingsText = (
  path: string,
  defaultText: string | null | undefined,
  traceId?: ObservationTraceId,
): Promise<string | null | undefined> => {
  const read = () => readTextFile(path);
  const result =
    BUILD_PROFILE === "production"
      ? read()
      : observeStorageOperation(
          "storage.read",
          "src/storage/disk/agent-settings.ts#readSettingsText",
          read,
          traceId,
        );
  return result.catch(() => defaultText);
};

export const readProgramsText = (): Promise<string | null | undefined> =>
  readTextFile(PROGRAMS_PATH);

export const writeSettingsText = (
  path: string,
  text: string,
  base: string | null | undefined,
  traceId?: ObservationTraceId,
): Promise<null> => {
  const write = () => writeTextFile(path, text, base ?? null);
  return BUILD_PROFILE === "production"
    ? write()
    : observeStorageOperation(
        "storage.write",
        "src/storage/disk/agent-settings.ts#writeSettingsText",
        write,
        traceId,
      );
};

export const readProvidersText = (): Promise<string | null> =>
  readTextFile(PROVIDERS_PATH).catch(() => null);

export const writeProvidersText = (
  next: Parameters<typeof writeProviderFile>[1],
  text: string | null,
): ReturnType<typeof writeProviderFile> =>
  writeProviderFile({ appHome, exec, writeTextFile }, next, text);
