import { exec } from "herdr";
import { APP_NAME, APP_PREFIX } from "../../config/definitions/app.js";

const RUNTIME_PROCESS_NAMES = new Set(["Herdr", "herdr-core"]);

export async function appProcessId(): Promise<number | null> {
  try {
    const result = await exec("sh", ["-c", "echo $PPID"]);
    if (result.code !== 0) return null;
    const pid = Number(result.stdout.trim());
    if (!Number.isSafeInteger(pid) || pid <= 1) return null;
    const process = await exec("ps", ["-o", "comm=", "-p", String(pid)]);
    if (process.code !== 0) return null;
    const executable = process.stdout.trim().split("/").at(-1) ?? "";
    const name = executable.toLowerCase();
    if (!name) return null;
    return name === APP_NAME.toLowerCase() ||
      name === APP_PREFIX.toLowerCase() ||
      RUNTIME_PROCESS_NAMES.has(executable)
      ? pid
      : null;
  } catch {
    return null;
  }
}
