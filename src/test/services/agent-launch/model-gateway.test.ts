import assert from "node:assert/strict";
import { afterEach, it } from "vite-plus/test";
import {
  applyGatewayRoute,
  prepareGatewayRoute,
} from "../../../../src/services/agent-launch/model-gateway.ts";

type Exec = (
  command: string,
  args: string[],
) => Promise<{ code: number; stdout: string; stderr: string }>;
type Globals = typeof globalThis & {
  __herdrExec?: Exec;
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string) => Promise<null>;
};
const globals = globalThis as Globals;
const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
const SETTINGS =
  '{"enabled":true,"mode":"remote","host":"https://gateway.example","apiKey":"sk-test"}';
const record = {
  host: "https://provider.example",
  models: ["provider-model", "other-model"],
} as const;

function host(curl: { code: number; stdout?: string }, settings: string | null): void {
  globals.__herdrReadTextFile = async (path) =>
    path === "/home/model-gateway.json" ? settings : null;
  globals.__herdrWriteTextFile = async () => null;
  globals.__herdrExec = async (command) => {
    if (command === "mktemp") return ok("/home/.litellm-check.1\n");
    if (command === "curl") return { code: curl.code, stdout: curl.stdout ?? "", stderr: "" };
    return ok();
  };
}

afterEach(() => {
  delete globals.__herdrExec;
  delete globals.__herdrReadTextFile;
  delete globals.__herdrWriteTextFile;
});

it("a disabled gateway keeps the provider route direct", async () => {
  host({ code: 0 }, '{"enabled":false,"mode":"quickstart"}');
  assert.deepEqual(await prepareGatewayRoute("codex", "provider-model", record), {
    route: { direct: true },
  });
});

it("a model outside the provider catalog is refused before any gateway call", async () => {
  host({ code: 0 }, SETTINGS);
  assert.deepEqual(await prepareGatewayRoute("codex", "missing", record), {
    error: "Selected model is not in the saved provider catalog.",
  });
});

it("an enabled gateway returns the route with each catalog model mapped to itself", async () => {
  host({ code: 0, stdout: '{"data":[{"id":"provider-model"}]}\n200' }, SETTINGS);
  const result = await prepareGatewayRoute("codex", "provider-model", record);
  assert.deepEqual(result, {
    route: {
      host: "https://gateway.example/v1",
      configPath: "/home/litellm-gateway/credentials.json",
      id: "openai",
      model: "provider-model",
      aliases: { "provider-model": "provider-model" },
    },
  });
});

it("a failed gateway connection is reported, not launched", async () => {
  host({ code: 28 }, SETTINGS);
  assert.deepEqual(await prepareGatewayRoute("codex", "provider-model", record), {
    error: "Could not connect to LiteLLM. Check the host and network.",
  });
});

it("applying a gateway route swaps in the gateway host, config and aliased models", () => {
  const provider = {
    id: "omlx",
    host: "https://provider.example",
    models: ["provider-model"],
    modelInfo: {},
  };
  const applied = applyGatewayRoute(
    provider as never,
    { ...provider, modelInfo: { "provider-model": { context: 1 } } } as never,
    {
      host: "https://gateway.example/v1",
      configPath: "/home/litellm-gateway/credentials.json",
      id: "openai",
      model: "provider-model",
      aliases: { "provider-model": "provider-model" },
    },
    "provider-model",
  );
  assert.equal(applied.provider.host, "https://gateway.example/v1");
  assert.deepEqual(applied.provider.models, ["provider-model"]);
  assert.equal(applied.model, "provider-model");
});
