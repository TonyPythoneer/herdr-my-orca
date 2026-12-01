import { AGENT_SETTINGS__CURL_MAX_SECONDS, AGENT_SETTINGS__CURL_TIMEOUT_MS } from "./agent-settings-timeouts.js";
import { judgeModels, parseProviderFile, serializeProviderFile, slugId } from "./codex-provider.js";
import { ownedProviderIcon, readProvidersText, removeSettingsFile, writeProvidersText } from "./persistence.js";
import { appHome, exec, writeTextFile } from "herdr";

                                                     
async function readProviderFile() {
	const text = await readProvidersText();
	const parsed = parseProviderFile(text);
	if ("error" in parsed) return {
		ok: false,
		error: parsed.error
	};
	return {
		text: text ?? null,
		providers: parsed.providers
	};
}
async function commitProviders(file, providers) {
	const text = serializeProviderFile(providers);
	try {
		await writeProvidersText(text, file.text);
	} catch {
		return {
			ok: false,
			error: "Could not write model-providers.json."
		};
	}
	return { text };
}
async function upsertProvider(file, id, input, iconPath) {
	const previous = Object.hasOwn(file.providers, id) ? file.providers[id] : null;
	const record = {
		name: input.name,
		host: input.host,
		apiKey: input.key,
		link: input.link,
		iconPath,
		verifiedAt: (                new Date()).toISOString(),
		models: input.models,
		modelInfo: input.modelInfo,
		selectedModel: previous?.selectedModel ?? {}
	};
	const providers = {
		...file.providers,
		[id]: record
	};
	const committed = await commitProviders(file, providers);
	if ("error" in committed) return committed;
	const stale = ownedProviderIcon(previous?.iconPath);
	if (stale && stale !== iconPath) await removeSettingsFile(stale);
	return {
		ok: true,
		id,
		record,
		providers,
		text: committed.text
	};
}
async function addProviderRecord(input, iconPath) {
	const file = await readProviderFile();
	if ("error" in file) return file;
	return upsertProvider(file, slugId(input.name, Object.keys(file.providers)), input, iconPath);
}
async function updateProviderRecord(id, input, iconPath) {
	const file = await readProviderFile();
	if ("error" in file) return file;
	return upsertProvider(file, id, input, iconPath);
}
async function deleteProviderRecord(id, fetchedIconPath) {
	const file = await readProviderFile();
	if ("error" in file) return file;
	if (!Object.hasOwn(file.providers, id)) return {
		ok: false,
		error: "No provider is saved."
	};
	const record = file.providers[id];
	const providers = { ...file.providers };
	delete providers[id];
	const committed = await commitProviders(file, providers);
	if ("error" in committed) return committed;
	for (const path of                 new Set([record.iconPath, fetchedIconPath])) {
		const stale = ownedProviderIcon(path);
		if (stale) await removeSettingsFile(stale);
	}
	return {
		ok: true,
		id,
		record,
		providers,
		text: committed.text
	};
}
async function testProviderModels(host, key) {
	if (/[\r\n]/.test(String(key))) return judgeModels(0, "");
	const made = await exec("mktemp", ["-d", `${appHome()}/.provider-test.XXXXXX`], { timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS }).catch(() => null);
	const dir = String(made?.stdout ?? "").trim();
	if (made?.code !== 0 || !dir.startsWith(`${appHome()}/.provider-test.`)) return judgeModels(0, "");
	const headers = `${dir}/headers`;
	try {
		await writeTextFile(headers, `Authorization: Bearer ${key}\n`, null);
		if ((await exec("chmod", ["600", headers], { timeout: 5e3 })).code !== 0) return judgeModels(0, "");
		const text = (await exec("curl", [
			"-q",
			"-sS",
			"--max-time",
			String(5),
			"-w",
			"\n%{http_code}",
			"-H",
			`@${headers}`,
			`${host}/models`
		], { timeout: 5e3 })).stdout ?? "";
		const cut = text.lastIndexOf("\n");
		const status = Number(text.slice(cut + 1).trim());
		return judgeModels(Number.isFinite(status) ? status : 0, text.slice(0, cut));
	} catch {
		return judgeModels(0, "");
	} finally {
		await exec("rm", ["-rf", dir]).catch(() => {});
	}
}

export { addProviderRecord, deleteProviderRecord, testProviderModels, updateProviderRecord };
