import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { devtoolsMarkerPath } from "@/vite-plus/config/devtools-gate";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const PORT = 9910;

function removeMarker(): void {
  try {
    rmSync(devtoolsMarkerPath(root), { force: true });
  } catch {
    rmSync(devtoolsMarkerPath(root), { force: true });
  }
}

const marker = devtoolsMarkerPath(root);
mkdirSync(join(root, ".vite", "herdr-inspect"), { recursive: true });
writeFileSync(marker, JSON.stringify({ pid: process.pid, port: PORT, startedAt: Date.now() }));

const binary = join(root, "node_modules", ".bin", "vite-devtools");
const child = spawn(binary, ["--port", String(PORT), "--no-open"], {
  cwd: root,
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    removeMarker();
    child.kill(signal);
    process.exit(signal === "SIGINT" ? 130 : 143);
  });
}

child.on("exit", (code) => {
  removeMarker();
  process.exit(code ?? 0);
});
child.on("error", (error) => {
  console.error(error);
  removeMarker();
  process.exit(1);
});
