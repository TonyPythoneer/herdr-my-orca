export type TelemetryPoint =
  | {
      module: string;
      kind: "store.action" | "storage.read" | "storage.write";
      export: string;
    }
  | {
      module: string;
      kind: "user.action";
      method: `${string}#${string}`;
    };

export const TELEMETRY_POINTS = [
  {
    module: "src/app/stores/workspace/persistence.ts",
    export: "writeOptions",
    kind: "store.action",
  },
  {
    module: "src/app/storage/disk/agent-settings.ts",
    export: "readSettingsText",
    kind: "storage.read",
  },
  {
    module: "src/app/storage/disk/agent-settings.ts",
    export: "writeSettingsText",
    kind: "storage.write",
  },
  {
    module: "src/app/pages/agent-settings/AgentSettings.herdr",
    method: "AgentSettings#toggleEnabled",
    kind: "user.action",
  },
] as const satisfies readonly TelemetryPoint[];
