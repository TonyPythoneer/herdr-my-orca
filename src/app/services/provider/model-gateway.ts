import { appHome, exec, readTextFile, writeTextFile } from "herdr";
import { buildArgv, type AgentSpec } from "@/app/services/agent/agent-launch";
import { buildLaunchArgv } from "@/app/services/agent/launch-args";
import { DEEPAI_CODE__APP_ID } from "@/settings/definitions/deepai-code";
import { resolveLaunchProvider } from "@/app/services/agent/agent-configuration";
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
} from "@/app/apis/providers/model-provider";
import { PI_PROVIDER_SCRIPT } from "@/settings/definitions/agent-launch-storage";

export type LaunchResult = { blocked?: true; argv?: string[]; error?: string };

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
  if (preview) return { ...provider, configPath: `${appHome()}/${LAUNCH_KEY_DIR}/preview.key` };
  return { ...provider, configPath: await stageLaunchKey(LAUNCH_KEY_SERVICES, provider) };
}

export async function buildLaunchCommand(input: LaunchCommandInput): Promise<LaunchCommandBuild> {
  const { agentKey, spec, values, baseArgv, providerId, preview } = input;
  if (agentKey === DEEPAI_CODE__APP_ID)
    return {
      argv: buildLaunchArgv({ key: agentKey, run: baseArgv }, values.model as string, false),
    };
  if (!spec.options.provider || providerId === "none")
    return { argv: buildArgv(spec, baseArgv, values) };
  const launch = await resolveLaunchProvider(providerId);
  if (!launch) return { error: "Model provider is no longer set up.", providerMissing: true };
  const provider = launch.provider;
  const model = values.model as string | null;
  if (!preview && !launch.record.models?.includes(model as string))
    return { error: "Selected model is not in the saved provider catalog." };
  const argv = buildArgv(spec, baseArgv, values, { skip: ["model", "effort"] });
  const launchProvider = await withLaunchKeyFile(provider, preview);
  const result = providerLaunchArgv(agentKey, launchProvider, model as string, argv);
  if (result.error && !preview && launchProvider.configPath !== provider.configPath)
    await exec("rm", ["-f", "--", launchProvider.configPath]).catch(() => {});
  return result;
}
