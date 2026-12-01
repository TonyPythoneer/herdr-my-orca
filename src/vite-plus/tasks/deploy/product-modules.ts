import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  PRODUCT_IDENTITY_DEFAULT,
  deriveProductName,
  deriveProductOutput,
  type ProductIdentity,
} from "../../../config/definitions/product.js";

type Alias = { find: RegExp; replacement: string };
type ProductModules = {
  aliases: Alias[];
  aliasSources: Map<string, string>;
  inventoryPath: string;
};

function moduleSource(values: Record<string, string>, derive: (value: string) => string): string {
  return (
    Object.entries(values)
      .map(([name, value]) => `export const ${name} = ${JSON.stringify(derive(value))};`)
      .join("\n") + "\n"
  );
}

export function prepareProductModules({
  root,
  identity,
  modIds,
  productAssets,
}: {
  root: string;
  identity: ProductIdentity;
  modIds: Record<string, string>;
  productAssets: Record<string, string>;
}): ProductModules {
  const directory = resolve(root, ".vite/product");
  const inventoryPath = join(directory, "module-outputs.json");
  const aliases: Alias[] = [];
  const aliasSources = new Map<string, string>();
  if (identity.prefix === PRODUCT_IDENTITY_DEFAULT.prefix)
    return { aliases, aliasSources, inventoryPath };

  mkdirSync(directory, { recursive: true });
  const modIdsPath = join(directory, "mod-ids.ts");
  const productAssetsPath = join(directory, "product-assets.ts");
  writeFileSync(
    modIdsPath,
    moduleSource(modIds, (value) => deriveProductName(identity, value)),
  );
  writeFileSync(
    productAssetsPath,
    moduleSource(productAssets, (value) => deriveProductOutput(identity, value)),
  );
  aliases.push(
    {
      find: /(^|\/)(?:src\/)?config\/definitions\/mod-ids\.(?:js|ts)$/,
      replacement: modIdsPath,
    },
    {
      find: /(^|\/)(?:src\/)?config\/definitions\/product-assets\.(?:js|ts)$/,
      replacement: productAssetsPath,
    },
  );
  aliasSources.set(modIdsPath, "src/config/definitions/mod-ids.ts");
  aliasSources.set(productAssetsPath, "src/config/definitions/product-assets.ts");
  return { aliases, aliasSources, inventoryPath };
}
