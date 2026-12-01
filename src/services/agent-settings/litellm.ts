import { appHome, exec, writeTextFile } from "herdr";
import { LITELLM_GATEWAY_SCRIPT } from "../../config/definitions/agent-launch-storage.js";
import { AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS } from "../../config/system-settings/agent-settings-timeouts.js";
import { errorText } from "./run-summary.js";

export const LITELLM_MODES = ["local", "remote", "quickstart"] as const;
export type LiteLLMMode = (typeof LITELLM_MODES)[number];

export type GatewayQuickstartStatus = {
  usable?: boolean;
  installed?: boolean;
  version?: string;
  cli?: string;
  error?: string;
};

export type GatewayLocalStatus = {
  healthy?: boolean;
  usable?: boolean;
  running?: boolean;
  installed?: boolean;
  cli?: string;
  quickstart?: GatewayQuickstartStatus;
  error?: string;
};

export type LiteLLMStatus = {
  error?: string;
  enabled?: boolean;
  mode?: string;
  host?: string;
  hasApiKey?: boolean;
  remote?: {
    usable?: boolean;
    healthy?: boolean;
    models: unknown[];
    error?: string;
    configured?: boolean;
  };
  local?: GatewayLocalStatus;
};

type GatewayResult = { code: number; stdout?: string; stderr?: string } | null | undefined;

function gatewayScript(): string {
  return `${appHome()}/${LITELLM_GATEWAY_SCRIPT}`;
}

function errorDetail(
  result: { stdout?: string } | null | undefined,
  defaultMessage: string,
): string {
  try {
    return JSON.parse(result?.stdout ?? "").error ?? defaultMessage;
  } catch {
    return defaultMessage;
  }
}

export async function readLiteLLMGatewayStatus(): Promise<LiteLLMStatus> {
  const result: GatewayResult = await exec("python3", [gatewayScript(), appHome(), "status"], {
    timeout: AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS,
  });
  if (result?.code !== 0) throw new Error("status");
  return JSON.parse(result.stdout ?? "");
}

export async function setLiteLLMGatewayMode(mode: LiteLLMMode): Promise<void> {
  const result: GatewayResult = await exec("python3", [gatewayScript(), appHome(), mode]);
  if (result?.code !== 0) throw new Error(errorDetail(result, "Could not save LiteLLM mode."));
}

export async function toggleLiteLLMGateway(
  enable: boolean,
): Promise<{ enabled?: boolean; mode?: string }> {
  const result: GatewayResult = await exec("python3", [
    gatewayScript(),
    appHome(),
    enable ? "enable" : "disable",
  ]);
  if (result?.code !== 0) throw new Error(errorDetail(result, "Could not save LiteLLM setting."));
  return JSON.parse(result.stdout ?? "");
}

async function stageRemoteLiteLLM(
  host: string,
  apiKey: string,
): Promise<{ dir: string; error: string } | { dir: string; path: string }> {
  const made = await exec("mktemp", ["-d", `${appHome()}/.litellm-settings.XXXXXX`]);
  const dir = String(made?.stdout ?? "").trim();
  if (made?.code !== 0 || !dir.startsWith(`${appHome()}/.litellm-settings.`))
    return { dir, error: "stage" };
  if ((await exec("chmod", ["700", dir])).code !== 0) return { dir, error: "permissions" };
  const path = `${dir}/remote.json`;
  try {
    await writeTextFile(path, JSON.stringify({ host, apiKey }), null);
    if ((await exec("chmod", ["600", path])).code !== 0) return { dir, error: "permissions" };
    return { dir, path };
  } catch (error) {
    return { dir, error: errorText(error) || "Could not save existing LiteLLM settings." };
  }
}

async function checkRemoteLiteLLM(staged: string): Promise<LiteLLMStatus> {
  const saved: GatewayResult = await exec(
    "python3",
    [gatewayScript(), appHome(), "save-remote", staged],
    { timeout: AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS },
  );
  let status: LiteLLMStatus | null;
  try {
    status = JSON.parse(saved?.stdout ?? "{}");
  } catch {
    status = null;
  }
  if (saved?.code !== 0 || !status)
    throw new Error(status?.error ?? "Could not save existing LiteLLM settings.");
  return status;
}

export async function saveRemoteLiteLLMSettings(
  host: string,
  apiKey: string,
): Promise<LiteLLMStatus> {
  const staged = await stageRemoteLiteLLM(host, apiKey);
  try {
    if ("error" in staged) throw new Error(staged.error);
    return await checkRemoteLiteLLM(staged.path);
  } finally {
    if (staged.dir) await exec("rm", ["-rf", staged.dir]).catch(() => {});
  }
}
