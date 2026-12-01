import {
  APP_DEFAULT,
  assertUniqueAppOutputs,
  type AppConfig,
} from "../../../config/definitions/app.js";
import { modManifestFiles } from "../../config/mod-manifests.js";
import { loadManifests } from "../deploy/build-manifests.js";
import { staticConfigFiles } from "../deploy/static-config.js";

export type ConfigValidation = {
  errors: string[];
  parsedCount: number;
  modCount: number;
  layoutCount: number;
};

type ConfigSource = { root?: string; appConfig?: AppConfig };

export function validateConfig({
  root,
  appConfig = APP_DEFAULT,
}: ConfigSource = {}): ConfigValidation {
  try {
    const manifest = loadManifests({
      ...(root ? { root } : {}),
      appConfig,
      includePackGraph: true,
    });
    const modules = modManifestFiles(appConfig);
    const moduleNames = new Set([...modules.keys()].map((path) => path.split("/")[1]));
    const errors = [...manifest.table.keys()].flatMap((output) => {
      const name = output.split("/")[1];
      return name && moduleNames.has(name) ? [] : [`${output}: missing generated mod manifest`];
    });
    const configuration = staticConfigFiles(appConfig, [
      ...manifest.table.keys(),
      ...modules.keys(),
    ]);
    const paths = [...manifest.table.keys(), ...modules.keys(), ...configuration.files.keys()];
    assertUniqueAppOutputs(paths);
    return {
      errors,
      parsedCount:
        modules.size +
        [...configuration.files.keys()].filter((path) => path.endsWith(".json")).length,
      modCount: modules.size,
      layoutCount: [...configuration.files.keys()].filter((path) =>
        /^layouts\/[^/]+\.json$/.test(path),
      ).length,
    };
  } catch (error) {
    const path =
      error && typeof error === "object" && "path" in error && typeof error.path === "string"
        ? `${error.path}: `
        : "";
    return {
      errors: [`${path}${error instanceof Error ? error.message : String(error)}`],
      parsedCount: 0,
      modCount: 0,
      layoutCount: 0,
    };
  }
}
