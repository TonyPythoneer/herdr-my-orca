import { AGENT_KEYS } from "../../config/definitions/agent-catalog.js";
import {
  CLI_UPDATES__CHECK_TIMEOUT_MS,
  CLI_UPDATES__INSTALL_TIMEOUT_MS,
} from "../../config/system-settings/cli-update-policy.js";
import { isAgentEnabled } from "../../composables/bottom-status-bar/agent-switches.js";
import { isRecord } from "../usage/usage.js";
import { exec, home, readTextFile, window } from "herdr";
import {
  checkArgs,
  commandPathOf,
  isFish,
  loginShellPath,
  realPathOf,
} from "../agent-settings/install-status.js";

export const CLI_UPDATE_AGENTS = [
  "claude",
  "codex",
  "grok",
  "opencode",
  "opencode2",
  "omp",
  "copilot",
  "kimi",
  "cursor",
  "hermes",
  "goose",
  "aug",
  "kilo",
  "mimo-code",
  "qwen-code",
  "devin",
  "codebuddy",
  "antigravity",
] as const;
export type CliAgent = (typeof CLI_UPDATE_AGENTS)[number];
export type CliUpdate = { agent: CliAgent; installed: string; latest: string };

type ReleaseSource =
  | { kind: "claude" }
  | { kind: "npm"; package: string }
  | { kind: "github"; repo: string; prefix: string }
  | { kind: "acp"; id: string }
  | { kind: "agy" };
type UpdatePlan = { command?: string; args: string[] } | { command: string; manual: true };
type SelfUpdatePlan = Extract<UpdatePlan, { args: string[] }>;

const definitions: Record<CliAgent, { executable: string; source: ReleaseSource }> = {
  claude: { executable: "claude", source: { kind: "claude" } },
  codex: {
    executable: "codex",
    source: { kind: "github", repo: "openai/codex", prefix: "rust-v" },
  },
  grok: { executable: "grok", source: { kind: "npm", package: "@xai-official/grok" } },
  opencode: { executable: "opencode", source: { kind: "npm", package: "opencode-ai" } },
  opencode2: { executable: "opencode2", source: { kind: "npm", package: "@opencode/cli" } },
  omp: { executable: "omp", source: { kind: "npm", package: "@oh-my-pi/pi-coding-agent" } },
  copilot: { executable: "copilot", source: { kind: "npm", package: "@github/copilot" } },
  kimi: { executable: "kimi", source: { kind: "npm", package: "@moonshot-ai/kimi-code" } },
  cursor: { executable: "cursor", source: { kind: "acp", id: "cursor" } },
  hermes: {
    executable: "hermes",
    source: { kind: "github", repo: "NousResearch/hermes-agent", prefix: "v" },
  },
  goose: { executable: "goose", source: { kind: "github", repo: "aaif-goose/goose", prefix: "v" } },
  aug: { executable: "auggie", source: { kind: "npm", package: "@augmentcode/auggie" } },
  kilo: { executable: "kilo", source: { kind: "npm", package: "@kilocode/cli" } },
  "mimo-code": { executable: "mimo-code", source: { kind: "npm", package: "@mimo-ai/cli" } },
  "qwen-code": { executable: "qwen", source: { kind: "npm", package: "@qwen-code/qwen-code" } },
  devin: { executable: "devin", source: { kind: "acp", id: "devin" } },
  codebuddy: {
    executable: "codebuddy",
    source: { kind: "npm", package: "@tencent-ai/codebuddy-code" },
  },
  antigravity: { executable: "agy", source: { kind: "agy" } },
};

const stableVersion = /\bv?(\d+\.\d+\.\d+)\b(?![-.+])/;
const versionParts = (version: string) => version.split(".").map(Number);
const newerThan = (a: string, b: string) => {
  const left = versionParts(a);
  const right = versionParts(b);
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    if ((left[index] ?? 0) !== (right[index] ?? 0)) return (left[index] ?? 0) > (right[index] ?? 0);
  }
  return false;
};

function enabled(agent: CliAgent): boolean {
  return !AGENT_KEYS.includes(agent as (typeof AGENT_KEYS)[number]) || isAgentEnabled(agent);
}

async function run(command: string, args: string[], timeout = CLI_UPDATES__CHECK_TIMEOUT_MS) {
  return exec(command, args, { timeout });
}

function runCli(
  shell: string | null,
  command: string,
  args: string[],
  timeout = CLI_UPDATES__CHECK_TIMEOUT_MS,
) {
  if (shell === null) return run(command, args, timeout);
  const script = isFish(shell) ? "exec $argv" : 'exec "$@"';
  return run(shell, checkArgs(shell, script, [command, ...args], false), timeout);
}

async function installed(agent: CliAgent) {
  const executable = definitions[agent].executable;
  const shell = window()?.platform === "windows" ? null : await loginShellPath();
  const program =
    shell === null
      ? (await run("where.exe", [executable])).stdout.trim().split(/\r?\n/)[0]
      : await commandPathOf(executable, shell);
  if (!program) return null;

  const [versionResult, path] = await Promise.all([
    runCli(shell, program, ["--version"]),
    shell === null ? program : realPathOf(program),
  ]);
  const version = versionResult.code === 0 ? stableVersion.exec(versionResult.stdout)?.[1] : null;
  return version && path ? { version, path, program, shell } : null;
}

function joinPath(base: string, relative: string, separator: string): string {
  return `${base.replace(/[\\/]+$/, "")}${separator}${relative
    .replace(/^[\\/]+/, "")
    .replaceAll(/[\\/]/g, separator)}`;
}

async function environmentValue(name: "CLAUDE_CONFIG_DIR" | "PROGRAMFILES"): Promise<string> {
  const windows = window()?.platform === "windows";
  const result = windows
    ? await run("cmd.exe", ["/d", "/c", `echo %${name}%`])
    : await run("sh", ["-c", `printf '%s' "$${name}"`]);
  const value = result.stdout.trim();
  return value === `%${name}%` ? "" : value;
}

async function configuredClaudeChannel(path: string): Promise<string | null> {
  try {
    const config: unknown = JSON.parse((await readTextFile(path)) ?? "null");
    if (!isRecord(config)) return null;
    return config.autoUpdatesChannel === "stable" || config.autoUpdatesChannel === "latest"
      ? config.autoUpdatesChannel
      : null;
  } catch {
    return null;
  }
}

async function latestClaude(): Promise<string> {
  const platform = window()?.platform;
  const separator = platform === "windows" ? "\\" : "/";
  const configDir = (await environmentValue("CLAUDE_CONFIG_DIR")) || `${home()}${separator}.claude`;
  let managedSettings = "/etc/claude-code/managed-settings.json";
  if (platform === "macos")
    managedSettings = "/Library/Application Support/ClaudeCode/managed-settings.json";
  else if (platform === "windows")
    managedSettings = joinPath(
      (await environmentValue("PROGRAMFILES")) || "C:\\Program Files",
      "ClaudeCode/managed-settings.json",
      separator,
    );
  const [userChannel, managedChannel] = await Promise.all([
    configuredClaudeChannel(joinPath(configDir, "settings.json", separator)),
    configuredClaudeChannel(managedSettings),
  ]);
  const channel = managedChannel ?? userChannel ?? "latest";
  const result = await run("curl", [
    "-fsS",
    `https://downloads.claude.ai/claude-code-releases/${channel}`,
  ]);
  return result.code === 0 ? result.stdout.trim() : "";
}

async function fetchJson(url: string): Promise<unknown> {
  const result = await run("curl", ["-fsS", url]);
  if (result.code !== 0) return null;
  try {
    return JSON.parse(result.stdout);
  } catch {
    return null;
  }
}

async function latestAgy(): Promise<string> {
  const platform = window()?.platform;
  if (!platform) return "";
  const result =
    platform === "windows"
      ? await run("cmd.exe", ["/d", "/c", "echo %PROCESSOR_ARCHITECTURE%"])
      : await run("uname", ["-m"]);
  const machine = result.stdout.trim().toLowerCase();
  const arch = new Map([
    ["x86_64", "amd64"],
    ["amd64", "amd64"],
    ["arm64", "arm64"],
    ["aarch64", "arm64"],
  ]).get(machine);
  if (result.code !== 0 || !arch) return "";
  const url = `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/${platform === "macos" ? "darwin" : platform}_${arch}.json`;
  const manifest = await fetchJson(url);
  return isRecord(manifest) && typeof manifest.version === "string" ? manifest.version : "";
}

async function latestAcp(id: string): Promise<string> {
  const registry = await fetchJson(
    "https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json",
  );
  if (!isRecord(registry) || !Array.isArray(registry.agents)) return "";
  const entry = registry.agents.find((row: unknown) => isRecord(row) && row.id === id);
  return isRecord(entry) && typeof entry.version === "string" ? entry.version.split("-")[0] : "";
}

async function latestNpm(pkg: string): Promise<string> {
  const payload = await fetchJson(`https://registry.npmjs.org/${encodeURIComponent(pkg)}/latest`);
  return isRecord(payload) && typeof payload.version === "string" ? payload.version : "";
}

async function latestGithub(source: Extract<ReleaseSource, { kind: "github" }>): Promise<string> {
  const payload = await fetchJson(`https://api.github.com/repos/${source.repo}/releases/latest`);
  if (!isRecord(payload)) return "";
  const tag = typeof payload.tag_name === "string" ? payload.tag_name : "";
  return tag.startsWith(source.prefix) ? tag.slice(source.prefix.length) : "";
}

async function latest(source: ReleaseSource, installedVersion: string): Promise<string> {
  if (source.kind === "claude") return latestClaude();
  if (source.kind === "agy") return latestAgy();
  if (source.kind === "acp") return latestAcp(source.id);
  if (source.kind === "github") return latestGithub(source);
  const pkg =
    source.package === "opencode-ai" && versionParts(installedVersion)[0] >= 2
      ? "@opencode/cli"
      : source.package;
  return latestNpm(pkg);
}

function brewCommand(path: string, keg: string): string | null {
  const owner = /\/(Caskroom|Cellar)\/([^/]+)\//.exec(path.replaceAll("\\", "/"));
  return owner?.[2] === keg
    ? `brew upgrade ${owner[1] === "Caskroom" ? "--cask " : ""}${keg}`
    : null;
}

const manual = (command: string): UpdatePlan => ({ command, manual: true });

function codexPlan(version: string, path: string): UpdatePlan {
  if (!newerThan("0.126.0", version)) return { args: ["update"] };
  const normalizedPath = path.replaceAll("\\", "/");
  const command = normalizedPath.includes("/node_modules/@openai/codex/")
    ? "npm install -g @openai/codex@latest"
    : (brewCommand(path, "codex") ??
      (window()?.platform === "windows"
        ? 'powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "irm https://chatgpt.com/codex/install.ps1 | iex"'
        : "curl -fsSL https://chatgpt.com/codex/install.sh | sh"));
  return manual(command);
}

function kimiPlan(version: string, path: string): UpdatePlan {
  const brew = brewCommand(path, "kimi-code");
  if (brew) return manual(brew);
  if (!newerThan("2.0.0", version)) return { args: ["update", "--yes"] };
  return manual("https://moonshotai.github.io/kimi-code/");
}

function qwenPlan(version: string, path: string): UpdatePlan {
  const brew = brewCommand(path, "qwen-code");
  if (brew) return manual(brew);
  if (!newerThan("0.20.0", version)) return { args: ["update"] };
  return manual("npm install -g @qwen-code/qwen-code@latest");
}

function plan(agent: CliAgent, version: string, path: string): UpdatePlan {
  if (agent === "claude") return { args: ["update"] };
  if (agent === "codex") return codexPlan(version, path);
  if (agent === "kimi") return kimiPlan(version, path);
  if (agent === "qwen-code") return qwenPlan(version, path);
  if (agent === "hermes" || agent === "devin")
    return manual(`${definitions[agent].executable} update`);
  if (agent === "aug") return manual("npm install -g @augmentcode/auggie@latest");
  const args =
    agent === "opencode" || agent === "opencode2" || agent === "kilo" || agent === "mimo-code"
      ? ["upgrade"]
      : ["update"];
  return { args };
}

const updatePackageManagers = new Set([
  "apk",
  "apt",
  "apt-get",
  "brew",
  "bun",
  "cargo",
  "choco",
  "dnf",
  "flatpak",
  "npm",
  "nix",
  "nix-env",
  "pacman",
  "pipx",
  "pkg",
  "port",
  "pnpm",
  "rpm",
  "scoop",
  "snap",
  "winget",
  "yarn",
  "yum",
  "zypper",
]);

function suggestedUpdateCommand(output: string): { command: string; args: string[] } | null {
  const command = /^To update, run:\r?\n[ \t]+([^\r\n]+)/m.exec(output)?.[1].trim();
  if (!command || /[;&|<>`$"'()]/.test(command)) return null;
  const [program, ...args] = command.split(/\s+/);
  const manager = program === "sudo" ? args[0] : program;
  const name = manager
    ?.replaceAll("\\", "/")
    .split("/")
    .at(-1)
    ?.replace(/\.exe$/i, "")
    .toLowerCase();
  return name && updatePackageManagers.has(name) && args.length ? { command: program, args } : null;
}

function updateTarget(output: string, fallback: string): string {
  return (
    /\bUpdate available:\s*v?\d+\.\d+\.\d+\s*(?:→|->)\s*v?(\d+\.\d+\.\d+)/.exec(output)?.[1] ??
    fallback
  );
}

function updateVerified(target: string, version: string | undefined): boolean {
  return version !== undefined && !newerThan(target, version);
}

type InstalledCli = NonNullable<Awaited<ReturnType<typeof installed>>>;

async function installUpdate(
  offer: CliUpdate,
  current: InstalledCli,
  update: SelfUpdatePlan,
  program: string,
): Promise<{ result: Awaited<ReturnType<typeof runCli>>; updated: boolean }> {
  let result = await runCli(current.shell, program, update.args, CLI_UPDATES__INSTALL_TIMEOUT_MS);
  const target = updateTarget(`${result.stdout}\n${result.stderr}`, offer.latest);
  let verified = await installed(offer.agent);
  if (updateVerified(target, verified?.version)) return { result, updated: true };
  const suggested = suggestedUpdateCommand(`${result.stdout}\n${result.stderr}`);
  if (!suggested) return { result, updated: false };
  result = await runCli(
    current.shell,
    suggested.command,
    suggested.args,
    CLI_UPDATES__INSTALL_TIMEOUT_MS,
  );
  verified = await installed(offer.agent);
  return { result, updated: updateVerified(target, verified?.version) };
}

export async function checkCliUpdate(agent: CliAgent): Promise<CliUpdate | null> {
  if (!enabled(agent)) return null;
  try {
    const current = await installed(agent);
    if (!current) return null;
    const release = await latest(definitions[agent].source, current.version);
    return /^\d+\.\d+\.\d+$/.test(release) && newerThan(release, current.version)
      ? { agent, installed: current.version, latest: release }
      : null;
  } catch {
    return null;
  }
}

const updates = new Map<CliAgent, Promise<string | null>>();

export function updateCli(offer: CliUpdate): Promise<string | null> {
  const running = updates.get(offer.agent);
  if (running) return running;
  const promise = performUpdate(offer).finally(() => updates.delete(offer.agent));
  updates.set(offer.agent, promise);
  return promise;
}

async function performUpdate(offer: CliUpdate): Promise<string | null> {
  if (!enabled(offer.agent)) return null;
  try {
    const current = await installed(offer.agent);
    if (!current || current.version !== offer.installed)
      return "Installed version changed. Refresh the update list.";
    const update = plan(offer.agent, current.version, current.path);
    if ("manual" in update) return update.command;
    const program = update.command ?? current.program;
    const attempt = await installUpdate(offer, current, update, program);
    if (attempt.updated) return null;
    const { result } = attempt;
    const detail = (result.stderr || result.stdout).trim().split("\n").filter(Boolean).at(-1);
    return (
      detail?.slice(0, 200) ||
      `${program} ${update.args.join(" ")} did not install ${offer.latest}.`
    );
  } catch {
    return "Could not complete the update. Check the CLI installation.";
  }
}
