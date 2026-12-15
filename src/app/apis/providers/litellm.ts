import { appHome, exec, readTextFile, writeTextFile } from "herdr";
import { MODEL_GATEWAY_FILE } from "@/settings/definitions/agent-launch-storage";
import { AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS } from "@/settings/system-settings/agent-settings-timeouts";

export const LITELLM_MODES = ["remote", "quickstart"] as const;
export type LiteLLMMode = (typeof LITELLM_MODES)[number];

export type GatewayQuickstartStatus = {
  usable?: boolean;
  installed?: boolean;
  running?: boolean;
  version?: string;
  cli?: string;
  port?: number | null;
};

export type RemoteHealth = { healthy: boolean; models: string[]; error?: string };

export type LiteLLMStatus = {
  error?: string;
  enabled?: boolean;
  mode?: LiteLLMMode;
  host?: string;
  hasApiKey?: boolean;
  remote?: RemoteHealth;
  quickstart?: GatewayQuickstartStatus;
};

type Settings = {
  enabled: boolean;
  mode: LiteLLMMode;
  host?: string;
  apiKey?: string;
  retiredLocal?: boolean;
};
type ResolvedRemote = { host: string; apiKey: string; env?: string };

const CONNECTION_ERROR = "Could not connect to LiteLLM. Check the host and network.";
const RETIRED_LOCAL_MESSAGE =
  "LiteLLM managed mode was retired and is now off. Choose Quickstart or Existing, then turn LiteLLM on again.";
const QUICKSTART_MISSING = "Start the LiteLLM quickstart on this Mac first.";

function settingsPath(): string {
  return `${appHome()}/${MODEL_GATEWAY_FILE}`;
}

function remoteRoot(host: unknown): string {
  if (typeof host !== "string") throw new Error("Enter a valid LiteLLM API host.");
  let parsed: URL;
  try {
    parsed = new URL(host.trim().replace(/\/+$/, ""));
  } catch {
    throw new Error("Enter a valid LiteLLM API host.");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  )
    throw new Error("Enter a valid LiteLLM API host, such as https://litellm.example.com.");
  if (parsed.protocol !== "https:" && !local)
    throw new Error("Existing LiteLLM hosts must use HTTPS.");
  let path = parsed.pathname.replace(/\/+$/, "");
  if (path.endsWith("/v1")) path = path.slice(0, -3);
  return `${parsed.protocol}//${parsed.host}${path}`;
}

function errorOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function parseLiteLLMSettings(text: string | null): Settings {
  if (text === null) return { enabled: false, mode: "quickstart" };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("LiteLLM settings are invalid.");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error("LiteLLM settings are invalid.");
  const saved = value as Record<string, unknown>;
  const retiredLocal = saved.mode === "local";
  const mode: LiteLLMMode = saved.mode === "remote" ? "remote" : "quickstart";
  return {
    enabled: !retiredLocal && saved.enabled === true,
    mode,
    retiredLocal,
    host: typeof saved.host === "string" ? saved.host : undefined,
    apiKey: typeof saved.apiKey === "string" ? saved.apiKey : undefined,
  };
}

async function readSettings(): Promise<Settings> {
  return parseLiteLLMSettings(await readTextFile(settingsPath()));
}

async function withPrivateDirectory<T>(
  prefix: string,
  work: (dir: string) => Promise<T>,
): Promise<T> {
  const made = await exec("mktemp", ["-d", `${appHome()}/${prefix}.XXXXXX`]);
  const dir = String(made.stdout ?? "").trim();
  if (made.code !== 0 || !dir) throw new Error("Could not prepare a private LiteLLM directory.");
  try {
    if ((await exec("chmod", ["700", dir])).code !== 0)
      throw new Error("Could not prepare a private LiteLLM directory.");
    return await work(dir);
  } finally {
    await exec("rm", ["-rf", dir]).catch(() => undefined);
  }
}

async function writePrivateFile(path: string, text: string): Promise<void> {
  await withPrivateDirectory(".litellm-write", async (dir) => {
    const staged = `${dir}/value`;
    await writeTextFile(staged, text, null);
    if ((await exec("chmod", ["600", staged])).code !== 0)
      throw new Error("Could not protect the LiteLLM settings.");
    if ((await exec("mv", [staged, path])).code !== 0)
      throw new Error("Could not save LiteLLM settings.");
  });
}

async function writeSettings(settings: Settings): Promise<void> {
  const saved =
    settings.mode === "remote"
      ? { enabled: settings.enabled, mode: "remote", host: settings.host, apiKey: settings.apiKey }
      : { enabled: settings.enabled, mode: "quickstart" };
  await writePrivateFile(settingsPath(), `${JSON.stringify(saved)}\n`);
}

function parseModelList(text: string, key: string): string[] | null {
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof payload !== "object" || payload === null) return null;
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return null;
  const models = [
    ...new Set(
      data
        .map((item) =>
          typeof item === "object" && item !== null ? (item as { id?: unknown }).id : undefined,
        )
        .filter((id): id is string => typeof id === "string"),
    ),
  ].sort();
  return models.some((model) => model.includes(key)) ? null : models;
}

async function fetchModels(
  root: string,
  key: string,
  viaQuickstart: boolean,
): Promise<RemoteHealth> {
  return withPrivateDirectory(".litellm-check", async (dir) => {
    const headerPath = `${dir}/authorization`;
    await writeTextFile(headerPath, `Authorization: Bearer ${key}\n`, null);
    if ((await exec("chmod", ["600", headerPath])).code !== 0)
      return { healthy: false, models: [], error: CONNECTION_ERROR };
    const args = [
      "-q",
      "--silent",
      "--max-time",
      String(AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS / 1000),
      "--max-redirs",
      "0",
      "--proto",
      "=http,https",
      "--header",
      `@${headerPath}`,
      "--write-out",
      "\n%{http_code}",
      ...(viaQuickstart ? ["--noproxy", "*"] : []),
      `${root}/v1/models`,
    ];
    const result = await exec("curl", args).catch(() => null);
    if (!result || result.code !== 0)
      return { healthy: false, models: [], error: CONNECTION_ERROR };
    const split = result.stdout.lastIndexOf("\n");
    const body = result.stdout.slice(0, split);
    const status = Number(result.stdout.slice(split + 1));
    if (!(status >= 200 && status < 300))
      return {
        healthy: false,
        models: [],
        error: `LiteLLM returned HTTP ${status}. Check the host and API key.`,
      };
    const models = parseModelList(body, key);
    if (!models)
      return { healthy: false, models: [], error: "LiteLLM returned an invalid model list." };
    return { healthy: true, models };
  });
}

async function quickstartStatus(): Promise<GatewayQuickstartStatus> {
  const found = await exec("sh", [
    "-c",
    'command -v litellm-gateway || echo "$HOME/.local/bin/litellm-gateway"',
  ]).catch(() => null);
  const cli = String(found?.stdout ?? "").trim();
  if (!cli || (await exec("test", ["-x", cli]).catch(() => ({ code: 1 }))).code !== 0)
    return { installed: false, usable: false, running: false };
  const result = await exec(cli, ["status"], { timeout: 5000 }).catch(() => null);
  if (!result) return { cli, installed: true, running: false, usable: false };
  const output = `${result.stdout || result.stderr}`;
  const running = result.code === 0 && output.includes("LiteLLM is running");
  const version = output
    .split("\n")
    .find((line) => line.trim().startsWith("Version:"))
    ?.split(":")
    .slice(1)
    .join(":")
    .trim();
  const admin = /Admin UI:?\s+https?:\/\/[^:\s/]+:(\d+)/.exec(output);
  return {
    cli,
    installed: true,
    running,
    version,
    usable: running,
    port: admin ? Number(admin[1]) : null,
  };
}

export function quickstartSettings(
  text: string,
): { host: string; apiKey: string; port: string } | null {
  const values: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const found = /^(LITELLM_MASTER_KEY|LITELLM_PORT)=(.*)$/.exec(line.trim());
    if (found) values[found[1]] = found[2].trim();
  }
  const apiKey = values.LITELLM_MASTER_KEY ?? "";
  const port = values.LITELLM_PORT || "4000";
  if (!apiKey || !/^[0-9]+$/.test(port)) return null;
  return { host: `http://127.0.0.1:${port}`, apiKey, port };
}

async function quickstartRemote(known?: GatewayQuickstartStatus): Promise<ResolvedRemote | null> {
  const status = known ?? (await quickstartStatus());
  if (!status.running || !status.cli) return null;
  const cliText = await readTextFile(status.cli).catch(() => null);
  const folder = cliText?.match(/^export LITELLM_DIR='([^']+)'/m)?.[1];
  if (!folder) return null;
  const env = `${folder}/.env`;
  if ((await exec("test", ["-f", env]).catch(() => ({ code: 1 }))).code !== 0) return null;
  const settings = quickstartSettings((await readTextFile(env).catch(() => null)) ?? "");
  if (!settings || status.port !== Number(settings.port)) return null;
  return { host: settings.host, apiKey: settings.apiKey, env };
}

async function resolveRemote(
  config: Settings,
  known?: GatewayQuickstartStatus,
): Promise<ResolvedRemote> {
  if (config.mode !== "quickstart") return { host: config.host ?? "", apiKey: config.apiKey ?? "" };
  const source = await quickstartRemote(known);
  if (!source) throw new Error(QUICKSTART_MISSING);
  return source;
}

async function checkRemote(
  resolved: ResolvedRemote,
  viaQuickstart: boolean,
): Promise<RemoteHealth> {
  if (!resolved.apiKey) return { healthy: false, models: [], error: "Enter a LiteLLM API key." };
  let root: string;
  try {
    root = remoteRoot(resolved.host);
  } catch {
    return { healthy: false, models: [], error: CONNECTION_ERROR };
  }
  return fetchModels(root, resolved.apiKey, viaQuickstart);
}

function statusOf(
  config: Settings,
  resolved: { host?: string; apiKey?: string },
  remote: RemoteHealth,
  quickstart: GatewayQuickstartStatus,
): LiteLLMStatus {
  return {
    enabled: config.enabled,
    mode: config.mode,
    host: resolved.host ?? config.host ?? "",
    hasApiKey: Boolean(resolved.apiKey),
    remote,
    quickstart,
  };
}

export async function readLiteLLMGatewayStatus(): Promise<LiteLLMStatus> {
  const config = await readSettings();
  const status = await gatewayStatus(config);
  return config.retiredLocal ? { ...status, error: RETIRED_LOCAL_MESSAGE } : status;
}

async function gatewayStatus(config: Settings): Promise<LiteLLMStatus> {
  const quickstart = await quickstartStatus();
  try {
    const resolved = await resolveRemote(config, quickstart);
    return statusOf(
      config,
      resolved,
      await checkRemote(resolved, config.mode === "quickstart"),
      quickstart,
    );
  } catch (error) {
    return statusOf(
      config,
      {},
      { healthy: false, models: [], error: errorOf(error, CONNECTION_ERROR) },
      quickstart,
    );
  }
}

export async function setLiteLLMGatewayMode(mode: LiteLLMMode): Promise<void> {
  const config = await readSettings();
  if (config.enabled && config.mode !== mode)
    throw new Error("Turn LiteLLM off before changing its connection mode.");
  await writeSettings({ ...config, mode });
}

export async function toggleLiteLLMGateway(
  enable: boolean,
): Promise<{ enabled: boolean; mode: LiteLLMMode }> {
  const config = await readSettings();
  if (enable) {
    const resolved = await resolveRemote(config);
    const remote = await checkRemote(resolved, config.mode === "quickstart");
    if (!remote.healthy) throw new Error(remote.error ?? CONNECTION_ERROR);
    if (!remote.models?.length)
      throw new Error("The LiteLLM server advertises no models; add one before enabling it.");
  }
  const next = { ...config, enabled: enable };
  await writeSettings(next);
  return { enabled: next.enabled, mode: next.mode };
}

export async function saveRemoteLiteLLMSettings(
  host: string,
  apiKey: string,
): Promise<LiteLLMStatus> {
  const previous = await readSettings();
  const root = remoteRoot(host);
  const key = apiKey || (previous.apiKey && previous.host === root ? previous.apiKey : "");
  if (!key) throw new Error("Enter a LiteLLM API key.");
  if (/[\r\n]/.test(key)) throw new Error("The LiteLLM API key contains an invalid line break.");
  const candidate = { enabled: previous.enabled, mode: "remote" as const, host: root, apiKey: key };
  const remote = await checkRemote(candidate, false);
  if (!remote.healthy)
    throw new Error(remote.error ?? "Could not connect to the existing LiteLLM server.");
  await writeSettings(candidate);
  return statusOf(candidate, candidate, remote, await quickstartStatus());
}

export type PreparedLiteLLMRoute =
  | { direct: true }
  | { host: string; configPath: string; id: string; models: string[] };

export async function prepareLiteLLMRoute(kind: string): Promise<PreparedLiteLLMRoute> {
  const config = await readSettings();
  if (!config.enabled) return { direct: true };
  const resolved = await resolveRemote(config);
  const remote = await checkRemote(resolved, config.mode === "quickstart");
  if (!remote.healthy || !remote.models) throw new Error(remote.error ?? CONNECTION_ERROR);
  const root = remoteRoot(resolved.host);
  let configPath = resolved.env;
  if (!configPath) {
    const folder = `${appHome()}/litellm-gateway`;
    await exec("mkdir", ["-p", folder]);
    await exec("chmod", ["700", folder]);
    configPath = `${folder}/credentials.json`;
    await writePrivateFile(
      configPath,
      JSON.stringify({
        openai: { host: `${root}/v1`, apiKey: resolved.apiKey },
        claude: { host: root, apiKey: resolved.apiKey },
      }),
    );
  }
  return {
    host: root + (kind === "claude" ? "" : "/v1"),
    configPath,
    id: kind === "claude" ? "claude" : "openai",
    models: remote.models,
  };
}
