import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import { generateNativeJsxTypes } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/generate-types";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";

const HOST = readFileSync("src/types/herdr/host.d.ts", "utf8");

describe("native tag registry", () => {
  test.each(Object.entries(NATIVE_TAGS).slice(7, 14))(
    "%s factory resolves for type generation",
    (tag, spec) => {
      expect(() => generateNativeJsxTypes(HOST, { [tag]: spec })).not.toThrow();
    },
  );
});
