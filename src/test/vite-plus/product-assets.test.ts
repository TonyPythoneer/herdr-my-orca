import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "vite-plus/test";
import * as productAssets from "@/settings/definitions/product-assets";

const VISUAL_ASSET_PATTERN = /\.(?:svg|png|jpe?g|webp|gif|ico|avif)$/i;

test("every canonical visual asset has one complete product path export", () => {
  const exported = Object.entries(productAssets)
    .filter(
      ([name]) =>
        name.startsWith("PRODUCT_ASSET__") && !name.startsWith("PRODUCT_ASSET__BOTTOM_BAR_"),
    )
    .map(([, path]) => path);

  assert.equal(new Set(exported).size, exported.length);
  const sourceAssets = readdirSync("src/app/assets").filter((name) =>
    VISUAL_ASSET_PATTERN.test(name),
  );
  for (const name of sourceAssets) {
    assert.ok(
      exported.includes(`${productAssets.PRODUCT_ASSET_PREFIX__ASSETS}${name}`),
      `${name} has no product path export`,
    );
  }
});
