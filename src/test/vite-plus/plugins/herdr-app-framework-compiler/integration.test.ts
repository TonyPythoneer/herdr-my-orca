import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls } from "@/test/stubs/gpui-recording";
import herdrAppFrameworkCompiler from "@/vite-plus/plugins/herdr-app-framework-compiler/index";
import Label from "./fixtures/Label.herdr";

const root = fileURLToPath(new URL("../../../../..", import.meta.url));
const plugin = herdrAppFrameworkCompiler({ root, profile: "production" });

type TransformResult = { code: string } | string | null | undefined;

async function transformCode(code: string, id: string): Promise<string> {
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
  if (result === null || result === undefined) {
    return "";
  }
  return typeof result === "string" ? result : result.code;
}

test.each([
  {
    name: "ignores non-herdr ids",
    code: "export const x = 1;",
    id: "src/app/a.tsx",
    expectedFragment: "",
    expectedNull: true,
  },
  {
    name: "compiles the fixture",
    code: readFileSync(fileURLToPath(new URL("./fixtures/Label.herdr", import.meta.url)), "utf8"),
    id: "src/test/vite-plus/plugins/herdr-app-framework-compiler/fixtures/Label.herdr",
    expectedFragment: "export default function Label(props)",
    expectedNull: false,
  },
])("$name", async ({ code, id, expectedFragment, expectedNull }) => {
  const output = await transformCode(code, id);
  if (expectedNull) {
    expect(output).toBe("");
  } else {
    expect(output).toContain(expectedFragment);
  }
});

test("imports a .herdr module in Vitest", () => {
  setAgentConfigRuntime({ key: "integration", argv: [] });
  try {
    const tree = Label({ label: "hi" }) as never;
    const texts = calls(tree, "child").flat();
    expect(texts).toContain("hi");
  } finally {
    clearAgentConfigRuntime();
  }
});
