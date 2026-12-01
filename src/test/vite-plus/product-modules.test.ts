import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "vite-plus/test";
import * as modIds from "../../config/definitions/mod-ids.js";
import * as productAssets from "../../config/definitions/product-assets.js";
import { validateProductIdentity } from "../../config/definitions/product.js";
import { prepareProductModules } from "../../vite-plus/tasks/deploy/product-modules.js";

test("alternate product modules are generated as static literals with native aliases", () => {
  const root = mkdtempSync(join(tmpdir(), "product-modules-"));
  try {
    const generated = prepareProductModules({
      root,
      identity: validateProductIdentity({ displayName: "OAuth2 GUI", prefix: "oauth2" }),
      modIds,
      productAssets,
    });
    assert.equal(generated.aliases.length, 2);
    assert.equal(generated.aliasSources.size, 2);
    assert.match(
      readFileSync(join(root, ".vite/product/mod-ids.ts"), "utf8"),
      /MOD__ORCA_FILES_ID = "oauth2-files";/,
    );
    assert.match(
      readFileSync(join(root, ".vite/product/product-assets.ts"), "utf8"),
      /PRODUCT_ASSET__REFRESH_CW_SVG = "mods\/oauth2-assets\/refresh-cw\.svg";/,
    );
    assert.match(
      readFileSync(join(root, ".vite/product/product-assets.ts"), "utf8"),
      /PRODUCT_ASSET_PREFIX__PANE_HEADER = "mods\/oauth2-pane-header\/";/,
    );
    assert.match(
      readFileSync(join(root, ".vite/product/product-assets.ts"), "utf8"),
      /PRODUCT_OUTPUT__PI_PROVIDER_SCRIPT = "mods\/oauth2-agent-launch-options\/pi-provider\.js";/,
    );
    assert.match(
      readFileSync(join(root, ".vite/product/product-assets.ts"), "utf8"),
      /PRODUCT_ASSET_PREFIX__ASSETS = "mods\/oauth2-assets\/";/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
