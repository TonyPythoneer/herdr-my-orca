import { spawnSync } from "node:child_process";
import { expect, it } from "vite-plus/test";
import { main as architectureMain } from "@/vite-plus/tasks/check/architecture-contract";
import { main as uiIdMain } from "@/vite-plus/tasks/check/ui-id-contract";
import { writeOrCheckHostTypes } from "@/vite-plus/tasks/check/herdr-types";
import release from "@/types/herdr/release.json";

const herdrBinary = process.env.HERDR_APP_BIN ?? "herdr-app";
const herdrProbe = spawnSync(herdrBinary, ["--version"], { encoding: "utf8", timeout: 10_000 });
const herdrInstalled =
  herdrProbe.status === 0 && String(herdrProbe.stdout).trim().endsWith(` ${release.version}`);

it("the checkout satisfies the architecture boundaries", () => {
  expect(architectureMain()).toBe(0);
});

it("the checkout satisfies the strict UI ID contract", () => {
  expect(uiIdMain(["--strict"])).toBe(0);
});

it.skipIf(!herdrInstalled)("the Herdr host declarations match the pinned release", () => {
  expect(() => writeOrCheckHostTypes("check", herdrBinary)).not.toThrow();
});
