import { appHome, exec } from "herdr";
import { PROJECT__AVATAR_FETCH_MAX_SECONDS } from "../../config/system-settings/projects-policy.js";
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
      await exec("mkdir", ["-p", dir]);
      const check = await exec("test", ["-s", path]);
      if (check.code !== 0) {
        const tmp = `${path}.tmp`;
        const r = await exec("curl", [
          "-sfL",
          "--max-time",
          `${PROJECT__AVATAR_FETCH_MAX_SECONDS}`,
          url,
          "-o",
          tmp,
        ]);
        if (r.code !== 0) return;
        const conv = await exec("convert", [tmp, `png:${path}`]);
        if (conv.code !== 0) await exec("mv", [tmp, path]);
        else await exec("rm", ["-f", tmp]);
      }
      avatarWritten.add(url);
      taskCx.notify();
    } catch {}
  });
}

export function avatarFile(url: string | null | undefined): string | null {
  return url && avatarWritten.has(url) ? avatarPath(url) : null;
}
