import assert from "node:assert/strict";
import { parseSync } from "vite-plus";
import { Rolldown } from "vite-plus/pack";
import { test } from "vite-plus/test";
import {
  currentTrace,
  getObservationRecording,
  observeStorageOperation,
  observeUserAction,
} from "@/vite-plus/inject/observability/recorder";
import { createDevtoolsInstrumentationPlugin } from "@/vite-plus/config/instrumentation";
import { TELEMETRY_POINTS } from "@/vite-plus/config/telemetry-points";

const FIXTURES = [
  {
    module: "src/app/stores/workspace/persistence.ts",
    point: {
      module: "src/app/stores/workspace/persistence.ts",
      export: "writeOptions",
      kind: "store.action",
    },
    source: "export function writeOptions(patch) { return patch; }",
    marker: "observeStoreAction",
    target: "src/app/stores/workspace/persistence.ts#writeOptions",
  },
  {
    module: "src/app/storage/disk/agent-settings.ts",
    point: {
      module: "src/app/storage/disk/agent-settings.ts",
      export: "readSettingsText",
      kind: "storage.read",
    },
    source:
      "export const readSettingsText = (path) => { return Promise.resolve(path); }; export const writeSettingsText = (path, text) => { return Promise.resolve(text); };",
    marker: '"storage.read"',
    target: "src/app/storage/disk/agent-settings.ts#readSettingsText",
  },
  {
    module: "src/app/storage/disk/agent-settings.ts",
    point: {
      module: "src/app/storage/disk/agent-settings.ts",
      export: "writeSettingsText",
      kind: "storage.write",
    },
    source:
      "export const readSettingsText = (path) => { return Promise.resolve(path); }; export const writeSettingsText = (path, text) => { return Promise.resolve(text); };",
    marker: '"storage.write"',
    target: "src/app/storage/disk/agent-settings.ts#writeSettingsText",
  },
  {
    module: "src/app/pages/agent-settings/AgentSettings.herdr",
    point: {
      module: "src/app/pages/agent-settings/AgentSettings.herdr",
      method: "AgentSettings#toggleEnabled",
      kind: "user.action",
    },
    source:
      "export default class AgentSettings { toggleEnabled(cx) { cx.spawn(async (taskCx) => { await taskCx.readSettingsText(); await taskCx.writeSettingsText(); }); } }",
    marker: "observeUserAction",
    target: "src/app/pages/agent-settings/AgentSettings.herdr#toggleEnabled",
  },
] as const;

function transform(profile: "production" | "profiling" | "debug", module: string, source: string) {
  const id = `/repo/${module}`;
  const { program, errors } = parseSync(id, source);
  assert.deepEqual(errors, []);
  const magicString = new Rolldown.RolldownMagicString(source);
  const plugin = createDevtoolsInstrumentationPlugin("/repo", profile);
  const result = plugin.transform.handler.call(
    {
      parse: () => program,
      error: (message: string): never => {
        throw new Error(message);
      },
    },
    source,
    id,
    { ast: program, magicString },
  );
  return result ? magicString.toString() : source;
}

test("declares only the four existing telemetry points", () => {
  assert.deepEqual(
    TELEMETRY_POINTS,
    FIXTURES.map(({ point }) => point),
  );
});

test.each(FIXTURES)(
  "injects $marker from its declaration",
  ({ module, source, marker, target }) => {
    assert.equal(transform("production", module, source), source);
    for (const profile of ["profiling", "debug"] as const) {
      const output = transform(profile, module, source);
      assert.ok(output.includes(marker), `${profile} is missing ${marker}`);
      assert.ok(output.includes(target), `${profile} is missing ${target}`);
      assert.ok(output.includes("@/vite-plus/inject/observability/recorder"));
    }
  },
);

test("injects await tracing only into debug user actions", () => {
  const point = FIXTURES[3];
  const profiling = transform("profiling", point.module, point.source);
  const debug = transform("debug", point.module, point.source);
  assert.equal(profiling.includes("observeAwait"), false);
  assert.match(debug, /await __orcaObserveAwait\(/);
});

test("the generated action carries one trace through awaited storage operations", async () => {
  const source = [
    "export default class AgentSettings {",
    "  toggleEnabled(cx) {",
    "    cx.spawn(async (taskCx) => {",
    "      const latest = await taskCx.readSettingsText();",
    "      await taskCx.writeSettingsText(latest);",
    "    });",
    "  }",
    "}",
  ].join("\n");
  const output = transform("debug", "src/app/pages/agent-settings/AgentSettings.herdr", source);
  const recorder = await import("@/vite-plus/inject/observability/recorder");
  const helpers = new Map<string, unknown>([
    ["observeUserAction", observeUserAction],
    ["observeStorageOperation", observeStorageOperation],
    ["currentTrace", currentTrace],
    ["observeAwait", recorder.observeAwait],
    ["observeTaskSpawn", recorder.observeTaskSpawn],
    ["observeTaskCallback", recorder.observeTaskCallback],
  ]);
  const imports = [...output.matchAll(/import \{ ([^}]+) \} from "([^"]+)";/g)];
  const argumentsForImports: unknown[] = [];
  const parameters: string[] = [];
  for (const [, bindings = "", module = ""] of imports) {
    for (const binding of bindings.split(", ")) {
      const [imported = "", local = imported] = binding.split(" as ");
      parameters.push(local);
      argumentsForImports.push(helpers.get(imported));
      assert.notEqual(
        helpers.get(imported),
        undefined,
        `missing helper ${imported} from ${module}`,
      );
    }
  }
  const executable = output
    .replace(/^import[^\n]+\n/gm, "")
    .replace("export default class", "class");
  const AgentSettings = new Function(...parameters, `${executable}\nreturn AgentSettings;`)(
    ...argumentsForImports,
  ) as new () => { toggleEnabled(cx: unknown): void };
  const eventsBefore = getObservationRecording().events.length;
  const storageCalls: string[] = [];
  let task: Promise<void> | undefined;
  const cx = {
    spawn: (callback: (taskCx: object) => Promise<void>) => {
      task = callback({
        notify: () => undefined,
        readSettingsText: () =>
          observeStorageOperation("storage.read", "read", () => {
            storageCalls.push("read");
            return Promise.resolve("latest");
          }),
        writeSettingsText: (value: string) =>
          observeStorageOperation("storage.write", "write", () => {
            storageCalls.push(value);
            return Promise.resolve(null);
          }),
      });
      return task;
    },
  };
  const instance = new AgentSettings();
  const traceBefore = currentTrace();
  instance.toggleEnabled(cx);
  await task;
  const events = getObservationRecording().events.slice(eventsBefore);
  const actionEvents = events.filter((event) =>
    ["user.action", "storage.read", "storage.write"].includes(event.kind),
  );
  assert.deepEqual(
    actionEvents.map((event) => event.kind),
    ["user.action", "storage.read", "storage.write"],
  );
  assert.ok(actionEvents.every((event) => event.traceId === actionEvents[0]?.traceId));
  assert.ok(actionEvents[0]?.traceId);
  assert.deepEqual(storageCalls, ["read", "latest"]);
  assert.equal(currentTrace(), traceBefore);
});
