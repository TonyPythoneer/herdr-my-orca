import { FREEBUFF__APP_ID } from "./../../config/definitions/freebuff.js";
import { AGENT_SETTINGS__INSTALL_CHECK_TIMEOUT_MS } from "./../../config/system-settings/agent-settings-timeouts.js";
import { checkArgs, commandCheckScript, executableNames, parseCommandCheck } from "./install-status.js";
import { MANAGER_PATH, PROGRAMS_PATH, readSettingsFile } from "./persistence.js";
import { exec, knownAgents } from "herdr";

function splitInventory(agents, disabled =                 new Set()) {
	const withEnabled = (agents ?? []).map((agent) => ({
		...agent,
		enabled: Boolean(agent.installed) && !disabled.has(agent.key)
	}));
	return {
		installed: withEnabled.filter((agent) => agent.installed),
		available: withEnabled.filter((agent) => !agent.installed)
	};
}
function applyFreshInstalled(agents, freshByKey) {
	return (agents ?? []).map((agent) => freshByKey.has(agent.key) ? {
		...agent,
		installed: freshByKey.get(agent.key)
	} : agent);
}
async function readDiskInventory() {
	const disk = {
		known: null,
		failure: null,
		programs: void 0,
		manager: void 0
	};
	try {
		[disk.known, disk.programs, disk.manager] = await Promise.all([
			knownAgents().catch((error) => {
				disk.failure = error;
				return null;
			}),
			readSettingsFile(PROGRAMS_PATH),
			readSettingsFile(MANAGER_PATH)
		]);
	} catch (error) {
		disk.failure = error;
	}
	return disk;
}
async function checkFreshlyInstalled(rows, shell) {
	const commands = [...executableNames(rows), FREEBUFF__APP_ID];
	if (rows.length === 0) return null;
	const script = commandCheckScript(shell);
	const attempt = async (interactive) => {
		const result = await exec(shell, checkArgs(shell, script, commands, interactive), { timeout: AGENT_SETTINGS__INSTALL_CHECK_TIMEOUT_MS });
		if (result.code !== 0) throw new Error(result.stderr.trim() || `${shell} exited ${result.code}`);
		const answers = parseCommandCheck(result.stdout, commands.length);
		return new Map([...rows.map((row, index) => [row.key, answers[index]]), [FREEBUFF__APP_ID, answers[rows.length]]]);
	};
	try {
		return await attempt(true);
	} catch (first) {
		try {
			return await attempt(false);
		} catch {
			throw first;
		}
	}
}

export { applyFreshInstalled, checkFreshlyInstalled, readDiskInventory, splitInventory };
