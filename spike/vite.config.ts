import { defineConfig } from "vite-plus";
import { join } from "node:path";

const root = join(process.cwd(), "..");
const stubs = join(root, "test/stubs");

export default defineConfig({
  pack: {
    entry: {
      "orca-confirm-main": join(root, "src/mods/orca-confirm/main.ts"),
    },
    format: "esm",
    unbundle: true,
    fixedExtension: false,
    dts: false,
    minify: false,
    outDir: join(root, "spike/dist/typed"),
    clean: true,
  },
  resolve: {
    alias:
      process.env.SPIKE_HOST_STUBS !== "0"
        ? {
            "gpui-kit": join(stubs, "gpui-kit.ts"),
            "gpui-base": join(stubs, "gpui-base.ts"),
            herdr: join(stubs, "herdr.ts"),
          }
        : undefined,
  },
});
