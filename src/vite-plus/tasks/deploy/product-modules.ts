import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  APP_DEFAULT,
  deriveAppModuleName,
  deriveAppModuleOutput,
  type AppConfig,
} from "../../../config/definitions/app.js";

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
  appConfig,
  modIds,
  productAssets,
}: {
  root: string;
  appConfig: AppConfig;
  modIds: Record<string, string>;
  productAssets: Record<string, string>;
}): ProductModules {
  const directory = resolve(root, ".vite/product");
  const inventoryPath = join(directory, "module-outputs.json");
  const aliases: Alias[] = [];
  const aliasSources = new Map<string, string>();
  if (appConfig.app_prefix === APP_DEFAULT.app_prefix)
    return { aliases, aliasSources, inventoryPath };

  mkdirSync(directory, { recursive: true });
  const modIdsPath = join(directory, "mod-ids.ts");
  const productAssetsPath = join(directory, "product-assets.ts");
  writeFileSync(
    modIdsPath,
    moduleSource(modIds, (value) => deriveAppModuleName(appConfig, value)),
  );
  writeFileSync(
    productAssetsPath,
    moduleSource(productAssets, (value) => deriveAppModuleOutput(appConfig, value)),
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
