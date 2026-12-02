import { expect, it, vi } from "vite-plus/test";
import { APP_NAME, APP_PREFIX } from "../../../config/definitions/app.js";
import * as modIds from "../../../config/definitions/mod-ids.js";
import * as productAssets from "../../../config/definitions/product-assets.js";

it("default static constants keep the shipped Orca identifiers", () => {
  expect(APP_NAME).toBe("Orca");
  expect(APP_PREFIX).toBe("orca");
  expect(modIds.MOD__ORCA_HEADER_ID).toBe("orca-header");
  expect(productAssets.PRODUCT_ASSET__CHECK_SVG).toBe("mods/orca-assets/check.svg");
  expect(productAssets.PRODUCT_ASSET__CHEVRON_LEFT_ORCA_HEADER_SVG).toBe(
    "mods/orca-assets/chevron-left--orca-header.svg",
  );
});

it("an alternate static prefix derives mod and asset identifiers from the same constant", async () => {
  vi.resetModules();
  vi.doMock("../../../config/definitions/app.js", () => ({
    APP_NAME: "Brain",
    APP_PREFIX: "brain",
  }));
  try {
    const brainModIds = await import("../../../config/definitions/mod-ids.js");
    const brainAssets = await import("../../../config/definitions/product-assets.js");
    expect(brainModIds.MOD__ORCA_HEADER_ID).toBe("brain-header");
    expect(brainModIds.MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID).toBe("brain-agent-launch-options");
    expect(brainAssets.PRODUCT_ASSET__CHECK_SVG).toBe("mods/brain-assets/check.svg");
    expect(brainAssets.PRODUCT_ASSET__CHEVRON_LEFT_ORCA_HEADER_SVG).toBe(
      "mods/brain-assets/chevron-left--brain-header.svg",
    );
  } finally {
    vi.doUnmock("../../../config/definitions/app.js");
    vi.resetModules();
  }
});
