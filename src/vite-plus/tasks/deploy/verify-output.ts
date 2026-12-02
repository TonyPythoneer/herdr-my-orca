import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { register } from "node:module";
import { dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "@babel/parser";
import { type BuildEntry, HOST_MODULES } from "./build-manifests.js";

type AstNode = {
  type?: string;
  source?: AstNode;
  value?: unknown;
  callee?: AstNode;
  arguments?: AstNode[];
  [key: string]: unknown;
};
type PiHost = { registerProvider: (name: string, config: unknown) => void };

const PI_ENV = {
  HERDR_PI_BASE_URL: "https://models.example/v1",
  HERDR_PI_MODELS: '["herdr/model-a"]',
  HERDR_PI_MODEL_INFO: '{"herdr/model-a":{"contextWindow":32768,"maxTokens":8192}}',
  HERDR_PROVIDER_API_KEY: "test-key",
};

const PI_CONTRACT = [
  [
    "herdr",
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

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const path = join(dir, item.name);
    return item.isDirectory() ? walk(path) : [path];
  });
}

function importSource(node: AstNode): AstNode | undefined {
  if (
    ["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration"].includes(
      String(node.type),
    )
  )
    return node.source;
  if (node.type === "CallExpression" && node.callee?.type === "Import") return node.arguments?.[0];
  return undefined;
}

function importSpecifiers(node: unknown, found: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((child) => importSpecifiers(child, found));
  else if (node && typeof node === "object") {
    const ast = node as AstNode;
    const source = importSource(ast);
    if (source?.type === "StringLiteral" && typeof source.value === "string")
      found.push(source.value);
    for (const [key, child] of Object.entries(ast))
      if (key !== "loc" && key !== "start" && key !== "end") importSpecifiers(child, found);
  }
  return found;
}

export function assertModLocalImports(candidate: string, entry: BuildEntry): void {
  const file = join(candidate, entry.output);
  const modDir = join(candidate, dirname(entry.output));
  const ast = parse(readFileSync(file, "utf8"), { sourceType: "module" });
  for (const specifier of importSpecifiers(ast.program)) {
    if (specifier.startsWith(".")) {
      const target = resolve(dirname(file), specifier);
      assert.ok(
        target.startsWith(`${modDir}${sep}`),
        `${entry.output} imports outside its mod: ${specifier}`,
      );
      assert.ok(existsSync(target), `${entry.output} imports a missing file: ${specifier}`);
    } else {
      assert.ok(
        HOST_MODULES.includes(specifier),
        `${entry.output} imports unsupported module: ${specifier}`,
      );
    }
  }
}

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

export async function verifyCandidate(
  candidate: string,
  entries: readonly BuildEntry[],
  installFiles: readonly string[],
): Promise<void> {
  assert.deepEqual(
    walk(candidate)
      .map((file) => relative(candidate, file).split(sep).join("/"))
      .sort(),
    [...installFiles].sort(),
    "candidate host inventory",
  );
  for (const entry of entries) assertModLocalImports(candidate, entry);

  register(new URL("../../../test/support/gpui-stub-loader.mjs", import.meta.url));
  for (const entry of entries) await import(pathToFileURL(join(candidate, entry.output)).href);
  const pi = entries.find(({ file }) => file === "pi-provider.js");
  assert.ok(pi, "missing Pi provider entry");
  const provider = (await import(pathToFileURL(join(candidate, pi.output)).href)).default;
  runPiProviderContract(provider);
}
