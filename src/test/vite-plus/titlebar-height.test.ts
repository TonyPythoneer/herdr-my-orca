import { APP_PREFIX } from "../../config/definitions/app.js";
import { it } from "vite-plus/test";
import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { staticConfigFiles } from "../../vite-plus/tasks/deploy/static-config.js";
import { runTitlebarHeight } from "../../vite-plus/tasks/diagnostics/titlebar-height.js";

function withLayouts(prefix: string, run: (dir: string, home: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), `${APP_PREFIX}-${prefix}-`));
  const previousHome = process.env.HOME;
  try {
    const home = join(dir, "home");
    process.env.HOME = home;
    mkdirSync(join(dir, "layouts"));
    mkdirSync(join(home, ".config/herdr-app/layouts"), { recursive: true });
    run(dir, home);
  } finally {
    process.env.HOME = previousHome;
    rmSync(dir, { recursive: true, force: true });
  }
}

it("titlebar check repairs the repo layout and leaves live alone unless asked", () => {
  withLayouts("titlebar", (dir, home) => {
    const source = String(staticConfigFiles().get(`layouts/${APP_PREFIX}.json`));
    const wrapped = JSON.stringify({ id: "wrapper", type: "row", children: [JSON.parse(source)] });
    const repoLayout = join(dir, "layouts", `${APP_PREFIX}.json`);
    const liveLayout = join(home, ".config/herdr-app/layouts", `${APP_PREFIX}.json`);
    writeFileSync(repoLayout, wrapped);
    writeFileSync(liveLayout, wrapped);

    assert.equal(runTitlebarHeight(["--root", dir, "--check"]), 1);
    assert.equal(runTitlebarHeight(["--root", dir]), 0);
    assert.equal(runTitlebarHeight(["--root", dir, "--check"]), 0);

    const fixed = JSON.parse(readFileSync(repoLayout, "utf8")) as {
      titlebar?: string;
      traffic_lights?: number[];
      children?: Array<{ id?: string }>;
    };
    assert.equal(fixed.titlebar, "none");
    assert.deepEqual(fixed.traffic_lights, [12, 8]);
    assert.equal(fixed.children?.[0]?.id, "root");

    assert.equal(readFileSync(liveLayout, "utf8"), wrapped);
    assert.equal(runTitlebarHeight(["--root", dir, "--write-live"]), 0);
    assert.equal(
      (JSON.parse(readFileSync(liveLayout, "utf8")) as { titlebar?: string }).titlebar,
      "none",
    );
  });
});

it("titlebar check fails when the delivered layouts are absent", () => {
  withLayouts("titlebar-missing", (dir) => {
    rmSync(join(dir, "layouts"), { recursive: true, force: true });
    assert.throws(() => runTitlebarHeight(["--root", dir, "--check"]), /missing .*layouts/);
  });
});

it("titlebar check fails unless exactly one layout is delivered", () => {
  withLayouts("titlebar-count", (dir) => {
    writeFileSync(join(dir, "layouts", "a.json"), "{}");
    writeFileSync(join(dir, "layouts", "b.json"), "{}");
    assert.throws(
      () => runTitlebarHeight(["--root", dir, "--check"]),
      /expected exactly one layout in .* found 2/,
    );
  });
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
