import { NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS } from "../../config/system-settings/new-tab-menu-policy.js";

type Exec = (
  command: string,
  args: string[],
  options?: { timeout?: number; on?: string },
) => Promise<{ code: number }>;

export function freebuffCheckArgs(): string[] {
  return ["-lic", "command -v -- freebuff >/dev/null 2>&1"];
}

export async function detectFreebuff(exec: Exec, machine: string | null = null): Promise<boolean> {
  try {
    const result = await exec("zsh", freebuffCheckArgs(), {
      timeout: NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS,
      ...(machine ? { on: machine } : {}),
    });
    return result.code === 0;
  } catch {
    return false;
  }
}
