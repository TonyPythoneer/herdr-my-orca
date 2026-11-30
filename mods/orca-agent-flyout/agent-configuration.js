import { AGENT_CONFIGURATION_FILE, MODEL_GATEWAY_FILE } from "./agent-launch-storage.js";
import { PROVIDER_FILE, parseProviderFile, serializeProviderFile, validateHost, writeProviderFile } from "./codex-provider.js";
import { errorMessage } from "./option-json.js";
import { catalogEntry, currentCatalogModels } from "./model-catalog.js";
import { appHome, exec, home, readTextFile, writeTextFile } from "herdr";

                                                   
const parseSavedAgentSettings = (snapshot, agentKey) => {
	const all = JSON.parse(snapshot ?? "{}");
	return {
		all,
		saved: all[agentKey] ?? {}
	};
};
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
async function readStoredAgentConfiguration() {
	return {
		snapshot: await readSavedSettingsText(),
		litellmEnabled: await readGatewayEnabledFlag()
	};
}
function parseLoadedAgentConfiguration(snapshot, agentKey) {
	const { all, saved } = parseSavedAgentSettings(snapshot, agentKey);
	const cached = catalogEntry(all, agentKey);
	return {
		snapshot,
		all,
		saved,
		cached,
		cachedModels: currentCatalogModels(cached)
	};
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
function mergeAgentFields(all, agentKey, fields) {
	all[agentKey] = {
		...all[agentKey],
		...fields
	};
}
function mergeLaunchPreset(all, agentKey, preset) {
	const current = all[agentKey];
	all[agentKey] = {
		...current,
		preset: {
			...current?.preset,
			...preset
		}
	};
}
function setCatalogEntry(all, agentKey, entry) {
	if (entry === null) {
		if (all.catalog) delete all.catalog[agentKey];
		return;
	}
	all.catalog = {
		...all.catalog,
		[agentKey]: entry
	};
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
function applySettingsSaveOutcome(owner, outcome) {
	if (outcome.saved) {
		owner.snapshot = outcome.text;
		owner.settingsSaveError = null;
	} else if (outcome.error !== null) owner.settingsSaveError = outcome.error;
}
function enqueueSettingsWrite(owner, mutate) {
	owner.saving = (owner.saving ?? Promise.resolve()).then(async () => {
		applySettingsSaveOutcome(owner, await saveSettingsMutation({
			scoped: Boolean(owner.settingsContext),
			snapshot: owner.snapshot,
			agentKey: owner.key,
			mutate
		}));
	});
}

export { enqueueSettingsWrite, gatewayEnabled, gatewayFilePath, mergeAgentFields, mergeLaunchPreset, parseLoadedAgentConfiguration, parseSavedAgentSettings, providerFilePath, readConfigurationWriteBase, readGatewayEnabledFlag, readProviderRecords, readSavedSettingsText, readStoredAgentConfiguration, rememberModelVariant, rememberSelectedProviderModel, resolveLaunchProvider, saveSettingsMutation, setCatalogEntry, settingsFilePath };
