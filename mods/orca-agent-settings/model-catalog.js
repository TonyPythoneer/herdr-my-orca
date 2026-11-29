import { parseModels } from "./agent-flyout.js";
import { AGENT_CLI__TIMEOUT_MS, MODEL_CATALOG__TTL_MS } from "./agent-launch-policy.js";
import { MODEL_CATALOG__SCHEMA_VERSION } from "./agent-launch-storage.js";
import { exec } from "herdr";

                                             
const parseSavedAgentSettings = (snapshot, agentKey) => {
	const all = JSON.parse(snapshot ?? "{}");
	return {
		all,
		saved: all[agentKey] ?? {}
	};
};
const catalogEntry = (all, key) => all.catalog?.[key];
const currentCatalogModels = (cached) => cached?.schema === 4 ? cached.models : null;
const isFresh = (cached, cachedModels) => Boolean(cachedModels) && typeof cached?.checkedAt === "number" && Date.now() - cached.checkedAt < 6e5;
async function fetchAgentCLIVersion(command) {
	const { stdout } = await exec("zsh", ["-lic", `${command} --version`], { timeout: AGENT_CLI__TIMEOUT_MS });
	return stdout.trim().split("\n").pop().trim();
}
async function fetchAgentCLIModels(spec) {
	const first = spec.models.default ? [{
		id: "",
		label: spec.models.default,
		efforts: [],
		fallbackEffort: ""
	}] : [];
	try {
		const { stdout } = await exec("zsh", ["-lic", spec.models.shell], { timeout: AGENT_CLI__TIMEOUT_MS });
		return [...first, ...parseModels(spec.models.parser, stdout)];
	} catch (error) {
		if (first.length) return first;
		throw error;
	}
}
async function discoverModelCatalog(spec, fallbackVersion, listModels) {
	const [version, models] = await Promise.all([fetchAgentCLIVersion(spec.command).catch(() => fallbackVersion), listModels()]);
	if (!models.length) throw new Error("no models available");
	return {
		version,
		models
	};
}

export { catalogEntry, currentCatalogModels, discoverModelCatalog, fetchAgentCLIModels, fetchAgentCLIVersion, isFresh, parseSavedAgentSettings };
