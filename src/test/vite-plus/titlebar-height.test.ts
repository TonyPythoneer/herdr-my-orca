import { APP_PREFIX } from "../../config/definitions/app.js";
import { it } from "vite-plus/test";
import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { staticConfigFiles } from "../../vite-plus/tasks/deploy/static-config.js";

const script = fileURLToPath(
  new URL("../../../src/vite-plus/tasks/diagnostics/titlebar-height.py", import.meta.url),
);

it("titlebar check repairs the repo layout and leaves live alone unless asked", () => {
  const dir = mkdtempSync(join(tmpdir(), `${APP_PREFIX}-titlebar-`));
  try {
    const home = join(dir, "home");
    mkdirSync(join(dir, "layouts"));
    mkdirSync(join(home, ".config/herdr-app/layouts"), { recursive: true });
    const source = String(staticConfigFiles().get(`layouts/${APP_PREFIX}.json`));
    const wrapped = JSON.stringify({
      id: "wrapper",
      type: "row",
      children: [JSON.parse(source)],
    });
    writeFileSync(join(dir, "layouts", `${APP_PREFIX}.json`), wrapped);
    writeFileSync(join(home, ".config/herdr-app/layouts", `${APP_PREFIX}.json`), wrapped);
    const liveBefore = wrapped;
    const run = (...args: string[]) =>
      spawnSync("python3", [script, "--root", dir, ...args], {
        env: { ...process.env, HOME: home },
      });
    assert.equal(run("--check").status, 1);
    assert.equal(run().status, 0);
    assert.equal(run("--check").status, 0);

    const fixed = JSON.parse(readFileSync(join(dir, `layouts/${APP_PREFIX}.json`), "utf8")) as {
      titlebar?: string;
      traffic_lights?: number[];
      children?: Array<{ id?: string }>;
    };
    assert.equal(fixed.titlebar, "none");
    assert.deepEqual(fixed.traffic_lights, [12, 8]);
    assert.equal(fixed.children?.[0]?.id, "root");

    assert.equal(
      readFileSync(join(home, `.config/herdr-app/layouts/${APP_PREFIX}.json`), "utf8"),
      liveBefore,
    );
    assert.equal(run("--write-live").status, 0);
    assert.equal(
      (
        JSON.parse(
          readFileSync(join(home, `.config/herdr-app/layouts/${APP_PREFIX}.json`), "utf8"),
        ) as {
          titlebar?: string;
        }
      ).titlebar,
      "none",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("titlebar check fails when the delivered layouts are absent", () => {
  const dir = mkdtempSync(join(tmpdir(), `${APP_PREFIX}-titlebar-missing-`));
  try {
    const result = spawnSync("python3", [script, "--root", dir, "--check"], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing .*layouts/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("titlebar check fails unless exactly one layout is delivered", () => {
  const dir = mkdtempSync(join(tmpdir(), `${APP_PREFIX}-titlebar-count-`));
  try {
    mkdirSync(join(dir, "layouts"));
    writeFileSync(join(dir, "layouts", "a.json"), "{}");
    writeFileSync(join(dir, "layouts", "b.json"), "{}");
    const result = spawnSync("python3", [script, "--root", dir, "--check"], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /expected exactly one layout in .* found 2/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("tab padding only covers traffic lights that overlap the tab bar", () => {
  const source = readFileSync(
    new URL(`../../../.vite/typed/mods/${APP_PREFIX}-header/main.js`, import.meta.url),
    "utf8",
  );
  const expression = source.match(
    /&& lights \? (Math\.max\(0, \(lights\[0\] \+ 64\).*?) : 0;/,
  )?.[1];
  assert.ok(expression);
  const padding = new Function("lights", "zoomOf", `return ${expression}`) as (
    lights: number[],
    zoomOf: () => number,
  ) => number;

  assert.equal(
    padding([12, 8], () => 1),
    76,
  );
  assert.equal(
    padding([12, 8], () => 2),
    38,
  );
});
