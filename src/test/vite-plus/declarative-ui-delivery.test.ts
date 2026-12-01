import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { expect, it } from "vite-plus/test";
import { writeAndVerifyDelivery } from "../../../src/vite-plus/tasks/deploy/pack-delivery.ts";

function tempDir(label: string): string {
  return mkdtempSync(join(tmpdir(), `declarative-ui-delivery-${label}-`));
}

function snapshot(dir: string): Map<string, string> {
  const files = new Map<string, string>();
  const walk = (current: string): void => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else
        files.set(
          relative(dir, path),
          `${(statSync(path).mode & 0o777).toString(8)} ${readFileSync(path, "utf8")}`,
        );
    }
  };
  walk(dir);
  return files;
}

it("keeps the prior verified delivery byte-for-byte when a new candidate fails verification", () => {
  const root = tempDir("root");
  const outputDir = tempDir("prior-dist");
  try {
    mkdirSync(join(root, "mods/demo"), { recursive: true });
    mkdirSync(join(root, "mods/orca-agent-settings"), { recursive: true });
    writeFileSync(join(root, "settings.json"), "{}");
    writeFileSync(join(root, "mods/demo/main.js"), "const candidate = true;\n");
    chmodSync(join(root, "mods/demo/main.js"), 0o755);
    writeFileSync(join(root, "mods/orca-agent-settings/mod.json"), "{}");

    mkdirSync(join(outputDir, "mods/demo"), { recursive: true });
    mkdirSync(join(outputDir, "mods/orca-agent-settings"), { recursive: true });
    writeFileSync(join(outputDir, "mods/demo/main.js"), "const prior = 'verified';\n");
    chmodSync(join(outputDir, "mods/demo/main.js"), 0o755);
    writeFileSync(join(outputDir, "mods/orca-agent-settings/mod.json"), "{}");
    const before = snapshot(outputDir);

    const typed = new Map([
      ["mods/demo/main.js", { source: "src/components/demo/main.ts", packId: "demo" }],
    ]);
    expect(() =>
      writeAndVerifyDelivery(["mods/demo/main.js", "mods/orca-agent-settings/mod.json"], typed, {
        rootDir: root,
        outputDir,
        distDir: join(root, "dist"),
        compile: () => Buffer.from("const broken = ;\n"),
        staticSources: new Map([
          ["mods/orca-agent-settings/mod.json", join(root, "mods/orca-agent-settings/mod.json")],
        ]),
      }),
    ).toThrow(/mods\/demo\/main\.js/);
    expect(snapshot(outputDir)).toEqual(before);
    expect(existsSync(`${outputDir}.staging`)).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outputDir, { recursive: true, force: true });
  }
});
