import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import { APP_NAME, APP_PREFIX } from "../../../config/definitions/app.js";
import * as modIds from "../../../config/definitions/mod-ids.js";
import * as productAssets from "../../../config/definitions/product-assets.js";

it("the static configuration declares the app name and prefix that the constants export", () => {
  const source = readFileSync(
    new URL("../../../config/definitions/app.ts", import.meta.url),
    "utf8",
  );
  expect(source).toContain(`APP_NAME = "${APP_NAME}"`);
  expect(source).toContain(`APP_PREFIX = "${APP_PREFIX}"`);
});

it("default mod and asset identifiers derive from the static prefix", () => {
  expect(modIds.MOD__HEADER_ID).toBe(`${APP_PREFIX}-header`);
  expect(productAssets.PRODUCT_ASSET__CHECK_SVG).toBe(`mods/${APP_PREFIX}-assets/check.svg`);
  expect(productAssets.PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG).toBe(
    `mods/${APP_PREFIX}-assets/chevron-left--header.svg`,
  );
});
