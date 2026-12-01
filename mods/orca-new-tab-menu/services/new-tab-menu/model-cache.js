import { AGENT_CLI__TIMEOUT_MS } from "./../../config/system-settings/agent-launch-policy.js";
import { NEW_TAB_MENU__MODEL_SPECS } from "./../../config/definitions/new-tab-models.js";
import { NEW_TAB_MENU__MODEL_CACHE_TTL_MS } from "./../../config/system-settings/new-tab-menu-policy.js";
import { exec, home } from "herdr";

const INSTALL_DIRS = [
	".bun/bin",
	".local/bin",
	".volta/bin",
	".asdf/shims",
	".local/share/mise/shims",
	".local/share/pnpm",
	".yarn/bin",
	"Library/pnpm"
];
const MODEL_CACHE_STORAGE_KEY = "new-menu.models.v1";
function cachedModels(key) {
	try {
		const hit = JSON.parse(localStorage.getItem(MODEL_CACHE_STORAGE_KEY) ?? "{}")[key];
		return hit && Date.now() - hit.at < 6e5 ? hit.models : null;
	} catch {
		return null;
	}
}
function rememberModels(key, models) {
	try {
		const all = JSON.parse(localStorage.getItem(MODEL_CACHE_STORAGE_KEY) ?? "{}");
		all[key] = {
			at: Date.now(),
			models
		};
		localStorage.setItem(MODEL_CACHE_STORAGE_KEY, JSON.stringify(all));
	} catch {}
}
const checksInFlight =                 new Map();
async function agentExec(command, args) {
	let first;
	for (const program of [command, ...INSTALL_DIRS.map((dir) => `${home()}/${dir}/${command}`)]) try {
		return await exec(program, args, { timeout: AGENT_CLI__TIMEOUT_MS });
	} catch (error) {
		first ??= error;
	}
	throw first;
}
async function checkOmpModels() {
	const { stdout } = await agentExec("omp", ["models", "--json"]);
	const start = stdout.indexOf("{");
	const end = stdout.lastIndexOf("}");
	if (start === -1 || end <= start) return [];
	const rows = JSON.parse(stdout.slice(start, end + 1)).models;
	if (!Array.isArray(rows)) return [];
	return rows.flatMap((model) => {
		const id = model?.selector || (model?.provider && model.id ? `${model.provider}/${model.id}` : "");
		return !id || id === "default" ? [] : [{
			id,
			label: model.name || model.id || id
		}];
	});
}
async function checkAgyModels() {
	const { stdout } = await agentExec("agy", ["models"]);
	return stdout.split("\n").flatMap((line) => {
		const [id, label] = line.split("	");
		return id && label?.trim() ? [{
			id: id.trim(),
			label: label.trim()
		}] : [];
	});
}
const MODEL_CHECKS = {
	agy: checkAgyModels,
	omp: checkOmpModels
};
async function readModels(key) {
	const check = NEW_TAB_MENU__MODEL_SPECS[key]?.check;
	return check ? MODEL_CHECKS[check]() : void 0;
}
function checkModels(key) {
	const running = checksInFlight.get(key);
	if (running) return running;
	const started = readModels(key).then((models) => {
		if (models) rememberModels(key, models);
		return models;
	}).finally(() => checksInFlight.delete(key));
	checksInFlight.set(key, started);
	return started;
}

export { cachedModels, checkModels, rememberModels };
