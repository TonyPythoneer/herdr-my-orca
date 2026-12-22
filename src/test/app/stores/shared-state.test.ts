import { afterEach, describe, expect, it, test, vi } from "vite-plus/test";
import { SHARED_STATES, defineState, sharedStateByKey } from "@/app/stores/shared-state";
import "@/app/stores/agent/sidebar-order";
import "@/app/stores/agents/agent-manager-state";
import "@/app/stores/files/file-explorer-state";
import "@/app/stores/usage/bottom-status-bar-state";
import { usageStatsFreebuffState } from "@/app/stores/usage/usage-stats-state";
import type { FreebuffLedger } from "@/app/models/usage-stats-freebuff";
import "@/app/stores/workspace/diff-target-state";
import "@/app/stores/workspace/floating-workspace-state";
import "@/app/stores/workspace/header-state";
import "@/app/stores/workspace/keep-awake-state";
import "@/app/stores/workspace/project-catalog";
import "@/app/stores/workspace/review-store";
import "@/app/stores/workspace/sidebar-projects-state";

type Host = {
  values: Map<string, unknown>;
  setCalls: Array<[string, unknown]>;
};

function installHost(): Host {
  const host: Host = { values: new Map(), setCalls: [] };
  vi.stubGlobal("__herdrShared", (key: string) => host.values.get(key));
  vi.stubGlobal("__herdrSetShared", (key: string, value: unknown) => {
    host.setCalls.push([key, value]);
    host.values.set(key, value);
  });
  return host;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const PERSISTED_KEYS = [
  "agent-manager.selected",
  "agent-manager.open-agent",
  "agent-manager.toggle-agent",
  "agent-manager.inventory",
  "agent-manager.providers",
  "agent-manager.model-seeds",
  "orca-agent-launch-options",
  "orca-new-tab-menu.bounds",
  "rail.order",
  "orca-files.filters",
  "orca-files.viewFile",
  "orca-files.openIn",
  "orca-bottom-status-bar.usage-display",
  "orca-bottom-status-bar.usage-density",
  "orca-bottom-status-bar.usage-visibility",
  "orca-bottom-status-bar.segment-visibility",
  "orca-bottom-status-bar.usage-detail-overlay",
  "orca-bottom-status-bar.usage-snapshot",
  "orca-bottom-status-bar.codex-reset-sync",
  "orca-bottom-status-bar.refresh-request",
  "orca-bottom-status-bar.skip-codex-reset-confirm",
  "orca-bottom-status-bar.usage-empty-dismissed",
  "orca-bottom-navigation.usage-stats-overlay",
  "orca-usage-stats.scope",
  "orca-usage-stats.rail",
  "orca-usage-stats.freebuff",
  "orca-diff.target",
  "orca-floating-workspace.state",
  "orca-floating-workspace.trigger-location-changed",
  "orca-floating-workspace.layout",
  "orca-header.drop",
  "orca-header.pane-drag",
  "orca-header.action",
  "left-sidebar.openPx",
  "right-sidebar.openPx",
  "panel.openPx",
  "left-sidebar.settingsPrior",
  "left-sidebar.settingsAnchor",
  "workspace.panels",
  "t3-focus",
  "orca-context-menu.submenu",
  "orca-bottom-keep-awake.mode-request",
  "orca-bottom-keep-awake.status",
  "pr.cache.v2",
  "pr.active.v1",
  "spaces.unread.v1",
  "orca-sidebar-projects.forget",
  "projects.git-scope.v1",
  "space.colors",
  "sidebar-projects.activity",
  "sidebar-projects.sectionCollapsed",
  "sidebar-projects.count",
  "sidebar-projects.allCollapsed",
];

describe("defineState", () => {
  it("returns init when the key is missing", () => {
    installHost();
    const state = defineState("test.missing", {
      init: () => ({ count: 0 }),
      parse: (raw) =>
        typeof raw === "object" && raw !== null ? (raw as { count: number }) : undefined,
    });
    expect(state.get()).toEqual({ count: 0 });
  });

  it("falls back to init on a corrupt value", () => {
    const host = installHost();
    host.values.set("test.corrupt", "not-an-object");
    const state = defineState("test.corrupt", {
      init: () => ({ count: 0 }),
      parse: (raw) =>
        typeof raw === "object" && raw !== null ? (raw as { count: number }) : undefined,
    });
    expect(state.get()).toEqual({ count: 0 });
  });

  it("writes through setShared with the same key", () => {
    const host = installHost();
    const state = defineState("test.write", {
      init: () => 0,
      parse: (raw) => (typeof raw === "number" ? raw : undefined),
    });
    state.set(42);
    expect(host.setCalls).toEqual([["test.write", 42]]);
    expect(sharedStateByKey("test.write")?.key).toBe("test.write");
  });

  it("migrates a legacy freebuff string and reads ledger objects", () => {
    const host = installHost();
    const ledger: FreebuffLedger = {
      version: 1,
      agent: "freebuff",
      exportedAt: 1,
      importSig: "manual-1",
      rows: [[1, "freebuff", "freebuff-day", 0, 0, 0, 10]],
    };
    host.values.set("orca-usage-stats.freebuff", JSON.stringify(ledger));
    expect(usageStatsFreebuffState.get()).toEqual(ledger);
    host.values.set("orca-usage-stats.freebuff", ledger);
    expect(usageStatsFreebuffState.get()).toEqual(ledger);
  });

  test.each(PERSISTED_KEYS)("keeps the persisted key %s", (key) => {
    expect(sharedStateByKey(key)?.key).toBe(key);
  });

  it("keeps every persisted key string", () => {
    const registered = SHARED_STATES.map((state) => state.key)
      .filter((key) => !key.startsWith("test."))
      .sort();
    expect(registered).toEqual([...PERSISTED_KEYS].sort());
  });
});
