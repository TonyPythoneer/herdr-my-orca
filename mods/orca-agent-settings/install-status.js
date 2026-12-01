import { AGENT_SETTINGS__COMMAND_PATH_TIMEOUT_MS, AGENT_SETTINGS__NPM_ROOT_TIMEOUT_MS, AGENT_SETTINGS__REAL_PATH_TIMEOUT_MS, AGENT_SETTINGS__SHELL_CHECK_TIMEOUT_MS } from "./agent-settings-timeouts.js";
import { installMethodFor, isPackageName } from "./install.js";
import { readRunOverride } from "./state.js";
import { exec } from "herdr";

                                                
function isFish(shellPath) {
	return /(^|[/\\])fish$/.test(String(shellPath ?? ""));
}
function commandPathScript(shellPath) {
	if (isFish(shellPath)) return "command -v -- $argv[1]";
	return "command -v -- \"$1\"";
}
function parseCommandPath(stdout) {
	return String(stdout ?? "").split("\n").map((part) => part.trim()).find((part) => part.startsWith("/")) ?? null;
}
function commandCheckScript(shellPath) {
	if (isFish(shellPath)) return "for c in $argv; if command -v -- $c >/dev/null 2>&1; printf 'HERDRAM:1\\n'; else; printf 'HERDRAM:0\\n'; end; end";
	return "for c in \"$@\"; do if command -v -- \"$c\" >/dev/null 2>&1; then printf 'HERDRAM:1\\n'; else printf 'HERDRAM:0\\n'; fi; done";
}
function checkArgs(shellPath, script, commands, interactive = true) {
	const args = [interactive ? "-lic" : "-lc", script];
	if (!isFish(shellPath)) args.push("herdr-agent-manager");
	for (const command of commands) args.push(command);
	return args;
}
function parseCommandCheck(stdout, expected) {
	const values = String(stdout ?? "").split("\n").filter((line) => line.startsWith("HERDRAM:")).map((line) => line.slice(8).trim()).map((value) => value === "1");
	if (values.length !== expected) throw new Error(`install check answered ${values.length} of ${expected} commands`);
	return values;
}
function executableNames(agents) {
	return (agents ?? []).map((agent) => agent.run[0]);
}
function norm(path) {
	return String(path ?? "").replaceAll("\\", "/").replace(/\/+$/, "");
}
function under(path, root) {
	const p = norm(path);
	const r = norm(root);
	return Boolean(p && r && (p === r || p.startsWith(`${r}/`)));
}
function npmManaged(executable, realTarget, npmRoot, packageName) {
	if (!isPackageName(packageName)) return false;
	return under(realTarget ?? executable, `${norm(npmRoot)}/${packageName}`);
}
function resolveLinkTarget(linkPath, target) {
	const text = String(target ?? "").trim();
	if (!text) return null;
	const absolute = text.startsWith("/") ? text : `${String(linkPath ?? "").replace(/[^/]*$/, "")}${text}`;
	const parts = [];
	for (const part of absolute.split("/")) {
		if (!part || part === ".") continue;
		if (part === "..") parts.pop();
		else parts.push(part);
	}
	return `/${parts.join("/")}`;
}
async function loginShellPath() {
	try {
		const result = await exec("/bin/sh", ["-c", "printf %s \"${SHELL:-/bin/sh}\""], { timeout: AGENT_SETTINGS__SHELL_CHECK_TIMEOUT_MS });
		const path = result.code === 0 ? result.stdout.trim() : "";
		return path.startsWith("/") ? path : "/bin/sh";
	} catch {
		return "/bin/sh";
	}
}
async function commandPathOf(command, shell) {
	try {
		const result = await exec(shell, checkArgs(shell, commandPathScript(shell), [command], false), { timeout: AGENT_SETTINGS__COMMAND_PATH_TIMEOUT_MS });
		return result.code === 0 ? parseCommandPath(result.stdout) : null;
	} catch {
		return null;
	}
}
async function realPathOf(path) {
	if (!path?.startsWith("/")) return null;
	const result = await exec("realpath", [path], { timeout: AGENT_SETTINGS__REAL_PATH_TIMEOUT_MS });
	return result.code === 0 ? parseCommandPath(result.stdout) : null;
}
async function npmInstallStatus(row, shell, programsText) {
	const method = installMethodFor(row.key);
	if (!method) return {
		method: null,
		managed: false
	};
	const override = readRunOverride(programsText, row.key);
	if ("error" in override) throw new Error(override.error);
	const executable = (override.run ?? row.defaultCmd ?? row.run)[0];
	const path = await commandPathOf(executable, shell);
	if (!path) return {
		method,
		path: null,
		managed: false
	};
	const npm = await commandPathOf("npm", shell);
	if (!npm) return {
		method,
		path,
		managed: false
	};
	const global = await exec(npm, ["root", "-g"], { timeout: AGENT_SETTINGS__NPM_ROOT_TIMEOUT_MS });
	const [real, root] = await Promise.all([realPathOf(path), realPathOf(global.code === 0 ? global.stdout.trim() : null)]);
	if (npmManaged(path, real, root, method.package) && root && real) return {
		method,
		path,
		npm,
		root,
		real,
		managed: true
	};
	return {
		method,
		path,
		npm,
		root,
		real,
		managed: false
	};
}

export { checkArgs, commandCheckScript, commandPathOf, commandPathScript, executableNames, isFish, loginShellPath, npmInstallStatus, npmManaged, parseCommandCheck, parseCommandPath, realPathOf, resolveLinkTarget };
