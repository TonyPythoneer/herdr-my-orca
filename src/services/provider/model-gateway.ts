import { appHome, exec, readTextFile, writeTextFile } from "herdr";
import { buildArgv, type AgentSpec } from "../../services/agent/agent-launch.js";
import { resolveLaunchProvider } from "../../services/agent/agent-configuration.js";
import { resolveSelectedExpansions } from "../../services/agent/option-expansions.js";
import {
  LAUNCH_KEY_DIR,
  launchArgv,
  launchClaudeArgv,
  launchOpenCodeArgv,
  launchPiArgv,
  piModelLimits,
  stageLaunchKey,
  supportsCodingModel,
  type LaunchKeyServices,
  type Provider,
} from "../../apis/agents/codex-provider.js";
import { prepareLiteLLMRoute, type PreparedLiteLLMRoute } from "../../apis/providers/litellm.js";
import { PI_PROVIDER_SCRIPT } from "../../config/definitions/agent-launch-storage.js";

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
  model: string,
  record: { host: string; models?: string[] },
): Promise<GatewayRouteResult> {
  if (!record.models?.includes(model))
    return { error: "Selected model is not in the saved provider catalog." };
  let prepared: PreparedLiteLLMRoute;
  try {
    prepared = await prepareLiteLLMRoute(agentKey);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "LiteLLM is unavailable." };
  }
  if ("direct" in prepared) return { route: { direct: true } };
  if (!prepared.models.includes(model))
    return { error: "Selected model is not available on the existing LiteLLM server." };
  const aliases = Object.fromEntries(
    record.models.filter((id) => prepared.models.includes(id)).map((id) => [id, id]),
  );
  return {
    route: {
      host: prepared.host,
      configPath: prepared.configPath,
      id: prepared.id,
      model,
      aliases,
    },
  };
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
      argv: launchPiArgv(argv, provider, model, `${appHome()}/${PI_PROVIDER_SCRIPT}`),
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

export type LaunchCommandInput = {
  agentKey: string;
  spec: AgentSpec;
  values: Record<string, unknown>;
  baseArgv: string[];
  providerId: string;
  preview: boolean;
};

export type LaunchCommandBuild = LaunchResult & { providerMissing?: true };

const LAUNCH_KEY_SERVICES: LaunchKeyServices = { appHome, exec, readTextFile, writeTextFile };

async function withLaunchKeyFile(provider: Provider, preview: boolean): Promise<Provider> {
  if (provider.configPath.endsWith(".env")) return provider;
  if (preview) return { ...provider, configPath: `${appHome()}/${LAUNCH_KEY_DIR}/preview.key` };
  return { ...provider, configPath: await stageLaunchKey(LAUNCH_KEY_SERVICES, provider) };
}

export async function buildLaunchCommand(input: LaunchCommandInput): Promise<LaunchCommandBuild> {
  const { agentKey, spec, values, baseArgv, providerId, preview } = input;
  const expansions = await resolveSelectedExpansions(spec.options, values);
  if (!spec.options.provider || providerId === "none")
    return { argv: buildArgv(spec, baseArgv, values, { expansions }) };
  const launch = await resolveLaunchProvider(providerId);
  if (!launch) return { error: "Model provider is no longer set up.", providerMissing: true };
  let provider = launch.provider;
  let model = values.model as string | null;
  if (!preview) {
    const prepared = await prepareGatewayRoute(agentKey, model as string, launch.record);
    if (prepared.error) return { error: prepared.error };
    ({ provider, model } = applyGatewayRoute(
      provider,
      launch.record,
      prepared.route as GatewayRoute,
      model,
    ));
  }
  const argv = buildArgv(spec, baseArgv, values, {
    expansions,
    skip: ["model", "effort"],
  });
  const launchProvider = await withLaunchKeyFile(provider, preview);
  const result = providerLaunchArgv(agentKey, launchProvider, model as string, argv);
  if (result.error && !preview && launchProvider.configPath !== provider.configPath)
    await exec("rm", ["-f", "--", launchProvider.configPath]).catch(() => {});
  return result;
}
