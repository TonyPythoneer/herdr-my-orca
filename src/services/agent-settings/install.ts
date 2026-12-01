import { exec } from "herdr";
import { AGENT_SETTINGS__UNINSTALL_TIMEOUT_MS } from "../../config/system-settings/agent-settings-timeouts.js";

export const NPM_INSTALLS: Record<string, string> = {
  claude: "@anthropic-ai/claude-code",
  codex: "@openai/codex",
  gemini: "@google/gemini-cli",
  copilot: "@github/copilot",
  opencode: "opencode-ai",
  pi: "@mariozechner/pi-coding-agent",
  amp: "@sourcegraph/amp",
};

const PACKAGE_NAME = /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;

export function isPackageName(value: unknown): boolean {
  return typeof value === "string" && PACKAGE_NAME.test(value);
}

export interface InstallMethod {
  kind: "npm";
  package: string;
}

export interface UninstallCommand {
  executable: string;
  args: string[];
}

export interface Terminal {
  address?: string;
  state?: string;
  program?: { key?: string };
  argv?: readonly string[];
}

function isTerminal(value: unknown): value is Terminal {
  if (value === null || typeof value !== "object") return false;
  const terminal = value as Record<string, unknown>;
  const fields: Array<[string, (field: unknown) => boolean]> = [
    ["address", (field) => typeof field === "string"],
    ["state", (field) => typeof field === "string"],
    ["program", (field) => field === null || typeof field === "object"],
    [
      "argv",
      (field) => Array.isArray(field) && field.every((argument) => typeof argument === "string"),
    ],
  ];
  return fields.every(([name, valid]) => terminal[name] === undefined || valid(terminal[name]));
}

export function runNpmUninstall(npm: string, command: UninstallCommand) {
  return exec(npm, command.args, { timeout: AGENT_SETTINGS__UNINSTALL_TIMEOUT_MS });
}

export function installMethodFor(key: string): InstallMethod | null {
  const pkg = NPM_INSTALLS[key];
  if (!pkg || !isPackageName(pkg)) return null;
  return { kind: "npm", package: pkg };
}

export function uninstallCommand(
  method: { kind?: string; package?: string } | null | undefined,
): UninstallCommand | null {
  if (!method || method.kind !== "npm" || !method.package || !isPackageName(method.package))
    return null;
  return { executable: "npm", args: ["uninstall", "-g", method.package] };
}

function base(word: unknown): string | undefined {
  return String(word ?? "")
    .split(/[\\/]/)
    .pop();
}

export function activeSessions(
  terminals: readonly unknown[] | null | undefined,
  key: string,
  run: readonly string[] | null | undefined,
): Terminal[] {
  const executable = base(run?.[0] ?? key);
  return (terminals ?? [])
    .filter((value): value is Terminal => isTerminal(value))
    .filter((terminal) => {
      if (terminal.state === "closed") return false;
      if (terminal.program?.key === key) return true;
      const argv = Array.isArray(terminal.argv) ? terminal.argv : [];
      return Boolean(executable && argv.length && base(argv[0]) === executable);
    });
}
