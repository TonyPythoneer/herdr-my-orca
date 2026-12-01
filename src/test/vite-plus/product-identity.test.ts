import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  PRODUCT_IDENTITY_DEFAULT,
  assertUniqueProductOutputs,
  deriveProductOutput,
  deriveProductName,
  productModIds,
  sourceProductOutput,
  validateProductIdentity,
} from "../../config/definitions/product.js";
import { loadManifests } from "../../vite-plus/tasks/deploy/orca-ui-manifests.js";

test("product identity defaults and validates a distinct prefix", () => {
  assert.deepEqual(validateProductIdentity(PRODUCT_IDENTITY_DEFAULT), {
    displayName: "Orca",
    prefix: "orca",
  });
  assert.deepEqual(validateProductIdentity({ displayName: "OAuth2 GUI", prefix: "oauth2" }), {
    displayName: "OAuth2 GUI",
    prefix: "oauth2",
  });
});

test("product identity rejects empty labels, invalid prefixes and reserved names", () => {
  for (const identity of [
    { displayName: " ", prefix: "orca" },
    { displayName: "Demo", prefix: "OAuth2" },
    { displayName: "Demo", prefix: "oauth--gui" },
    { displayName: "Demo", prefix: "herdr" },
  ])
    assert.throws(() => validateProductIdentity(identity), TypeError);
});

test("product outputs reject exact and case-insensitive path collisions", () => {
  assert.doesNotThrow(() => assertUniqueProductOutputs(["mods/orca-files/main.js"]));
  assert.throws(
    () => assertUniqueProductOutputs(["mods/orca-files/main.js", "MODS/ORCA-FILES/MAIN.JS"]),
    /product output collision/,
  );
});

test("product mod identities derive names, paths and static source literals", () => {
  const identity = validateProductIdentity({ displayName: "OAuth2 GUI", prefix: "oauth2" });
  const definitions = { MOD__ORCA_FILES_ID: "orca-files" };
  assert.equal(deriveProductName(PRODUCT_IDENTITY_DEFAULT, "orca-files"), "orca-files");
  assert.equal(deriveProductName(identity, "orca-files"), "oauth2-files");
  assert.equal(
    deriveProductOutput(identity, "mods/orca-files/main.js"),
    "mods/oauth2-files/main.js",
  );
  assert.equal(deriveProductOutput(identity, "mods/orca-files/"), "mods/oauth2-files/");
  assert.equal(
    sourceProductOutput(identity, "mods/oauth2-files/main.js"),
    "mods/orca-files/main.js",
  );
  assert.deepEqual(productModIds(identity, definitions), { MOD__ORCA_FILES_ID: "oauth2-files" });
});

test("manifest delivery rows retain defaults and derive alternate mod paths", () => {
  const identity = validateProductIdentity({ displayName: "OAuth2 GUI", prefix: "oauth2" });
  const defaults = loadManifests({ identity: PRODUCT_IDENTITY_DEFAULT });
  const alternate = loadManifests({ identity });
  assert.ok(defaults.table.has("mods/orca-files/main.js"));
  assert.ok(alternate.table.has("mods/oauth2-files/main.js"));
  assert.ok(alternate.table.has("mods/oauth2-agent-launch-options/pi-provider.js"));
  assert.equal(
    alternate.table.get("mods/oauth2-agent-launch-options/mod-ids.js")?.packId,
    ".vite/product/mod-ids",
  );
  assert.ok(
    alternate.entries.entries.some(
      ({ id, output }) =>
        id === "oauth2-agent-launch-options-pi-provider" &&
        output === "mods/oauth2-agent-launch-options/pi-provider.js",
    ),
  );
});
