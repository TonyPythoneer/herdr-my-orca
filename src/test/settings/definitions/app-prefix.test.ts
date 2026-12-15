import { expect, it } from "vite-plus/test";
import { APP_NAME, APP_PREFIX } from "@/settings/definitions/app";
import * as modIds from "@/settings/definitions/mod-ids";
import * as productAssets from "@/settings/definitions/product-assets";

it("default mod and asset identifiers derive from the static prefix", () => {
  expect(modIds.MOD__HEADER_ID).toBe(`${APP_PREFIX}-header`);
  expect(productAssets.PRODUCT_ASSET__CHECK_SVG).toBe(`mods/${APP_PREFIX}/assets/check.svg`);
  expect(productAssets.PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG).toBe(
    `mods/${APP_PREFIX}/assets/chevron-left--header.svg`,
  );
});
