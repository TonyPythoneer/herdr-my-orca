import { defineConfig } from "vite-plus";
import { join } from "node:path";

const root = join(process.cwd(), "..");
const stubs = join(root, "test/stubs");

// Complex mod: orca-agent-settings, representative entry provider-view.ts
// Imports: UI ID constants, shared helpers (theme-color, codex-provider),
// internal modules (parts), host modules (gpui-kit, gpui-base, herdr)
export default defineConfig({
  pack: {
    entry: {
      "orca-agent-settings-provider-view": join(
        root,
        "src/mods/orca-agent-settings/provider-view.ts",
      ),
    },
    format: "esm",
    unbundle: true,
    fixedExtension: false,
    dts: false,
    minify: false,
    outDir: join(root, "spike/dist/agent-settings"),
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
