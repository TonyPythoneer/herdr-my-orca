import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vite-plus/test";
import * as productAssets from "../../config/definitions/product-assets.js";

test("every canonical visual asset has one complete product path export", () => {
  const resources = JSON.parse(readFileSync("src/assets/resources.json", "utf8")) as Record<
    string,
    string[]
  >;
  const exported = Object.entries(productAssets)
    .filter(([name]) => name.startsWith("PRODUCT_ASSET__"))
    .map(([, path]) => path);

  assert.equal(new Set(exported).size, exported.length);
  assert.deepEqual(
    Object.keys(resources).sort(),
    exported
      .filter((path) => path.endsWith(".svg") || /\.(?:png|jpe?g|webp|gif|ico|avif)$/i.test(path))
      .sort(),
  );
});
