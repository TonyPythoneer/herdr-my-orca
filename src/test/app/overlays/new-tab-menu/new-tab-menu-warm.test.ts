import assert from "node:assert/strict";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { resetNewTabMenuWarm, warmNewTabMenu } from "@/app/overlays/new-tab-menu/new-tab-menu-warm";
import { NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS } from "@/settings/system-settings/new-tab-menu-policy";

const mocks = vi.hoisted(() => ({
  spaces: vi.fn(),
  checking: vi.fn(),
  refreshAgentCatalog: vi.fn(),
  readManagerSettings: vi.fn(),
  detectFreebuff: vi.fn(),
  cachedAgentBar: vi.fn(),
  rememberAgentBar: vi.fn(),
}));

vi.mock("herdr", () => ({
  spaces: mocks.spaces,
  checking: mocks.checking,
  exec: vi.fn(),
}));

vi.mock("@/app/stores/agent/catalog", () => ({
  refreshAgentCatalog: mocks.refreshAgentCatalog,
}));

vi.mock("@/app/services/agent/manager-config", () => ({
  readManagerSettings: mocks.readManagerSettings,
}));

vi.mock("@/app/apis/agents/freebuff", () => ({
  detectFreebuff: mocks.detectFreebuff,
  detectDeepaiCode: async () => false,
}));

vi.mock("@/app/stores/agent/agent-bar-cache", () => ({
  cachedAgentBar: mocks.cachedAgentBar,
  rememberAgentBar: mocks.rememberAgentBar,
}));

const agents = [{ key: "claude", name: "Claude", installed: true, run: ["claude"] }];
const now = 1_000_000;

beforeEach(() => {
  vi.clearAllMocks();
  resetNewTabMenuWarm();
  mocks.spaces.mockReturnValue([{ id: "s1", active: true, machine: null }]);
  mocks.checking.mockReturnValue(false);
  mocks.cachedAgentBar.mockReturnValue(null);
  mocks.refreshAgentCatalog.mockResolvedValue({ agents, failed: false });
  mocks.readManagerSettings.mockResolvedValue({ disabled: new Set(["codex"]), herdrEnv: true });
  mocks.detectFreebuff.mockResolvedValue(true);
});

test.each([
  {
    name: "fresh shared cache skips every probe",
    cached: { at: now - 1, agents, disabled: [], herdrEnv: true, freebuff: true },
    machine: null,
    refreshCalls: 0,
    remembered: null,
  },
  {
    name: "stale cache warms agents, disabled list, env and freebuff into shared cache",
    cached: {
      at: now - NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS,
      agents: [],
      disabled: [],
      herdrEnv: false,
      freebuff: undefined,
    },
    machine: null,
    refreshCalls: 1,
    remembered: {
      agents,
      disabled: ["codex"],
      herdrEnv: true,
      freebuff: true,
      deepaiCode: false,
    },
  },
  {
    name: "remote machine warms its own slot without the local disabled list",
    cached: null,
    machine: "remote-1",
    refreshCalls: 1,
    remembered: { agents, disabled: [], herdrEnv: true, freebuff: true, deepaiCode: false },
  },
])("$name", async ({ cached, machine, refreshCalls, remembered }) => {
  mocks.spaces.mockReturnValue([{ id: "s1", active: true, machine }]);
  mocks.cachedAgentBar.mockReturnValue(cached);
  await warmNewTabMenu(now);
  expect(mocks.refreshAgentCatalog).toHaveBeenCalledTimes(refreshCalls);
  if (refreshCalls) expect(mocks.refreshAgentCatalog).toHaveBeenCalledWith(machine);
  if (remembered) {
    expect(mocks.rememberAgentBar).toHaveBeenCalledTimes(1);
    expect(mocks.rememberAgentBar).toHaveBeenCalledWith(machine, remembered);
  } else {
    expect(mocks.rememberAgentBar).not.toHaveBeenCalled();
  }
});

test("concurrent hovers share one warm, and a later hover can warm again", async () => {
  let release: (value: { agents: typeof agents; failed: boolean }) => void = () => {};
  mocks.refreshAgentCatalog.mockReturnValue(
    new Promise((resolve) => {
      release = resolve;
    }),
  );
  const first = warmNewTabMenu(now);
  const second = warmNewTabMenu(now);
  expect(mocks.refreshAgentCatalog).toHaveBeenCalledTimes(1);
  release({ agents, failed: false });
  await Promise.all([first, second]);
  expect(mocks.rememberAgentBar).toHaveBeenCalledTimes(1);
  mocks.refreshAgentCatalog.mockResolvedValue({ agents, failed: false });
  await warmNewTabMenu(now);
  expect(mocks.refreshAgentCatalog).toHaveBeenCalledTimes(2);
});

test.each([
  {
    name: "catalog failure keeps the previous shared cache",
    catalog: { agents: null, failed: true },
  },
  {
    name: "probe rejection is swallowed and writes nothing",
    catalog: new Error("boom"),
  },
])("$name", async ({ catalog }) => {
  if (catalog instanceof Error) mocks.refreshAgentCatalog.mockRejectedValue(catalog);
  else mocks.refreshAgentCatalog.mockResolvedValue(catalog);
  await assert.doesNotReject(warmNewTabMenu(now));
  expect(mocks.rememberAgentBar).not.toHaveBeenCalled();
});

test("checking mode warms without the freebuff exec probe", async () => {
  mocks.checking.mockReturnValue(true);
  await warmNewTabMenu(now);
  expect(mocks.detectFreebuff).not.toHaveBeenCalled();
  expect(mocks.rememberAgentBar).toHaveBeenCalledWith(null, {
    agents,
    disabled: ["codex"],
    herdrEnv: true,
    freebuff: undefined,
  });
});
