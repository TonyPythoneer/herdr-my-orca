import { appHome, exec, readTextFile, window } from "herdr";
import { MOD__UI_PICKER_ID } from "../../config/definitions/mod-ids.js";
import { UI_PICKER__SCREENSHOT_DIRECTORY } from "../../config/system-settings/ui-picker.js";
import { overlayBounds, type Overlay, type Rect } from "./ui-picker-geometry.js";

type OverlaySpec = Parameters<typeof overlayBounds>[0];
const separator = () => window()?.platform === "windows" ? "\\" : "/";

export async function readPickerOverlays(area: Rect): Promise<Overlay[]> {
  try {
    const status = await exec("herdr-app", ["status"]);
    if (status.code !== 0) return [];
    const parsed = JSON.parse(status.stdout ?? "{}") as { overlays?: unknown };
    if (!Array.isArray(parsed.overlays)) return [];
    const names = parsed.overlays.filter((name): name is string => typeof name === "string" && /^[a-zA-Z0-9_-]+$/.test(name) && name !== MOD__UI_PICKER_ID);
    return await Promise.all(names.map(async (name) => {
      let spec: OverlaySpec = {};
      try {
        const path = [appHome(), "mods", name, "mod.json"].join(separator());
        spec = (JSON.parse(await readTextFile(path) ?? "{}") as { overlay?: OverlaySpec }).overlay ?? {};
      } catch {}
      return { name, kind: spec.kind ?? "dialog", rect: overlayBounds(spec, area) };
    }));
  } catch {
    return [];
  }
}

export async function capturePickerScreenshot(): Promise<string | undefined> {
  const directory = [appHome(), UI_PICKER__SCREENSHOT_DIRECTORY].join(separator());
  const path = [directory, `pick-${Date.now()}.png`].join(separator());
  try {
    const mkdir = window()?.platform === "windows"
      ? await exec("powershell.exe", ["-NoProfile", "-Command", `New-Item -ItemType Directory -Force -Path '${directory.replace(/'/g, "''")}' | Out-Null`])
      : await exec("mkdir", ["-p", directory]);
    if (mkdir.code !== 0) return undefined;
    const result = await exec("herdr-app", ["shot", path]);
    return result.code === 0 ? path : undefined;
  } catch {
    return undefined;
  }
}
