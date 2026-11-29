import { AGENT_CONFIGURATION_FILE, MODEL_GATEWAY_FILE } from "./agent-launch-storage.js";
import { PROVIDER_FILE, parseProviderFile, serializeProviderFile, validateHost, writeProviderFile } from "./codex-provider.js";
import { errorMessage } from "./option-json.js";
import { appHome, exec, home, readTextFile, writeTextFile } from "herdr";

                                                   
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
const settingsFilePath = () => `${appHome()}/${AGENT_CONFIGURATION_FILE}`;
const gatewayFilePath = () => `${appHome()}/${MODEL_GATEWAY_FILE}`;
const readSavedSettingsText = () => readTextFile(settingsFilePath()).catch(() => null);
async function readGatewayEnabledFlag() {
	return gatewayEnabled(await readTextFile(gatewayFilePath()).catch(() => null));
}
async function saveSettingsMutation(input) {
	let all = {};
	let base = input.snapshot;
	if (input.scoped) try {
		({all, base} = await readConfigurationWriteBase(settingsFilePath(), input.snapshot, input.agentKey));
	} catch (error) {
		return {
			saved: false,
			error: errorMessage(error)
		};
	}
	else try {
		all = JSON.parse(base ?? "{}");
	} catch {}
	input.mutate(all);
	const text = `${JSON.stringify(all, null, 2)}\n`;
	try {
		await writeTextFile(settingsFilePath(), text, base);
		return {
			saved: true,
			text
		};
	} catch (error) {
		return {
			saved: false,
			error: input.scoped ? errorMessage(error) : null
		};
	}
}
async function readProviderRecords() {
	const text = await readTextFile(`${appHome()}/${PROVIDER_FILE}`).catch(() => null);
	return parseProviderFile(text).providers ?? {};
}
async function rememberSelectedProviderModel(providerId, agentKey, model) {
	const file = `${appHome()}/${PROVIDER_FILE}`;
	const text = await readTextFile(file).catch(() => null);
	const parsed = parseProviderFile(text);
	const record = parsed.providers?.[providerId];
	if (!record) return;
	record.selectedModel = {
		...record.selectedModel ?? {},
		[agentKey]: model
	};
	try {
		await writeProviderFile({
			appHome,
			exec,
			writeTextFile
		}, serializeProviderFile(parsed.providers), text);
	} catch {}
}
async function rememberModelVariant(model, effort) {
	const file = `${home()}/.local/state/opencode/model.json`;
	try {
		const current = await readTextFile(file).catch(() => null);
		const all = current ? JSON.parse(current) : {};
		const variant = all.variant && typeof all.variant === "object" ? all.variant : {};
		if (effort) variant[model] = effort;
		else delete variant[model];
		all.variant = variant;
		await writeTextFile(file, `${JSON.stringify(all, null, 2)}\n`, current);
	} catch {}
}
const providerFilePath = () => `${appHome()}/${PROVIDER_FILE}`;
async function resolveLaunchProvider(providerId) {
	const file = providerFilePath();
	const record = (parseProviderFile(await readTextFile(file).catch(() => null)).providers ?? {})[providerId];
	if (!record || "error" in validateHost(record.host)) return null;
	return {
		provider: {
			...record,
			id: providerId,
			configPath: file
		},
		record
	};
}

export { gatewayEnabled, gatewayFilePath, parseManagerSettings, providerFilePath, readConfigurationWriteBase, readGatewayEnabledFlag, readProviderRecords, readSavedSettingsText, rememberModelVariant, rememberSelectedProviderModel, resolveLaunchProvider, saveSettingsMutation, settingsFilePath };
