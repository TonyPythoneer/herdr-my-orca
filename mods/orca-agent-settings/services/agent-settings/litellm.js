import { LITELLM_GATEWAY_SCRIPT } from "./../../config/definitions/agent-launch-storage.js";
import { AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS } from "./../../config/system-settings/agent-settings-timeouts.js";
import { errorText } from "./run-summary.js";
import { appHome, exec, writeTextFile } from "herdr";

const LITELLM_MODES = [
	"local",
	"remote",
	"quickstart"
];
function gatewayScript() {
	return `${appHome()}/${LITELLM_GATEWAY_SCRIPT}`;
}
function errorDetail(result, defaultMessage) {
	try {
		return JSON.parse(result?.stdout ?? "").error ?? defaultMessage;
	} catch {
		return defaultMessage;
	}
}
async function readLiteLLMGatewayStatus() {
	const result = await exec("python3", [
		gatewayScript(),
		appHome(),
		"status"
	], { timeout: AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS });
	if (result?.code !== 0) throw new Error("status");
	return JSON.parse(result.stdout ?? "");
}
async function setLiteLLMGatewayMode(mode) {
	const result = await exec("python3", [
		gatewayScript(),
		appHome(),
		mode
	]);
	if (result?.code !== 0) throw new Error(errorDetail(result, "Could not save LiteLLM mode."));
}
async function toggleLiteLLMGateway(enable) {
	const result = await exec("python3", [
		gatewayScript(),
		appHome(),
		enable ? "enable" : "disable"
	]);
	if (result?.code !== 0) throw new Error(errorDetail(result, "Could not save LiteLLM setting."));
	return JSON.parse(result.stdout ?? "");
}
async function stageRemoteLiteLLM(host, apiKey) {
	const made = await exec("mktemp", ["-d", `${appHome()}/.litellm-settings.XXXXXX`]);
	const dir = String(made?.stdout ?? "").trim();
	if (made?.code !== 0 || !dir.startsWith(`${appHome()}/.litellm-settings.`)) return {
		dir,
		error: "stage"
	};
	if ((await exec("chmod", ["700", dir])).code !== 0) return {
		dir,
		error: "permissions"
	};
	const path = `${dir}/remote.json`;
	try {
		await writeTextFile(path, JSON.stringify({
			host,
			apiKey
		}), null);
		if ((await exec("chmod", ["600", path])).code !== 0) return {
			dir,
			error: "permissions"
		};
		return {
			dir,
			path
		};
	} catch (error) {
		return {
			dir,
			error: errorText(error) || "Could not save existing LiteLLM settings."
		};
	}
}
async function checkRemoteLiteLLM(staged) {
	const saved = await exec("python3", [
		gatewayScript(),
		appHome(),
		"save-remote",
		staged
	], { timeout: AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS });
	let status;
	try {
		status = JSON.parse(saved?.stdout ?? "{}");
	} catch {
		status = null;
	}
	if (saved?.code !== 0 || !status) throw new Error(status?.error ?? "Could not save existing LiteLLM settings.");
	return status;
}
async function saveRemoteLiteLLMSettings(host, apiKey) {
	const staged = await stageRemoteLiteLLM(host, apiKey);
	try {
		if ("error" in staged) throw new Error(staged.error);
		return await checkRemoteLiteLLM(staged.path);
	} finally {
		if (staged.dir) await exec("rm", ["-rf", staged.dir]).catch(() => {});
	}
}

export { LITELLM_MODES, readLiteLLMGatewayStatus, saveRemoteLiteLLMSettings, setLiteLLMGatewayMode, toggleLiteLLMGateway };
