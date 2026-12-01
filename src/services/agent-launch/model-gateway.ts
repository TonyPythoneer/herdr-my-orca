import { appHome, exec } from "herdr";
import {
  launchArgv,
  launchClaudeArgv,
  launchOpenCodeArgv,
  launchPiArgv,
  piModelLimits,
  supportsCodingModel,
  type Provider,
} from "../../services/model-providers/codex-provider.js";
import { MODEL_GATEWAY__PREPARE_TIMEOUT_MS } from "../../config/system-settings/agent-launch-policy.js";

export type GatewayRoute = {
  direct?: boolean;
  model?: string;
  host?: string;
  aliases?: Record<string, string>;
  configPath?: string;
  id?: string;
  error?: string;
};
export type GatewayRouteResult = { error?: string; route?: GatewayRoute };
export type LaunchResult = { blocked?: true; argv?: string[]; error?: string };

export async function prepareGatewayRoute(
  agentKey: string,
  providerId: string,
  model: string,
  record: { host: string },
): Promise<GatewayRouteResult> {
  const result = await exec(
    "python3",
    [
      `${appHome()}/mods/orca-agent-flyout/litellm_gateway.py`,
      appHome(),
      "prepare",
      providerId,
      model,
      record.host,
      agentKey,
    ],
    { timeout: MODEL_GATEWAY__PREPARE_TIMEOUT_MS },
  ).catch(() => null);
  const route = parseGatewayRoute(result?.stdout);
  if (result?.code !== 0 || !validGatewayRoute(route)) {
    return {
      error: route?.error ?? "LiteLLM is unavailable or the selected model is not configured.",
    };
  }
  return { route: route as GatewayRoute };
}

export function parseGatewayRoute(stdout: string | null | undefined): GatewayRoute | null {
  try {
    return JSON.parse(stdout ?? "") as GatewayRoute;
  } catch {
    return null;
  }
}

export function validGatewayRoute(route: GatewayRoute | null): boolean {
  return Boolean(route && (route.direct || Boolean(route.host && route.model && route.aliases)));
}

export function providerLaunchArgv(
  agentKey: string,
  provider: Provider,
  model: string,
  argv: string[],
): LaunchResult {
  const info = provider.modelInfo?.[model];
  if (agentKey === "pi") {
    if (!supportsCodingModel(info)) return { error: "Pi needs a text model with tool support." };
    if (!piModelLimits(info))
      return {
        error:
          "Pi needs a known context limit above 16,384 tokens and an output limit that fits it.",
      };
    return {
      argv: launchPiArgv(
        argv,
        provider,
        model,
        `${appHome()}/mods/orca-agent-flyout/pi-provider.js`,
      ),
    };
  }
  if (agentKey === "claude") return { argv: launchClaudeArgv(argv, provider, model) };
  if (agentKey === "opencode") {
    if (!supportsCodingModel(info))
      return { error: "OpenCode needs a text model with tool support." };
    return { argv: launchOpenCodeArgv(argv, provider, model) };
  }
  return { argv: launchArgv(argv, provider, model) };
}

export function applyGatewayRoute(
  provider: Provider,
  record: Provider,
  route: GatewayRoute,
  model: string | null,
): { provider: Provider; model: string | null } {
  if (route.direct) return { provider, model };
  const aliases = route.aliases as Record<string, string>;
  return {
    provider: {
      ...provider,
      host: route.host as string,
      configPath: route.configPath as string,
      id: route.id,
      models: Object.values(aliases),
      modelInfo: Object.fromEntries(
        Object.entries(aliases).map(([id, alias]) => [alias, record.modelInfo?.[id] ?? {}]),
      ),
    },
    model: route.model as string,
  };
}
