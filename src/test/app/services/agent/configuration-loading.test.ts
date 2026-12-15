import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import type { Context } from "@/test/stubs/gpui-kit";
import {
  loadAgentConfiguration,
  type ConfigurationLoadSteps,
} from "@/app/services/agent/configuration-loading";
import type { LoadedAgentConfiguration } from "@/app/services/agent/agent-configuration";

const model = { id: "m1", label: "Model One", efforts: [], fallbackEffort: "" };

function loaded(overrides: Partial<LoadedAgentConfiguration> = {}): LoadedAgentConfiguration {
  return {
    snapshot: "{}",
    all: {},
    saved: {},
    cached: undefined,
    cachedModels: undefined,
    ...overrides,
  };
}

function recordingSteps(overrides: Partial<ConfigurationLoadSteps> = {}) {
  const calls: string[] = [];
  const steps: ConfigurationLoadSteps = {
    read: async () => {
      calls.push("read");
      return { snapshot: "{}", litellmEnabled: true };
    },
    store: (stored) => {
      calls.push(`store:${stored.litellmEnabled}`);
    },
    parse: () => {
      calls.push("parse");
      return loaded();
    },
    applySaved: async () => {
      calls.push("applySaved");
    },
    markLoaded: () => {
      calls.push("markLoaded");
    },
    applyCachedModels: (models) => {
      calls.push(`applyCached:${models.length}`);
    },
    checkCatalog: async () => {
      calls.push("checkCatalog");
    },
    reportError: (error) => {
      calls.push(`error:${(error as Error).message}`);
    },
    ...overrides,
  };
  return { steps, calls };
}

function notifyCounter(): { cx: Context; count: () => number } {
  let notifications = 0;
  return {
    cx: { notify: () => void (notifications += 1) } as unknown as Context,
    count: () => notifications,
  };
}

it("applies stored choices and skips the CLI when the cached catalog is fresh", async () => {
  const { steps, calls } = recordingSteps({
    parse: () => {
      calls.push("parse");
      return loaded({ cached: { checkedAt: Date.now(), models: [model] }, cachedModels: [model] });
    },
  });
  const notify = notifyCounter();
  await loadAgentConfiguration(steps, notify.cx);
  assert.deepEqual(calls, [
    "read",
    "store:true",
    "parse",
    "applyCached:1",
    "applySaved",
    "markLoaded",
  ]);
  assert.equal(notify.count(), 1);
});

it("shows cached models before saved choices finish applying", async () => {
  let resolveRead: (value: { snapshot: string; litellmEnabled: boolean }) => void = () => {};
  let resolveSaved: () => void = () => {};
  const savedGate = new Promise<void>((resolve) => {
    resolveSaved = resolve;
  });
  const { steps, calls } = recordingSteps({
    read: () =>
      new Promise((resolve) => {
        calls.push("read");
        resolveRead = resolve;
      }),
    parse: () => {
      calls.push("parse");
      return loaded({ cached: { checkedAt: Date.now(), models: [model] }, cachedModels: [model] });
    },
    applySaved: async () => {
      calls.push("applySaved:start");
      await savedGate;
      calls.push("applySaved:end");
    },
  });
  const pending = loadAgentConfiguration(steps, notifyCounter().cx);
  resolveRead({ snapshot: "{}", litellmEnabled: true });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(calls, ["read", "store:true", "parse", "applyCached:1", "applySaved:start"]);
  resolveSaved();
  await pending;
  assert.deepEqual(calls, [
    "read",
    "store:true",
    "parse",
    "applyCached:1",
    "applySaved:start",
    "applySaved:end",
    "markLoaded",
  ]);
});

it("checks the CLI catalog with the loaded configuration when the cache is stale", async () => {
  const seen: LoadedAgentConfiguration[] = [];
  const { steps, calls } = recordingSteps({
    checkCatalog: async (_cx, loadedConfiguration) => {
      seen.push(loadedConfiguration);
      calls.push("checkCatalog");
    },
  });
  await loadAgentConfiguration(steps, notifyCounter().cx);
  assert.deepEqual(calls, [
    "read",
    "store:true",
    "parse",
    "checkCatalog",
    "applySaved",
    "markLoaded",
  ]);
  assert.equal(seen.length, 1);
});

it("reports a failed read without storing anything and still notifies", async () => {
  const { steps, calls } = recordingSteps({
    read: async () => {
      calls.push("read");
      throw new Error("offline");
    },
  });
  const notify = notifyCounter();
  await loadAgentConfiguration(steps, notify.cx);
  assert.deepEqual(calls, ["read", "error:offline"]);
  assert.equal(notify.count(), 1);
});

it("reports a failed catalog check after the saved choices are applied", async () => {
  const { steps, calls } = recordingSteps({
    checkCatalog: async () => {
      calls.push("checkCatalog");
      throw new Error("no models available");
    },
  });
  await loadAgentConfiguration(steps, notifyCounter().cx);
  assert.deepEqual(calls, [
    "read",
    "store:true",
    "parse",
    "checkCatalog",
    "applySaved",
    "markLoaded",
    "error:no models available",
  ]);
});
