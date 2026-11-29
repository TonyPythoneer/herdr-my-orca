import { launchArgv, launchClaudeArgv, launchOpenCodeArgv, launchPiArgv, piModelLimits, supportsCodingModel } from "./codex-provider.js";
import { MODEL_GATEWAY__PREPARE_TIMEOUT_MS } from "./agent-launch-policy.js";
import { appHome, exec } from "herdr";

                                             
async function prepareGatewayRoute(agentKey, providerId, model, record) {
	const result = await exec("python3", [
		`${appHome()}/mods/orca-agent-flyout/litellm_gateway.py`,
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
		return { argv: launchPiArgv(argv, provider, model, `${appHome()}/mods/orca-agent-flyout/pi-provider.js`) };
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

export { applyGatewayRoute, parseGatewayRoute, prepareGatewayRoute, providerLaunchArgv, validGatewayRoute };
