import assert from "node:assert/strict";

type PiHost = { registerProvider: (name: string, config: unknown) => void };

const PI_ENV = {
  HERDR_PI_PROVIDER_ID: "omlx",
  HERDR_PI_BASE_URL: "https://models.example/v1",
  HERDR_PI_MODELS: '["herdr/model-a"]',
  HERDR_PI_MODEL_INFO: '{"herdr/model-a":{"contextWindow":32768,"maxTokens":8192}}',
  MODEL_PROVIDER_API_KEY: "test-key",
};

const PI_CONTRACT = [
  [
    "omlx",
    {
      baseUrl: "https://models.example/v1",
      api: "openai-completions",
      apiKey: "test-key",
      models: [
        {
          id: "herdr/model-a",
          name: "herdr/model-a",
          reasoning: false,
          input: ["text"],
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
          contextWindow: 32768,
          maxTokens: 8192,
        },
      ],
    },
  ],
];

export function runPiProviderContract(provider: (host: PiHost) => void): unknown[][] {
  const previous = Object.fromEntries(Object.keys(PI_ENV).map((key) => [key, process.env[key]]));
  Object.assign(process.env, PI_ENV);
  const providers: unknown[][] = [];
  try {
    provider({ registerProvider: (...args) => providers.push(args) });
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  assert.deepEqual(providers, PI_CONTRACT, "Pi provider output contract");
  return providers;
}
