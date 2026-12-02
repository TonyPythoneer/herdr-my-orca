import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vite-plus/test";
import { deliverVerified } from "../../vite-plus/tasks/deploy/pack-delivery.ts";
import {
  candidateCheckSteps,
  runCandidateChecks,
  SOURCE_GATE_STEPS,
} from "../../vite-plus/tasks/deploy/deploy.ts";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));

const commandLine = ({ bin, args }: { bin: string; args: readonly string[] }) =>
  `${bin} ${args.join(" ")}`;

it("runs lint, logic tests and config validation in that order before pack", () => {
  const [lint, test, config] = SOURCE_GATE_STEPS.map(commandLine);
  expect(lint).toContain("pnpm exec vp lint --type-aware --type-check --max-warnings 0");
  expect(test).toContain("pnpm exec vp test run");
  expect(config).toBe("pnpm exec vp run check:config");
  expect(SOURCE_GATE_STEPS).toHaveLength(3);
});

it("audits the candidate directory, not the promoted dist", () => {
  expect(candidateCheckSteps("/candidate").map(commandLine)).toEqual([
    "pnpm exec vpx src/vite-plus/tasks/check/shared-assets.ts --root /candidate",
    "pnpm exec vpx src/vite-plus/tasks/diagnostics/titlebar-height.ts --root /candidate --check",
    "pnpm exec vp test run src/test/vite-plus/delivery-bundles.test.ts",
  ]);
  expect(candidateCheckSteps("/candidate")[2]?.env).toEqual({
    HERDR_DELIVERY_CANDIDATE: "/candidate",
  });
});

it("keeps the prior dist when a candidate check fails before promotion", async () => {
  const root = mkdtempSync(join(tmpdir(), "deploy-candidate-"));
  try {
    const paths = {
      typedDir: join(root, "typed"),
      candidateDir: join(root, "candidate"),
      outputDir: join(root, "dist"),
    };
    mkdirSync(join(paths.outputDir, "mods/demo"), { recursive: true });
    writeFileSync(join(paths.outputDir, "mods/demo/main.js"), "prior delivery\n");
    const inputs = {
      entries: [],
      assets: new Map<string, string>(),
      generated: new Map([["mods/demo/mod.json", Buffer.from("{}\n")]]),
    };
    await expect(
      deliverVerified(inputs, paths, async (candidate) => runCandidateChecks(candidate)),
    ).rejects.toThrow(/shared-assets\.ts/);
    expect(readFileSync(join(paths.outputDir, "mods/demo/main.js"), "utf8")).toBe(
      "prior delivery\n",
    );
    expect(existsSync(join(paths.outputDir, "mods/demo/mod.json"))).toBe(false);
    expect(existsSync(paths.candidateDir)).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("names only source and test files that exist", () => {
  const listed = SOURCE_GATE_STEPS.flatMap(({ args }) => args).filter((arg) =>
    /\.(?:ts|mts)$/.test(arg),
  );
  expect(listed.length).toBeGreaterThan(0);
  for (const path of listed) expect(existsSync(join(ROOT, path)), path).toBe(true);
});
