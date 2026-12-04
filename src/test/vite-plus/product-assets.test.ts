import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "vite-plus/test";
import * as productAssets from "../../config/definitions/product-assets.js";

const VISUAL_ASSET_PATTERN = /\.(?:svg|png|jpe?g|webp|gif|ico|avif)$/i;

test("every canonical visual asset has one complete product path export", () => {
  const exported = Object.entries(productAssets)
    .filter(
      ([name]) =>
        name.startsWith("PRODUCT_ASSET__") && !name.startsWith("PRODUCT_ASSET__BOTTOM_BAR_"),
    )
    .map(([, path]) => path);

  assert.equal(new Set(exported).size, exported.length);
  assert.deepEqual(
    readdirSync("src/assets")
      .filter((name) => VISUAL_ASSET_PATTERN.test(name))
      .map((name) => `${productAssets.PRODUCT_ASSET_PREFIX__ASSETS}${name}`)
      .sort(),
    exported.filter((path) => VISUAL_ASSET_PATTERN.test(path)).sort(),
  );
});
