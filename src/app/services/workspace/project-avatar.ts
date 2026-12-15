import { appHome, exec } from "herdr";
import {
  PROJECT__AVATAR_COMMAND_TIMEOUT_MS,
  PROJECT__AVATAR_FETCH_MAX_SECONDS,
} from "@/settings/system-settings/projects-policy";
import type { Context } from "gpui-kit";

const avatarPath = (url: string): string => `avatars/${url.replace(/[^A-Za-z0-9.-]+/g, "_")}.png`;
const avatarTried = new Set<string>();
const avatarWritten = new Set<string>();

export function ensureAvatar(url: string | null | undefined, cx: Context): void {
  if (!url || avatarTried.has(url)) return;
  avatarTried.add(url);
  const rel = avatarPath(url);
  const path = `${appHome()}/${rel}`;
  cx.spawn(async (taskCx) => {
    try {
      const dir = `${appHome()}/avatars`;
      await exec("mkdir", ["-p", dir], { timeout: PROJECT__AVATAR_COMMAND_TIMEOUT_MS });
      const check = await exec("test", ["-s", path], {
        timeout: PROJECT__AVATAR_COMMAND_TIMEOUT_MS,
      });
      if (check.code !== 0) {
        const tmp = `${path}.tmp`;
        const r = await exec(
          "curl",
          ["-sfL", "--max-time", `${PROJECT__AVATAR_FETCH_MAX_SECONDS}`, url, "-o", tmp],
          { timeout: PROJECT__AVATAR_COMMAND_TIMEOUT_MS },
        );
        if (r.code !== 0) return;
        const conv = await exec("convert", [tmp, `png:${path}`], {
          timeout: PROJECT__AVATAR_COMMAND_TIMEOUT_MS,
        });
        if (conv.code !== 0)
          await exec("mv", [tmp, path], { timeout: PROJECT__AVATAR_COMMAND_TIMEOUT_MS });
        else await exec("rm", ["-f", tmp], { timeout: PROJECT__AVATAR_COMMAND_TIMEOUT_MS });
      }
      avatarWritten.add(url);
      taskCx.notify();
    } catch {}
  });
}

export function avatarFile(url: string | null | undefined): string | null {
  return url && avatarWritten.has(url) ? avatarPath(url) : null;
}
