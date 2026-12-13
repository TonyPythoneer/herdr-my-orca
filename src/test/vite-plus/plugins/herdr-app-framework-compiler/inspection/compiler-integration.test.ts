import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import herdrAppFrameworkCompiler from "@/vite-plus/plugins/herdr-app-framework-compiler/index";
import { createInspectionSession } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/session";
import { lookupOriginal } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/source-map";
import type { EncodedMap } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";

const root = fileURLToPath(new URL("../../../../../..", import.meta.url));
const fixturePath =
  "src/test/vite-plus/plugins/herdr-app-framework-compiler/fixtures/inspection/Counter.herdr";
const fixtureCode = readFileSync(
  fileURLToPath(new URL("../fixtures/inspection/Counter.herdr", import.meta.url)),
  "utf8",
);

type TransformResult = { code: string; map: unknown } | string | null | undefined;

async function transformWith(
  plugin: ReturnType<typeof herdrAppFrameworkCompiler>,
  code: string,
  id: string,
): Promise<{ code: string; mapJson: string }> {
  const transform = plugin.transform as unknown as {
    handler: (code: string, id: string) => Promise<TransformResult>;
  };
  const result = await transform.handler.call(
    {
      error: (message: string): never => {
        throw new Error(message);
      },
    } as never,
    code,
    id,
  );
  if (result === null || result === undefined || typeof result === "string") {
    return { code: typeof result === "string" ? result : "", mapJson: "" };
  }
  return { code: result.code, mapJson: JSON.stringify(result.map) };
}

test("inspection session captures ast, transforms, timings and generated code", async () => {
  const session = createInspectionSession();
  const plugin = herdrAppFrameworkCompiler({ root, profile: "production", inspection: session });
  await transformWith(plugin, fixtureCode, fixturePath);
  const modules = session.modules();
  expect(modules).toHaveLength(1);
  const module = modules[0]!;
  expect(module.id).toBe(fixturePath);
  expect(module.ast?.kind).toBe("ROOT");
  const passes = [...new Set(module.transforms.map((record) => record.pass))];
  expect(passes).toContain("lower-template");
  expect(passes).toContain("native-jsx");
  const lowerOrder = module.transforms.find((record) => record.pass === "lower-template")!.order;
  const nativeOrder = module.transforms.find((record) => record.pass === "native-jsx")!.order;
  expect(nativeOrder).toBeGreaterThan(lowerOrder);
  expect(
    module.transforms.some((record) => record.op === "edit" && record.nodeId === undefined),
  ).toBe(true);
  expect(module.timings.map((timing) => timing.stage)).toEqual(["parse", "compile", "oxc"]);
  expect(module.timings.every((timing) => timing.ms >= 0)).toBe(true);
  expect(module.generated.code).toContain("child(");
  const generatedIndex = module.generated.code.indexOf("child(");
  const before = module.generated.code.slice(0, generatedIndex);
  const line = before.split("\n").length;
  const column = generatedIndex - (before.lastIndexOf("\n") + 1);
  const original = lookupOriginal(module.generated.map, line, column);
  expect(original?.source).toBe(fixturePath);
});

test("no-session transform is byte-identical to the inspected transform", async () => {
  const session = createInspectionSession();
  const inspected = herdrAppFrameworkCompiler({ root, profile: "production", inspection: session });
  const plain = herdrAppFrameworkCompiler({ root, profile: "production" });
  const withInspection = await transformWith(inspected, fixtureCode, fixturePath);
  const withoutInspection = await transformWith(plain, fixtureCode, fixturePath);
  expect(withoutInspection.code).toBe(withInspection.code);
  expect(withoutInspection.mapJson).toBe(withInspection.mapJson);
});

test("compile failure records a diagnostic with the module file and rethrows", async () => {
  const session = createInspectionSession();
  const plugin = herdrAppFrameworkCompiler({ root, profile: "production", inspection: session });
  const badPath =
    "src/test/vite-plus/plugins/herdr-app-framework-compiler/fixtures/inspection/Bad.herdr";
  const badCode = [
    '<script setup lang="ts">const props = defineProps<{ initial: number }>();</script>',
    "<template><unknown_el>{{ props.initial }}</unknown_el></template>",
  ].join("\n");
  await expect(transformWith(plugin, badCode, badPath)).rejects.toThrow();
  const diagnostics = session.allDiagnostics();
  expect(diagnostics).toHaveLength(1);
  expect(diagnostics[0]!.file).toBe(badPath);
  expect(diagnostics[0]!.message).toContain("unknown_el");
});

test("encoded map type is importable for generated lookups", () => {
  const map: EncodedMap = { version: 3, sources: [fixturePath], names: [], mappings: "" };
  expect(map.sources[0]).toBe(fixturePath);
});
