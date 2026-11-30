import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { DEFAULT_AGENTS, DEFAULT_AGENTS_TEXT, DEFAULT_PROMPT, PI_THINKING, SPECS } from "./agent-launch-specs.js";
import { piModelLimits, supportsCodingModel } from "./codex-provider.js";
import { run } from "herdr";

                                            
const hasAgentLaunchSpec = (key) => Object.hasOwn(SPECS, key);
function sectionsOf(spec) {
	if (spec.ui?.sections) return spec.ui.sections;
	const ids = Object.keys(spec.options);
	const head = ids.filter((id) => spec.options[id].type === "model" || spec.options[id].type === "effort");
	const rest = ids.filter((id) => !head.includes(id));
	return [{
		title: "HARNESS CLI ARGUMENTS",
		options: head,
		gap: 4
	}, ...rest.length ? [{
		title: "HARNESS CLI ADVANCED ARGUMENTS",
		options: rest
	}] : []];
}
function fill(template, vars) {
	if (typeof template === "string") return template.replace(/\{(\w+)\}/g, (_m, name) => String(vars[name] ?? ""));
	if (Array.isArray(template)) return template.map((part) => fill(part, vars));
	if (template && typeof template === "object") {
		if ("json" in template) return JSON.stringify(fill(template.json, vars));
		return Object.fromEntries(Object.entries(template).map(([key, part]) => [key, fill(part, vars)]));
	}
	return template;
}
const blank = (value) => value === void 0 || value === null || typeof value === "string" && value.trim() === "";
function filledArgs(template, vars) {
	const filled = fill(template ?? [], vars);
	if (!Array.isArray(filled) || filled.some((item) => typeof item !== "string")) throw new TypeError("argument templates must produce strings");
	return filled.filter((item) => typeof item === "string");
}
function optionArgs(option, value, expansions = {}) {
	if (option.type === "checklist") {
		const on = new Set(Array.isArray(value) ? value : []);
		return (option.items ?? []).flatMap((item) => {
			if (!on.has(item.id)) return [];
			if (item.expand) return expansions[item.expand] ?? [];
			return filledArgs(item.argv, { id: item.id });
		});
	}
	if (option.type === "toggle") return value ? filledArgs(option.argv, { v: value }) : [];
	if (!option.argv || blank(value) || (option.omit ?? []).includes(value)) return [];
	return filledArgs(option.argv, { v: value });
}
function buildArgv(spec, base, values, { expansions = {}, skip = [] } = {}) {
	const args = spec.launch.filter((id) => !skip.includes(id)).flatMap((id) => optionArgs(spec.options[id], values[id], expansions));
	if (!spec.wrap) return [...base, ...args];
	return [
		"env",
		...Object.entries(spec.wrap.env ?? {}).map(([name, template]) => `${name}=${fill(template, { model: values.model })}`),
		...base,
		...args,
		...spec.wrap.suffix ?? []
	];
}
function isFastModeAvailable(spec, providerId, model) {
	return Boolean(spec.options.fast) && providerId === "none" && Boolean(model?.fast);
}
function getAvailableModelsForSource(spec, agentKey, providerId, models, record) {
	if (!spec.options.provider || providerId === "none") return models;
	return (record?.models ?? []).filter((id) => agentKey === "pi" ? supportsCodingModel(record?.modelInfo?.[id]) && piModelLimits(record?.modelInfo?.[id]) !== null : agentKey !== "opencode" || supportsCodingModel(record?.modelInfo?.[id])).map((id) => ({
		id,
		label: id,
		efforts: []
	}));
}
function getSelectedModel(models, selectedModelId) {
	return models?.find((model) => model.id === selectedModelId);
}
function pickModel(models, wantedId) {
	return models.find((model) => model.id === wantedId) ?? models[0];
}
function filterModelsByGroup(models, group) {
	return models.filter((model) => group === "all" || (model.group ?? (model.free ? "free" : "paid")) === group);
}
function reconcileProviderId(providers, providerId) {
	return providerId !== "none" && !providers[providerId] ? "none" : providerId;
}
function buildCommandPreviewSignature({ argv, values, providerId, hasSelectedModel, herdrEnvEnabled, editorValues }) {
	return JSON.stringify([
		argv,
		values,
		providerId,
		hasSelectedModel,
		herdrEnvEnabled,
		editorValues
	]);
}
const TOP = ["model", "effort"];
function defaultValues(spec) {
	const values = {};
	for (const [id, option] of Object.entries(spec.options)) if (option.type === "checklist") values[id] = [];
	else if (option.type === "toggle") values[id] = option.default ?? false;
	else if (option.type === "editor" || option.type === "select") values[id] = option.default ?? "";
	return values;
}
function readValues(spec, saved = {}) {
	const values = defaultValues(spec);
	const preset = isRecord(saved.preset) ? saved.preset : {};
	for (const [id, option] of Object.entries(spec.options)) if (TOP.includes(id)) {
		if (typeof saved[id] === "string") values[id] = saved[id];
	} else if (option.type === "checklist") values[id] = readChecklist(option, preset[id]);
	else if (option.type === "toggle") values[id] = preset[id] === true;
	else if (option.type === "select") values[id] = readSelect(id, option, preset, values[id]);
	else if (option.type === "editor") values[id] = readText(preset[id], values[id]);
	return values;
}
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const readText = (stored, fallback) => typeof stored === "string" ? stored : fallback;
function readChecklist(option, stored) {
	const known = new Set((option.items ?? []).map((item) => item.id));
	return Array.isArray(stored) ? stored.filter((item) => typeof item === "string" && known.has(item)) : [];
}
function readSelect(id, option, preset, fallback) {
	if (id === "advisorModel" && preset.advisor === false) return "none";
	const stored = preset[id];
	return typeof stored === "string" && option.choices?.includes(stored) || option.source && typeof stored === "string" ? stored : fallback;
}
function presetOf(spec, values) {
	return Object.fromEntries(Object.entries(spec.options).filter(([id, option]) => !TOP.includes(id) && [
		"select",
		"checklist",
		"editor",
		"toggle"
	].includes(option.type)).filter(([id]) => values[id] !== void 0).map(([id, option]) => {
		const value = values[id];
		return [id, option.type === "checklist" && Array.isArray(value) ? [...value] : value];
	}));
}
function readGroup(option, saved = {}) {
	const groups = option.groups ?? [];
	if (typeof saved.group === "string" && groups.some((group) => group.id === saved.group)) return saved.group;
	return saved.onlyFree === false ? "all" : option.group;
}
function catalogGroup(model, free) {
	if (model.providerID === "omlx") return "omlx";
	return free ? "free" : "paid";
}
const DEFAULT_FALLBACK_EFFORT = "high";
const jsonObject = (stdout) => {
	let parsed;
	try {
		parsed = JSON.parse(stdout);
	} catch {
		parsed = JSON.parse(stdout.slice(stdout.indexOf("{"), stdout.lastIndexOf("}") + 1));
	}
	if (!isRecord(parsed)) throw new TypeError("model catalog must be a JSON object");
	return parsed;
};
const PARSERS = {
	claudeInitialize(stdout) {
		for (const line of stdout.split("\n")) {
			let message;
			try {
				message = JSON.parse(line);
			} catch {
				continue;
			}
			if (!isRecord(message) || message.type !== "control_response") continue;
			const outer = isRecord(message.response) ? message.response : {};
			const response = isRecord(outer.response) ? outer.response : {};
			return (Array.isArray(response.models) ? response.models.filter(isRecord) : []).map((model) => ({
				id: String(model.value ?? ""),
				label: String(model.displayName ?? ""),
				efforts: Array.isArray(model.supportedEffortLevels) ? model.supportedEffortLevels.filter((effort) => typeof effort === "string") : [],
				fallbackEffort: DEFAULT_FALLBACK_EFFORT,
				fast: Boolean(model.supportsFastMode)
			}));
		}
		throw new Error("claude did not list its models");
	},
	codexCatalog(stdout) {
		const models = jsonObject(stdout).models;
		return (Array.isArray(models) ? models.filter(isRecord) : []).filter((model) => model.visibility === "list").map((model) => ({
			id: String(model.slug ?? ""),
			label: String(model.display_name ?? ""),
			efforts: Array.isArray(model.supported_reasoning_levels) ? model.supported_reasoning_levels.filter(isRecord).map((level) => String(level.effort ?? "")) : [],
			fallbackEffort: typeof model.default_reasoning_level === "string" ? model.default_reasoning_level : void 0,
			fast: Array.isArray(model.service_tiers) && model.service_tiers.filter(isRecord).some((tier) => tier.id === "priority")
		}));
	},
	opencodeCatalog(stdout) {
		const models = jsonObject(stdout).data;
		return (Array.isArray(models) ? models.filter(isRecord) : []).filter((model) => model.providerID === "opencode" || model.providerID === "omlx").map((model) => {
			const cost = Array.isArray(model.cost) ? model.cost.filter(isRecord) : [];
			const free = cost.length > 0 && cost.every((item) => (item.input ?? 0) === 0 && (item.output ?? 0) === 0);
			return {
				id: `${String(model.providerID)}/${String(model.modelID ?? model.id ?? "")}`,
				label: String(model.name ?? model.modelID ?? model.id ?? ""),
				group: catalogGroup(model, free),
				efforts: Array.isArray(model.variants) && model.variants.length ? ["", ...model.variants.filter(isRecord).map((variant) => String(variant.id ?? ""))] : [],
				fallbackEffort: DEFAULT_FALLBACK_EFFORT,
				free
			};
		});
	},
	piTable(stdout) {
		const lines = stdout.split("\n").filter((line) => line.trim() !== "");
		const header = lines.findIndex((line) => /^provider\s+model\s/.test(line));
		if (header === -1) return [];
		const at = (word) => lines[header].indexOf(word);
		const [provider, model, context, thinking] = [
			"provider",
			"model",
			"context",
			"thinking"
		].map(at);
		const next = lines[header].indexOf("images");
		return lines.slice(header + 1).flatMap((line) => {
			const p = line.slice(provider, model).trim();
			const m = line.slice(model, context).trim();
			if (!p || !m) return [];
			const thinks = line.slice(thinking, next === -1 ? void 0 : next).trim() === "yes";
			return [{
				id: `${p}/${m}`,
				label: m,
				group: p,
				efforts: thinks ? ["", ...PI_THINKING] : [],
				fallbackEffort: ""
			}];
		});
	}
};
function parseModels(parser, stdout) {
	const parse = PARSERS[parser];
	if (!parse) throw new Error(`no model parser named ${parser}`);
	return parse(String(stdout ?? ""));
}
function agentDisabledMessage(input) {
	if (!input.remote && input.disabled.has(input.key)) return `${input.name} is disabled in Agent Settings.`;
	return null;
}
function withHerdrEnvArgv(argv, herdrEnv) {
	return herdrEnv ? [
		"env",
		"HERDR_ENV=1",
		...argv
	] : argv;
}
function openAgentTab(space, argv) {
	run(HERDR__COMMAND_ID.tabNew, {
		space: space?.id,
		...space?.folder ? { folder: space.folder } : {},
		argv
	});
}

export { DEFAULT_AGENTS, DEFAULT_AGENTS_TEXT, DEFAULT_PROMPT, PARSERS, PI_THINKING, SPECS, agentDisabledMessage, buildArgv, buildCommandPreviewSignature, defaultValues, filterModelsByGroup, getAvailableModelsForSource, getSelectedModel, hasAgentLaunchSpec, isFastModeAvailable, openAgentTab, optionArgs, parseModels, pickModel, presetOf, readGroup, readValues, reconcileProviderId, sectionsOf, withHerdrEnvArgv };
