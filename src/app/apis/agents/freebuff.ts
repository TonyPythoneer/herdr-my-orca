import { NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS } from "@/settings/system-settings/new-tab-menu-policy";

type Exec = (
  command: string,
  args: string[],
  options?: { timeout?: number; on?: string },
) => Promise<{ code: number }>;

export function freebuffCheckArgs(): string[] {
  return ["-lic", "command -v -- freebuff >/dev/null 2>&1"];
}

export function deepaiCodeCheckArgs(): string[] {
  return ["-lic", "command -v -- deepai-code >/dev/null 2>&1"];
}

export function detectFreebuff(exec: Exec, machine: string | null = null): Promise<boolean> {
  return detectCommand(exec, freebuffCheckArgs(), machine);
}

export function detectDeepaiCode(exec: Exec, machine: string | null = null): Promise<boolean> {
  return detectCommand(exec, deepaiCodeCheckArgs(), machine);
}

async function detectCommand(exec: Exec, args: string[], machine: string | null): Promise<boolean> {
  try {
    const result = await exec("zsh", args, {
      timeout: NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS,
      ...(machine ? { on: machine } : {}),
    });
    return result.code === 0;
  } catch {
    return false;
  }
}
