import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { AGENT_CONFIG_WORLDS } from "@/test/support/agent-config-worlds";
import {
  AGENT_CONFIG_WORLD_GROUPS,
  agentConfigWorldOperations,
  installAgentConfigViewCleanup,
  KEY_EVENTS,
  OPEN_EXTRAS,
  OPEN_STATES,
  OPERATIONS,
  operated,
  openedWorld,
  settle,
  STYLE_OPERATIONS,
  viewOfLite,
  withAgentConfigRuntime,
} from "@/test/support/agent-config-view-harness";

installAgentConfigViewCleanup();

const WORLD_NAMES = AGENT_CONFIG_WORLD_GROUPS.flat();
const WORLD_OPERATIONS = agentConfigWorldOperations(WORLD_NAMES);

it.concurrent.each(WORLD_NAMES)(
  "%s renders every open state without duplicate IDs",
  async (world) => {
    await withAgentConfigRuntime(async () => {
      for (const open of OPEN_STATES) {
        const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
        harness.menu.open = open;
        for (const extra of OPEN_EXTRAS) {
          Object.assign(harness.menu, extra);
          viewOfLite(harness);
        }
      }
    });
  },
);

it.concurrent.each(WORLD_NAMES)("%s runs every rendered handler and key", async (world) => {
  await withAgentConfigRuntime(async () => {
    const rendered = await openedWorld(AGENT_CONFIG_WORLDS[world]);
    viewOfLite(rendered);
    const names = rendered.runtime.handlers.map(([name]) => name);
    assert.ok(names.length > 0);
    for (const [index, name] of names.entries()) {
      const events: Array<{ key?: string }> =
        name === "on_key_down" ? KEY_EVENTS.map((key) => ({ key })) : [{}];
      for (const event of events) {
        const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
        viewOfLite(harness);
        const handler = harness.runtime.handlers[index][1];
        await handler(...(name === "on_hover" ? [true, harness.cx] : [event, harness.cx]));
        await settle(harness);
      }
    }
  });
});

it.concurrent.each(WORLD_OPERATIONS)("%s completes the %s operation", async (world, operation) => {
  await withAgentConfigRuntime(async () => {
    const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
    if (STYLE_OPERATIONS.includes(operation) && !harness.menu.hasSource("claudeOutputStyles"))
      return;
    await OPERATIONS[operation](harness.menu, harness);
    await settle(harness);
  });
});

it.concurrent.each(WORLD_NAMES)("%s marks every changed editor dirty", async (world) => {
  await withAgentConfigRuntime(async () => {
    const { harness } = await operated(world, "editor change");
    for (const editor of Object.values(harness.menu.editors)) assert.equal(editor.dirty, true);
  });
});
