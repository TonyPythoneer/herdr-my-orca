import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import { generateSfcTypes } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/generate-types";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";

const HOST = readFileSync("src/types/herdr/host.d.ts", "utf8");

describe("native tag registry", () => {
  test.each(Object.entries(NATIVE_TAGS).slice(7, 14))(
    "%s factory resolves for type generation",
    (tag, spec) => {
      expect(() => generateSfcTypes(HOST, { [tag]: spec })).not.toThrow();
    },
  );
});
