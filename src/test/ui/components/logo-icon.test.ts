import { APP_PREFIX } from "../../../config/definitions/app.js";
import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { callsOf } from "../../stubs/gpui-kit.ts";
import { logoIcon } from "../../../ui/components/logo-icon.ts";

const theme = { muted: "muted", raised: "raised" } as never;

test("an image logo is sized and rounded to the shared logo radius", () => {
  const element = logoIcon(
    { icon: `mods/${APP_PREFIX}/assets/codex.png` },
    20,
    theme,
  ) as unknown as {
    name: string;
    args: unknown[];
  };
  assert.equal(element.name, "image");
  assert.deepEqual(element.args, [`mods/${APP_PREFIX}/assets/codex.png`]);
  const calls = callsOf(element as unknown as object);
  assert.deepEqual(
    calls.find(([name]) => name === "w"),
    ["w", [20]],
  );
  assert.deepEqual(
    calls.find(([name]) => name === "rounded"),
    ["rounded", [3]],
  );
});

test("a tinted icon renders as a muted svg", () => {
  const element = logoIcon(
    { icon: `mods/${APP_PREFIX}/assets/hard-drive.svg`, tint: true },
    14,
    theme,
  ) as unknown as {
    name: string;
    args: unknown[];
  };
  assert.equal(element.name, "svg");
  assert.deepEqual(element.args, [`mods/${APP_PREFIX}/assets/hard-drive.svg`]);
});

test("a logo without an icon falls back to the first letter of the name", () => {
  const element = logoIcon({ name: "codex" }, 24, theme) as unknown as { name: string };
  assert.equal(element.name, "div");
  const calls = callsOf(element as unknown as object);
  assert.deepEqual(
    calls.find(([name]) => name === "text_size"),
    ["text_size", [13]],
  );
  assert.deepEqual(calls.at(-1), ["child", ["C"]]);
});
