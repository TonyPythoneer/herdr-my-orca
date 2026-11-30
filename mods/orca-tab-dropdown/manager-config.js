import { AGENT_MANAGER_FILE } from "./agent-launch-storage.js";
import { appHome, readTextFile } from "herdr";

                                              
const MANAGER_FILE = `${appHome()}/${AGENT_MANAGER_FILE}`;
function parseManagerSettings(text) {
	try {
		const saved = JSON.parse(text ?? "{}");
		return {
			disabled: new Set(Array.isArray(saved.disabled) ? saved.disabled.filter((key) => typeof key === "string") : []),
			herdrEnv: saved.herdrEnv !== false
		};
	} catch {
		return {
			disabled:                 new Set(),
			herdrEnv: true
		};
	}
}
async function readManagerSettings() {
	return parseManagerSettings(await readTextFile(MANAGER_FILE).catch(() => null));
}
async function withLocalProgramRuns(agents) {
	const text = await readTextFile(`${appHome()}/programs.json`).catch(() => void 0);
	if (text === void 0 || text === null) return agents ?? [];
	let root;
	try {
		root = JSON.parse(text);
	} catch {
		return agents ?? [];
	}
	return (agents ?? []).map((agent) => {
		const override = root?.programs?.[agent.key ?? ""]?.run;
		if (Array.isArray(override) && override.length && override.every((part) => typeof part === "string")) return {
			...agent,
			run: [...override]
		};
		return agent;
	});
}

export { parseManagerSettings, readManagerSettings, withLocalProgramRuns };
