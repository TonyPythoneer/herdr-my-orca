import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { SPECS, type AgentSpec } from "@/app/services/agent/agent-launch";
import {
  catalogModelsEqual,
  discoverModelCatalog,
  fetchAgentCLIModels,
  modelListErrorMessage,
  type CatalogModel,
} from "@/app/stores/provider/model-catalog";
import {
  MODEL_CATALOG__EMPTY_RETRY_BASE_MS,
  MODEL_CATALOG__EMPTY_MAX_RETRIES,
} from "@/settings/system-settings/agent-launch-policy";

const env = vi.hoisted(() => ({
  version: null as string | null,
  modelsQueue: [] as Array<string | Error>,
  modelCalls: 0,
}));

vi.mock("@/test/stubs/herdr.ts", () => ({
  exec: async (_command: string, args: string[]) => {
    if (String(args[1] ?? "").includes("--version")) {
      if (env.version === null) throw new Error("not installed");
      return { code: 0, stdout: env.version, stderr: "" };
    }
    env.modelCalls += 1;
    const next = env.modelsQueue.shift();
    if (next instanceof Error) throw next;
    return { code: 0, stdout: next ?? "", stderr: "" };
  },
}));

beforeEach(() => {
  env.version = null;
  env.modelsQueue = [];
  env.modelCalls = 0;
});

const spec = { command: "agent" } as AgentSpec;
const model = { id: "a", label: "a", efforts: [], fallbackEffort: "" };

test("discoverModelCatalog rejects an empty model list", async () => {
  await assert.rejects(
    () => discoverModelCatalog(spec, "1.0", async () => []),
    /no models available/,
  );
});

test("discoverModelCatalog keeps the fallback version when the probe fails", async () => {
  const found = await discoverModelCatalog(spec, "1.0", async () => [model]);
  assert.deepEqual(found, { version: "1.0", models: [model] });
});

test("discoverModelCatalog prefers the probed version", async () => {
  env.version = "agent 2.3.4\n";
  const found = await discoverModelCatalog(spec, "1.0", async () => [model]);
  assert.equal(found.version, "agent 2.3.4");
});

test.each([
  {
    name: "identical lists including effort order",
    current: [
      {
        id: "a",
        label: "A",
        efforts: ["low", "high"],
        fallbackEffort: "high",
        fast: true,
        group: "free",
        free: true,
      },
    ] as CatalogModel[],
    next: [
      {
        id: "a",
        label: "A",
        efforts: ["low", "high"],
        fallbackEffort: "high",
        fast: true,
        group: "free",
        free: true,
      },
    ] as CatalogModel[],
    expected: true,
  },
  {
    name: "both empty lists",
    current: [] as CatalogModel[],
    next: [] as CatalogModel[],
    expected: true,
  },
  {
    name: "differing label",
    current: [{ id: "a", label: "A", efforts: [], fallbackEffort: "" }] as CatalogModel[],
    next: [{ id: "a", label: "B", efforts: [], fallbackEffort: "" }] as CatalogModel[],
    expected: false,
  },
  {
    name: "differing effort order",
    current: [
      { id: "a", label: "A", efforts: ["low", "high"], fallbackEffort: "high" },
    ] as CatalogModel[],
    next: [
      { id: "a", label: "A", efforts: ["high", "low"], fallbackEffort: "high" },
    ] as CatalogModel[],
    expected: false,
  },
  {
    name: "differing group",
    current: [
      { id: "a", label: "A", efforts: [], fallbackEffort: "", group: "free" },
    ] as CatalogModel[],
    next: [
      { id: "a", label: "A", efforts: [], fallbackEffort: "", group: "paid" },
    ] as CatalogModel[],
    expected: false,
  },
  {
    name: "differing free flag",
    current: [
      { id: "a", label: "A", efforts: [], fallbackEffort: "", free: true },
    ] as CatalogModel[],
    next: [{ id: "a", label: "A", efforts: [], fallbackEffort: "" }] as CatalogModel[],
    expected: false,
  },
  {
    name: "differing fast flag",
    current: [
      { id: "a", label: "A", efforts: [], fallbackEffort: "", fast: true },
    ] as CatalogModel[],
    next: [{ id: "a", label: "A", efforts: [], fallbackEffort: "" }] as CatalogModel[],
    expected: false,
  },
  {
    name: "different model order",
    current: [
      { id: "a", label: "A", efforts: [], fallbackEffort: "" },
      { id: "b", label: "B", efforts: [], fallbackEffort: "" },
    ] as CatalogModel[],
    next: [
      { id: "b", label: "B", efforts: [], fallbackEffort: "" },
      { id: "a", label: "A", efforts: [], fallbackEffort: "" },
    ] as CatalogModel[],
    expected: false,
  },
  {
    name: "null current models",
    current: null as CatalogModel[] | null,
    next: [{ id: "a", label: "A", efforts: [], fallbackEffort: "" }] as CatalogModel[],
    expected: false,
  },
  {
    name: "different lengths",
    current: [{ id: "a", label: "A", efforts: [], fallbackEffort: "" }] as CatalogModel[],
    next: [] as CatalogModel[],
    expected: false,
  },
])("catalogModelsEqual: $name", ({ current, next, expected }) => {
  assert.equal(catalogModelsEqual(current, next), expected);
});

test("catalogModelsEqual treats two missing catalogs as equal", () => {
  assert.equal(catalogModelsEqual(null, undefined), true);
  assert.equal(catalogModelsEqual(undefined, undefined), true);
});

test("model list failures name the cause", () => {
  assert.equal(modelListErrorMessage(new Error("offline")), "Could not list models: offline");
});

const EMPTY_CATALOG = JSON.stringify({ data: [] });
const ONE_MODEL = JSON.stringify({
  data: [
    {
      providerID: "opencode",
      modelID: "m1",
      name: "Model One",
      cost: [{ input: 0, output: 0 }],
      variants: [{ id: "high" }],
    },
  ],
});
const RETRY_DELAYS = Array.from(
  { length: MODEL_CATALOG__EMPTY_MAX_RETRIES },
  (_unused, attempt) => MODEL_CATALOG__EMPTY_RETRY_BASE_MS * 2 ** attempt,
);

test.each([
  {
    name: "a model on the first try needs no retry",
    queue: [ONE_MODEL] as Array<string | Error>,
    expectedIds: ["opencode/m1"],
    expectedDelays: [] as number[],
    expectedError: null as string | null,
  },
  {
    name: "an empty catalog is retried until models appear",
    queue: [EMPTY_CATALOG, ONE_MODEL] as Array<string | Error>,
    expectedIds: ["opencode/m1"],
    expectedDelays: RETRY_DELAYS.slice(0, 1),
    expectedError: null,
  },
  {
    name: "a catalog that stays empty is returned after the retries run out",
    queue: [EMPTY_CATALOG, EMPTY_CATALOG, EMPTY_CATALOG, ONE_MODEL] as Array<string | Error>,
    expectedIds: [] as string[],
    expectedDelays: RETRY_DELAYS,
    expectedError: null,
  },
  {
    name: "a failed listing is not retried",
    queue: [new Error("offline"), ONE_MODEL] as Array<string | Error>,
    expectedIds: [] as string[],
    expectedDelays: [] as number[],
    expectedError: "offline",
  },
])("fetchAgentCLIModels: $name", async ({ queue, expectedIds, expectedDelays, expectedError }) => {
  env.modelsQueue = [...queue];
  const delays: number[] = [];
  const sleep = async (ms: number): Promise<void> => {
    delays.push(ms);
  };

  if (expectedError === null) {
    const models = await fetchAgentCLIModels(SPECS.opencode, sleep);
    assert.deepEqual(
      models.map((entry) => entry.id),
      expectedIds,
    );
  } else {
    await assert.rejects(
      () => fetchAgentCLIModels(SPECS.opencode, sleep),
      new RegExp(expectedError),
    );
  }
  assert.equal(env.modelCalls, expectedDelays.length + 1);
  assert.deepEqual(delays, expectedDelays);
});

test("deepai-code reports an unreadable models file instead of a Default-only list", async () => {
  env.modelsQueue = [new Error("no such file")];
  await assert.rejects(() => fetchAgentCLIModels(SPECS["deepai-code"]), /no such file/);
});

test("deepai-code treats an empty read as an error", async () => {
  env.modelsQueue = [""];
  await assert.rejects(() => fetchAgentCLIModels(SPECS["deepai-code"]));
});
