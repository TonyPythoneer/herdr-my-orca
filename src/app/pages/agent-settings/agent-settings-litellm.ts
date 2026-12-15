import type { LiteLLMMode, LiteLLMStatus } from "@/app/apis/providers/litellm";

type LiteLLMModule = typeof import("@/app/apis/providers/litellm");

export const LITELLM_MODES = ["remote", "quickstart"] as const;

let cached: Promise<LiteLLMModule> | undefined;

function loadLiteLLMModule(): Promise<LiteLLMModule> {
  cached ??= (async () => {
    try {
      return await import("@/app/apis/providers/litellm");
    } catch (error) {
      cached = undefined;
      throw error;
    }
  })();
  return cached;
}

export async function readLiteLLMGatewayStatus(): Promise<LiteLLMStatus> {
  return (await loadLiteLLMModule()).readLiteLLMGatewayStatus();
}

export async function setLiteLLMGatewayMode(mode: LiteLLMMode): Promise<void> {
  return (await loadLiteLLMModule()).setLiteLLMGatewayMode(mode);
}

export async function toggleLiteLLMGateway(
  enable: boolean,
): Promise<{ enabled: boolean; mode: LiteLLMMode }> {
  return (await loadLiteLLMModule()).toggleLiteLLMGateway(enable);
}

export async function saveRemoteLiteLLMSettings(
  host: string,
  apiKey: string,
): Promise<LiteLLMStatus> {
  return (await loadLiteLLMModule()).saveRemoteLiteLLMSettings(host, apiKey);
}
