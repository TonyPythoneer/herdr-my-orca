import { APP_PREFIX } from "@/settings/definitions/app";
import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { callsOf } from "@/test/stubs/gpui-kit";
import { logoIcon } from "@/app/components/logo-icon";

const theme = { muted: "muted", raised: "raised" } as never;

test("an image logo renders its source at the requested size", () => {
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
  assert.deepEqual(calls.at(-1), ["child", ["C"]]);
});
