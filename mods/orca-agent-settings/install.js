import { AGENT_SETTINGS__UNINSTALL_TIMEOUT_MS } from "./agent-settings-timeouts.js";
import { exec } from "herdr";

                                         
const NPM_INSTALLS = {
	claude: "@anthropic-ai/claude-code",
	codex: "@openai/codex",
	gemini: "@google/gemini-cli",
	copilot: "@github/copilot",
	opencode: "opencode-ai",
	pi: "@mariozechner/pi-coding-agent",
	amp: "@sourcegraph/amp"
};
const PACKAGE_NAME = /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
function isPackageName(value) {
	return typeof value === "string" && PACKAGE_NAME.test(value);
}
function isTerminal(value) {
	if (value === null || typeof value !== "object") return false;
	const terminal = value;
	return [
		["address", (field) => typeof field === "string"],
		["state", (field) => typeof field === "string"],
		["program", (field) => field === null || typeof field === "object"],
		["argv", (field) => Array.isArray(field) && field.every((argument) => typeof argument === "string")]
	].every(([name, valid]) => terminal[name] === void 0 || valid(terminal[name]));
}
function runNpmUninstall(npm, command) {
	return exec(npm, command.args, { timeout: AGENT_SETTINGS__UNINSTALL_TIMEOUT_MS });
}
function installMethodFor(key) {
	const pkg = NPM_INSTALLS[key];
	if (!pkg || !isPackageName(pkg)) return null;
	return {
		kind: "npm",
		package: pkg
	};
}
function uninstallCommand(method) {
	if (!method || method.kind !== "npm" || !method.package || !isPackageName(method.package)) return null;
	return {
		executable: "npm",
		args: [
			"uninstall",
			"-g",
			method.package
		]
	};
}
function base(word) {
	return String(word ?? "").split(/[\\/]/).pop();
}
function activeSessions(terminals, key, run) {
	const executable = base(run?.[0] ?? key);
	return (terminals ?? []).filter((value) => isTerminal(value)).filter((terminal) => {
		if (terminal.state === "closed") return false;
		if (terminal.program?.key === key) return true;
		const argv = Array.isArray(terminal.argv) ? terminal.argv : [];
		return Boolean(executable && argv.length && base(argv[0]) === executable);
	});
}

export { NPM_INSTALLS, activeSessions, installMethodFor, isPackageName, runNpmUninstall, uninstallCommand };
