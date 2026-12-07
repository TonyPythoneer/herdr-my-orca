import { exec } from "herdr";
import {
  AGENT_SETTINGS__COMMAND_PATH_TIMEOUT_MS,
  AGENT_SETTINGS__NPM_ROOT_CACHE_MS,
  AGENT_SETTINGS__NPM_ROOT_TIMEOUT_MS,
  AGENT_SETTINGS__REAL_PATH_TIMEOUT_MS,
  AGENT_SETTINGS__SHELL_CHECK_TIMEOUT_MS,
} from "@/config/system-settings/agent-settings-timeouts";
import { installMethodFor, isPackageName, type InstallMethod } from "@/services/agent/install";
import { readRunOverride } from "@/stores/agent/state";

export function isFish(shellPath: unknown): boolean {
  return /(^|[/\\])fish$/.test(String(shellPath ?? ""));
}

export function commandPathScript(shellPath: unknown): string {
  if (isFish(shellPath)) return "command -v -- $argv[1]";
  return 'command -v -- "$1"';
}

export function parseCommandPath(stdout: unknown): string | null {
  const line = String(stdout ?? "")
    .split("\n")
    .map((part) => part.trim())
    .find((part) => part.startsWith("/"));
  return line ?? null;
}

export function commandPathsScript(shellPath: unknown): string {
  if (isFish(shellPath))
    return "for c in $argv; set -l p (command -v -- $c 2>/dev/null); if test -n \"$p\"; printf 'HERDRAM:%s\\n' $p; printf 'HERDRAMR:%s\\n' (realpath $p 2>/dev/null); end; end";
  return 'for c in "$@"; do p=$(command -v -- "$c" 2>/dev/null); if [ -n "$p" ]; then printf \'HERDRAM:%s\\n\' "$p"; printf \'HERDRAMR:%s\\n\' "$(realpath "$p" 2>/dev/null)"; fi; done';
}

export function parseCommandPaths(stdout: unknown, expected: number): (string | null)[] {
  const values = String(stdout ?? "")
    .split("\n")
    .filter((line) => line.startsWith("HERDRAM:"))
    .map((line) => {
      const value = line.slice("HERDRAM:".length).trim();
      return value.startsWith("/") ? value : null;
    });
  if (values.length !== expected) {
    throw new Error(`command path probe answered ${values.length} of ${expected} commands`);
  }
  return values;
}

export function commandCheckScript(shellPath: unknown): string {
  if (isFish(shellPath)) {
    return "for c in $argv; if command -v -- $c >/dev/null 2>&1; printf 'HERDRAM:1\\n'; else; printf 'HERDRAM:0\\n'; end; end";
  }
  return "for c in \"$@\"; do if command -v -- \"$c\" >/dev/null 2>&1; then printf 'HERDRAM:1\\n'; else printf 'HERDRAM:0\\n'; fi; done";
}

export function checkArgs(
  shellPath: unknown,
  script: string,
  commands: readonly string[],
  interactive = true,
): string[] {
  const args = [interactive ? "-lic" : "-lc", script];
  if (!isFish(shellPath)) args.push("herdr-agent-manager");
  for (const command of commands) args.push(command);
  return args;
}

export function parseCommandCheck(stdout: unknown, expected: number): boolean[] {
  const values = String(stdout ?? "")
    .split("\n")
    .filter((line) => line.startsWith("HERDRAM:"))
    .map((line) => line.slice("HERDRAM:".length).trim())
    .map((value) => value === "1");
  if (values.length !== expected) {
    throw new Error(`install check answered ${values.length} of ${expected} commands`);
  }
  return values;
}

export function executableNames(
  agents: readonly { run: readonly string[] }[] | null | undefined,
): string[] {
  return (agents ?? []).map((agent) => agent.run[0]);
}

function norm(path: unknown): string {
  return String(path ?? "")
    .replaceAll("\\", "/")
    .replace(/\/+$/, "");
}

function under(path: unknown, root: unknown): boolean {
  const p = norm(path);
  const r = norm(root);
  return Boolean(p && r && (p === r || p.startsWith(`${r}/`)));
}

export function npmManaged(
  executable: unknown,
  realTarget: unknown,
  npmRoot: unknown,
  packageName: string | null | undefined,
): boolean {
  if (!isPackageName(packageName)) return false;
  return under(realTarget ?? executable, `${norm(npmRoot)}/${packageName}`);
}

export function resolveLinkTarget(linkPath: unknown, target: unknown): string | null {
  const text = String(target ?? "").trim();
  if (!text) return null;
  const absolute = text.startsWith("/")
    ? text
    : `${String(linkPath ?? "").replace(/[^/]*$/, "")}${text}`;
  const parts: string[] = [];
  for (const part of absolute.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return `/${parts.join("/")}`;
}

export type NpmStatus =
  | { method: null; managed: false; path?: null; npm?: undefined; root?: null; real?: null }
  | {
      method: InstallMethod;
      managed: false;
      path?: string | null;
      npm?: string;
      root?: string | null;
      real?: string | null;
    }
  | { method: InstallMethod; managed: true; path: string; npm: string; root: string; real: string };

export async function loginShellPath(): Promise<string> {
  try {
    const result = await exec("/bin/sh", ["-c", 'printf %s "${SHELL:-/bin/sh}"'], {
      timeout: AGENT_SETTINGS__SHELL_CHECK_TIMEOUT_MS,
    });
    const path = result.code === 0 ? result.stdout.trim() : "";
    return path.startsWith("/") ? path : "/bin/sh";
  } catch {
    return "/bin/sh";
  }
}

export async function commandPathOf(command: string, shell: string): Promise<string | null> {
  try {
    const result = await exec(shell, checkArgs(shell, commandPathScript(shell), [command], false), {
      timeout: AGENT_SETTINGS__COMMAND_PATH_TIMEOUT_MS,
    });
    return result.code === 0 ? parseCommandPath(result.stdout) : null;
  } catch {
    return null;
  }
}

export function parseCommandReals(stdout: string): string[] {
  return stdout
    .split("\n")
    .filter((line) => line.startsWith("HERDRAMR:"))
    .map((line) => line.slice("HERDRAMR:".length).trim());
}

export async function commandPathsAndRealsOf(
  commands: readonly string[],
  shell: string,
): Promise<({ path: string; real: string } | null)[]> {
  try {
    const result = await exec(shell, checkArgs(shell, commandPathsScript(shell), commands), {
      timeout: AGENT_SETTINGS__COMMAND_PATH_TIMEOUT_MS,
    });
    if (result.code !== 0) return commands.map(() => null);
    const paths = parseCommandPaths(result.stdout, commands.length);
    const reals = parseCommandReals(result.stdout);
    return paths.map((path, index) => (path === null ? null : { path, real: reals[index] ?? "" }));
  } catch {
    return commands.map(() => null);
  }
}

export async function commandPathsOf(
  commands: readonly string[],
  shell: string,
): Promise<(string | null)[]> {
  try {
    const result = await exec(shell, checkArgs(shell, commandPathsScript(shell), commands), {
      timeout: AGENT_SETTINGS__COMMAND_PATH_TIMEOUT_MS,
    });
    if (result.code !== 0) return commands.map(() => null);
    return parseCommandPaths(result.stdout, commands.length);
  } catch {
    return commands.map(() => null);
  }
}

export async function realPathOf(path: string | null | undefined): Promise<string | null> {
  if (!path?.startsWith("/")) return null;
  const result = await exec("realpath", [path], { timeout: AGENT_SETTINGS__REAL_PATH_TIMEOUT_MS });
  return result.code === 0 ? parseCommandPath(result.stdout) : null;
}

let npmRootCache: { npm: string; root: string | null; at: number } | null = null;

type NpmRootCachePolicy = "default" | "bypass";

async function globalNpmRoot(npm: string, cache: NpmRootCachePolicy): Promise<string | null> {
  const now = Date.now();
  if (
    cache === "default" &&
    npmRootCache?.npm === npm &&
    now - npmRootCache.at < AGENT_SETTINGS__NPM_ROOT_CACHE_MS
  )
    return npmRootCache.root;
  const result = await exec(npm, ["root", "-g"], {
    timeout: AGENT_SETTINGS__NPM_ROOT_TIMEOUT_MS,
  }).catch(() => null);
  const root = result?.code === 0 ? result.stdout.trim() : null;
  if (cache === "default") npmRootCache = { npm, root, at: now };
  return root;
}

type NpmRow = { key: string; run: readonly string[]; defaultCmd?: readonly string[] | null };

function executableOf(row: NpmRow, programsText: string | null | undefined): string {
  const override = readRunOverride(programsText, row.key);
  if ("error" in override) throw new Error(override.error);
  return (override.run ?? row.defaultCmd ?? row.run)[0];
}

export async function npmInstallStatus(
  row: NpmRow,
  shell: string,
  programsText: string | null | undefined,
  { npmRootCache: cachePolicy = "default" }: { npmRootCache?: NpmRootCachePolicy } = {},
): Promise<NpmStatus> {
  const method = installMethodFor(row.key);
  if (!method) return { method: null, managed: false };
  const executable = executableOf(row, programsText);
  const [executablePath, npmPath] = await commandPathsAndRealsOf([executable, "npm"], shell);
  if (!executablePath?.path) return { method, path: null, managed: false };
  const path = executablePath.path;
  const npm = npmPath?.path;
  if (!npm) return { method, path, managed: false };
  const [real, root] = await Promise.all([
    executablePath.real || realPathOf(path),
    realPathOf(await globalNpmRoot(npm, cachePolicy)),
  ]);
  const managed = npmManaged(path, real, root, method.package);
  if (managed && root && real) return { method, path, npm, root, real, managed: true };
  return { method, path, npm, root, real, managed: false };
}
