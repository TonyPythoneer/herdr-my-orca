import { checking, exec, spaces } from "herdr";
import { detectDeepaiCode, detectFreebuff } from "@/app/apis/agents/freebuff";
import { readManagerSettings } from "@/app/services/agent/manager-config";
import { cachedAgentBar, rememberAgentBar } from "@/app/stores/agent/agent-bar-cache";
import { refreshAgentCatalog } from "@/app/stores/agent/catalog";
import { NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS } from "@/settings/system-settings/new-tab-menu-policy";

const warming = new Map<string, Promise<void>>();

export function resetNewTabMenuWarm(): void {
  warming.clear();
}

export function warmNewTabMenu(now = Date.now()): Promise<void> {
  const machine = spaces().find((space) => space.active)?.machine ?? null;
  const cached = cachedAgentBar(machine);
  if (cached && now - cached.at < NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS) return Promise.resolve();
  const key = JSON.stringify(machine);
  const running = warming.get(key);
  if (running) return running;
  const request = (async () => {
    const [catalog, manager, freebuff, deepaiCode] = await Promise.all([
      refreshAgentCatalog(machine),
      readManagerSettings(),
      checking() ? Promise.resolve(undefined) : detectFreebuff(exec, machine),
      checking() ? Promise.resolve(undefined) : detectDeepaiCode(exec, machine),
    ]);
    if (!catalog.agents) return;
    rememberAgentBar(machine, {
      agents: catalog.agents,
      disabled: machine ? [] : [...manager.disabled],
      herdrEnv: manager.herdrEnv,
      freebuff,
      deepaiCode,
    });
  })()
    .catch(() => undefined)
    .finally(() => {
      if (warming.get(key) === request) warming.delete(key);
    });
  warming.set(key, request);
  return request;
}
