import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import ResourceManagerButton from "@/app/components/footer/resource-manager/ResourceManagerButton.herdr";
import {
  RESOURCE_MANAGER__CONFIRM_END_BUTTON_ID,
  RESOURCE_MANAGER__KILL_NON_AGENTS_ITEM_ID,
} from "@/settings/definitions/ui-ids/resource-manager-ids";
import { handler, resetHost, treeOf, world } from "@/test/app/components/footer/status-bar/host";

const host = vi.hoisted(() => ({ confirmClosed: false }));

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const stub = await import("@/test/app/components/footer/status-bar/host");
  return stub.gpuiKit();
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const stub = await import("@/test/app/components/footer/status-bar/host");
  return stub.gpuiBase();
});
vi.mock("@/test/stubs/herdr.ts", async () => {
  const stub = await import("@/test/app/components/footer/status-bar/host");
  const api = stub.herdr();
  return {
    ...api,
    agents: () => [{ pane: "pane-agent", space: "space" }],
    closeOverlay: (id: string) => {
      host.confirmClosed ||= id === "confirm-overlay";
      return api.closeOverlay(id);
    },
    terminals: () =>
      stub.world.panes.map((pane, index) => ({
        address: pane.terminal,
        pid: 100 + index,
        labels: { "herdr.tab": pane.tab, "herdr.space": "space" },
      })),
  };
});

const pane = (name: string) => ({
  pane: `pane-${name}`,
  terminal: `term-${name}`,
  tab: "tab",
  name,
});

test("Kill all terminals (except agents) closes the shell pane and keeps the agent pane", async () => {
  const whileMounted = <T>(value: T) =>
    host.confirmClosed ? new Promise<T>(() => {}) : Promise.resolve(value);
  resetHost({
    panes: [pane("shell"), pane("agent")],
    spaces: [{ id: "space", folder: "/repo", tabs: [{ id: "tab" }] }],
    shared: { "projects.catalog.v1": [{ folder: "/repo", machine: null }] },
    exec: () => whileMounted({ code: 0, stdout: "", stderr: "" }),
  });
  const render = (route: string, overlay: string) => {
    world.props = { route, overlay };
    treeOf(new ResourceManagerButton().render());
  };

  render("actions-menu", "menu-overlay");
  handler("on_click", RESOURCE_MANAGER__KILL_NON_AGENTS_ITEM_ID)?.({}, { notify() {} } as never);
  assert.deepEqual(
    world.runs
      .filter(([command]) => command === "openOverlay")
      .map(([, spec]) => (spec?.props as { route?: string }).route),
    ["action-confirm"],
  );
  render("action-confirm", "confirm-overlay");
  handler("on_click", RESOURCE_MANAGER__CONFIRM_END_BUTTON_ID)?.({}, { notify() {} } as never);

  await vi.waitFor(() => assert.ok(host.confirmClosed));
  assert.deepEqual(
    world.runs.filter(([command]) => command === "pane.close"),
    [["pane.close", { pane: "pane-shell" }]],
  );
});
