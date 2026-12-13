import { appHome, exec, readTextFile, window, writeTextFile } from "herdr";

export type FileOpenApp = { label: string; app: string };

function isOpenApp(value: unknown): value is FileOpenApp {
  if (!value || typeof value !== "object") return false;
  return (
    "label" in value &&
    typeof value.label === "string" &&
    "app" in value &&
    typeof value.app === "string"
  );
}

const platform = (): string | null =>
  typeof window === "function" ? (window()?.platform ?? null) : null;

const openInFile = (): string => `${appHome()}/open-in-apps.json`;
const OPEN_WITH =
  'ObjC.import("AppKit"); function run(argv) { const a = $.NSWorkspace.sharedWorkspace.URLsForApplicationsToOpenURL($.NSURL.fileURLWithPath(argv[0])), out = []; for (let i = 0; i < a.count; i++) out.push(ObjC.unwrap(a.objectAtIndex(i).path)); return out.join("\n"); }';
async function systemApps(full: string): Promise<FileOpenApp[]> {
  if (platform() !== "macos") return [];
  const r = await exec("osascript", ["-l", "JavaScript", "-e", OPEN_WITH, full]).catch(() => null);
  return (r?.stdout ?? "")
    .split("\n")
    .filter(Boolean)
    .map((app) => ({ label: app.replace(/^.*\//, "").replace(/\.app$/, ""), app }));
}
export async function openInApps(full: string): Promise<FileOpenApp[]> {
  try {
    const list: unknown = JSON.parse((await readTextFile(openInFile())) ?? "");
    if (Array.isArray(list) && list.length) return list.filter(isOpenApp);
  } catch {}
  return systemApps(full);
}

export async function customizeApps(apps: FileOpenApp[]): Promise<void> {
  if (
    apps.length &&
    (await readTextFile(openInFile()).then(
      () => false,
      () => true,
    ))
  ) {
    await writeTextFile(
      openInFile(),
      JSON.stringify(
        apps.map(({ label, app }) => ({ label, app })),
        null,
        2,
      ) + "\n",
      null,
    );
  }
  exec("open", ["-t", openInFile()]).catch(() => {});
}

export const openWithApp = (app: string, path: string): Promise<unknown> =>
  exec("open", ["-a", app, path]).catch(() => {});
