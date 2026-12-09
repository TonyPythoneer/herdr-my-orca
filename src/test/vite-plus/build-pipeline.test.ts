import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vite-plus/test";

const spawned: string[][] = [];
const results: Array<{ status: number; error?: { code?: string } }> = [];

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    rmSync: (
      target: Parameters<typeof actual.rmSync>[0],
      options?: Parameters<typeof actual.rmSync>[1],
    ) => {
      if (String(target).endsWith("/typed")) return;
      actual.rmSync(target, options);
    },
  };
});

vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:child_process")>();
  return {
    ...actual,
    spawnSync: (command: string, args: string[]) => {
      spawned.push([command, ...args]);
      return {
        stdio: undefined,
        pid: 0,
        output: [],
        stdout: "",
        stderr: "",
        signal: null,
        status: 0,
        ...results.shift(),
      } as never;
    },
  };
});

vi.mock("@/vite-plus/tasks/deploy/pack-delivery", () => ({
  deliverVerified: async (
    _spec: unknown,
    _paths: unknown,
    verify: (candidate: string, entries: unknown[], files: Map<string, unknown>) => Promise<void>,
  ) => {
    await verify(verificationCandidate, [], new Map());
    return ["/installed-file"];
  },
}));

vi.mock("@/vite-plus/tasks/deploy/verify-output", () => ({
  verifyCandidate: vi.fn(async () => undefined),
}));

vi.mock("@/vite-plus/tasks/deploy/verify-profile", () => ({
  verifyProfileArtifact: vi.fn(() => undefined),
}));

const verificationCandidate = mkdtempSync(join(tmpdir(), "build-candidate-"));
mkdirSync(join(verificationCandidate, "mods", "orca"), { recursive: true });
writeFileSync(join(verificationCandidate, "mods", "orca", "main.js"), "export default {};\n");

const { build } = await import("@/vite-plus/tasks/deploy/build");

afterEach(() => {
  spawned.length = 0;
  results.length = 0;
  vi.restoreAllMocks();
});

function queue(...outcomes: Array<{ status: number; error?: { code?: string } }>): void {
  results.push(...outcomes);
}

test("a debug build packs, verifies and quick-checks every mod", async () => {
  const logs: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((...args) => {
    logs.push(args.map(String).join(" "));
  });
  try {
    queue({ status: 0 }, { status: 0 });
    await build("debug");
  } finally {
    log.mockRestore();
  }
  expect(spawned[0]).toEqual(["pnpm", "exec", "vp", "pack"]);
  expect(spawned[1]?.[0]).toBe("herdr-app");
  expect(spawned[1]?.[2]).toMatch(/mods\/orca$/);
  expect(logs.at(-1)).toContain('"profile":"debug"');
  expect(logs.at(-1)).toContain('"installationFiles":1');
});

test("a missing herdr-app skips the quickjs check", async () => {
  const logs: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((...args) => {
    logs.push(args.map(String).join(" "));
  });
  try {
    queue({ status: 0 }, { status: 0, error: { code: "ENOENT" } });
    await build("debug");
  } finally {
    log.mockRestore();
  }
  expect(logs.some((line) => line.includes("quickjs-check: skipped"))).toBe(true);
});

test("a failing herdr-app check fails the build", async () => {
  queue({ status: 0 }, { status: 1 });
  await expect(build("debug")).rejects.toThrow(/herdr-app check failed/);
});

test("a failing pack step fails the build", async () => {
  queue({ status: 1 });
  await expect(build("production")).rejects.toThrow(/pnpm exec vp pack failed/);
});

test("an unexpected spawn error fails the build", async () => {
  queue({ status: 0 }, { status: 0, error: { code: "EACCES" } });
  await expect(build("debug")).rejects.toThrow();
});

test.afterAll(() => {
  rmSync(verificationCandidate, { recursive: true, force: true });
});
