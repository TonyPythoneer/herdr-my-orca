import { readTextFile } from "herdr";

                                                   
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
const gatewayEnabled = (text) => {
	try {
		return JSON.parse(text).enabled === true;
	} catch {
		return false;
	}
};
async function readConfigurationWriteBase(file, snapshot, agentKey) {
	const base = await readTextFile(file);
	const all = JSON.parse(base ?? "{}");
	if (!all || typeof all !== "object" || Array.isArray(all)) throw new Error("Invalid agent-config.json");
	const before = JSON.parse(snapshot ?? "{}");
	if (JSON.stringify(before[agentKey]) !== JSON.stringify(all[agentKey])) throw new Error("This agent changed on disk. Reopen its settings before saving again.");
	return {
		all,
		base
	};
}

export { gatewayEnabled, parseManagerSettings, readConfigurationWriteBase };
