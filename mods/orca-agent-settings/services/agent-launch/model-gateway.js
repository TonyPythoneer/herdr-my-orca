import { buildArgv } from "./agent-launch.js";
import { resolveLaunchProvider } from "./agent-configuration.js";
import { resolveSelectedExpansions } from "./option-expansions.js";
import { launchArgv, launchClaudeArgv, launchOpenCodeArgv, launchPiArgv, piModelLimits, supportsCodingModel } from "./../model-providers/codex-provider.js";
import { MODEL_GATEWAY__PREPARE_TIMEOUT_MS } from "./../../config/system-settings/agent-launch-policy.js";
import { LITELLM_GATEWAY_SCRIPT, PI_PROVIDER_SCRIPT } from "./../../config/definitions/agent-launch-storage.js";
import { appHome, exec } from "herdr";

async function prepareGatewayRoute(agentKey, providerId, model, record) {
	const result = await exec("python3", [
		`${appHome()}/${LITELLM_GATEWAY_SCRIPT}`,
		appHome(),
		"prepare",
		providerId,
		model,
		record.host,
		agentKey
	], { timeout: MODEL_GATEWAY__PREPARE_TIMEOUT_MS }).catch(() => null);
	const route = parseGatewayRoute(result?.stdout);
	if (result?.code !== 0 || !validGatewayRoute(route)) return { error: route?.error ?? "LiteLLM is unavailable or the selected model is not configured." };
	return { route };
}
function parseGatewayRoute(stdout) {
	try {
		return JSON.parse(stdout ?? "");
	} catch {
		return null;
	}
}
function validGatewayRoute(route) {
	return Boolean(route && (route.direct || Boolean(route.host && route.model && route.aliases)));
}
function providerLaunchArgv(agentKey, provider, model, argv) {
	const info = provider.modelInfo?.[model];
	if (agentKey === "pi") {
		if (!supportsCodingModel(info)) return { error: "Pi needs a text model with tool support." };
		if (!piModelLimits(info)) return { error: "Pi needs a known context limit above 16,384 tokens and an output limit that fits it." };
		return { argv: launchPiArgv(argv, provider, model, `${appHome()}/${PI_PROVIDER_SCRIPT}`) };
	}
	if (agentKey === "claude") return { argv: launchClaudeArgv(argv, provider, model) };
	if (agentKey === "opencode") {
		if (!supportsCodingModel(info)) return { error: "OpenCode needs a text model with tool support." };
		return { argv: launchOpenCodeArgv(argv, provider, model) };
	}
	return { argv: launchArgv(argv, provider, model) };
}
function applyGatewayRoute(provider, record, route, model) {
	if (route.direct) return {
		provider,
		model
	};
	const aliases = route.aliases;
	return {
		provider: {
			...provider,
			host: route.host,
			configPath: route.configPath,
			id: route.id,
			models: Object.values(aliases),
			modelInfo: Object.fromEntries(Object.entries(aliases).map(([id, alias]) => [alias, record.modelInfo?.[id] ?? {}]))
		},
		model: route.model
	};
}
async function buildLaunchCommand(input) {
	const { agentKey, spec, values, baseArgv, providerId, preview } = input;
	const expansions = await resolveSelectedExpansions(spec.options, values);
	if (!spec.options.provider || providerId === "none") return { argv: buildArgv(spec, baseArgv, values, { expansions }) };
	const launch = await resolveLaunchProvider(providerId);
	if (!launch) return {
		error: "Model provider is no longer set up.",
		providerMissing: true
	};
	let provider = launch.provider;
	let model = values.model;
	if (!preview) {
		const prepared = await prepareGatewayRoute(agentKey, providerId, model, launch.record);
		if (prepared.error) return { error: prepared.error };
		({provider, model} = applyGatewayRoute(provider, launch.record, prepared.route, model));
	}
	const argv = buildArgv(spec, baseArgv, values, {
		expansions,
		skip: ["model", "effort"]
	});
	return providerLaunchArgv(agentKey, provider, model, argv);
}

export { applyGatewayRoute, buildLaunchCommand, parseGatewayRoute, prepareGatewayRoute, providerLaunchArgv, validGatewayRoute };
