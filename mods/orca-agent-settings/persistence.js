import { AGENT_MANAGER_FILE } from "./agent-launch-storage.js";
import { PROVIDER_FILE, writeProviderFile } from "./codex-provider.js";
import { appHome, exec, readTextFile, writeTextFile } from "herdr";

                                             
const PROGRAMS_PATH = `${appHome()}/programs.json`;
const MANAGER_PATH = `${appHome()}/${AGENT_MANAGER_FILE}`;
const PROVIDERS_PATH = `${appHome()}/${PROVIDER_FILE}`;
const PROVIDER_ICON_DIR = "provider-icons";
function ownedProviderIcon(path) {
	const prefix = `${appHome()}/${PROVIDER_ICON_DIR}/`;
	const rest = String(path ?? "").slice(prefix.length);
	return String(path ?? "").startsWith(prefix) && rest !== "" && !rest.includes("/") && rest !== ".." ? path ?? null : null;
}
const readSettingsFile = (path) => readTextFile(path).catch(() => void 0);
const removeSettingsFile = (path) => exec("rm", ["-f", path]).catch(() => void 0);
const readSettingsText = (path, defaultText) => readTextFile(path).catch(() => defaultText);
const readProgramsText = () => readTextFile(PROGRAMS_PATH);
const writeSettingsText = (path, text, base) => writeTextFile(path, text, base ?? null);
const readProvidersText = () => readTextFile(PROVIDERS_PATH).catch(() => null);
const writeProvidersText = (next, text) => writeProviderFile({
	appHome,
	exec,
	writeTextFile
}, next, text);

export { MANAGER_PATH, PROGRAMS_PATH, PROVIDERS_PATH, PROVIDER_ICON_DIR, ownedProviderIcon, readProgramsText, readProvidersText, readSettingsFile, readSettingsText, removeSettingsFile, writeProvidersText, writeSettingsText };
