import { appHome, exec, readTextFile, window, writeTextFile } from "herdr";

                                     
function isOpenApp(value) {
	if (!value || typeof value !== "object") return false;
	return "label" in value && typeof value.label === "string" && "app" in value && typeof value.app === "string";
}
const platform = () => typeof window === "function" ? window()?.platform ?? null : null;
const openInFile = () => `${appHome()}/open-in-apps.json`;
const OPEN_WITH = "ObjC.import(\"AppKit\"); function run(argv) { const a = $.NSWorkspace.sharedWorkspace.URLsForApplicationsToOpenURL($.NSURL.fileURLWithPath(argv[0])), out = []; for (let i = 0; i < a.count; i++) out.push(ObjC.unwrap(a.objectAtIndex(i).path)); return out.join(\"\n\"); }";
async function systemApps(full) {
	if (platform() !== "macos") return [];
	return ((await exec("osascript", [
		"-l",
		"JavaScript",
		"-e",
		OPEN_WITH,
		full
	]).catch(() => null))?.stdout ?? "").split("\n").filter(Boolean).map((app) => ({
		label: app.replace(/^.*\//, "").replace(/\.app$/, ""),
		app
	}));
}
async function openInApps(full) {
	try {
		const list = JSON.parse(await readTextFile(openInFile()) ?? "");
		if (Array.isArray(list) && list.length) return list.filter(isOpenApp);
	} catch {}
	return systemApps(full);
}
async function customizeApps(apps) {
	if (apps.length && await readTextFile(openInFile()).then(() => false, () => true)) await writeTextFile(openInFile(), JSON.stringify(apps.map(({ label, app }) => ({
		label,
		app
	})), null, 2) + "\n", null);
	exec("open", ["-t", openInFile()]).catch(() => {});
}
const openWithApp = (app, path) => exec("open", [
	"-a",
	app,
	path
]).catch(() => {});

export { customizeApps, openInApps, openWithApp };
