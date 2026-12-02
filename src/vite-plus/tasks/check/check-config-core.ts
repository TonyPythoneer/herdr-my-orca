import { modManifestFiles } from "../../config/mod-manifests.js";
import { loadBuildEntries } from "../deploy/build-manifests.js";
import { staticConfigFiles } from "../deploy/static-config.js";

export type ConfigValidation = {
  errors: string[];
  parsedCount: number;
  modCount: number;
  layoutCount: number;
};

export function validateConfig(root?: string): ConfigValidation {
  try {
    loadBuildEntries(root);
    const modules = modManifestFiles();
    const configuration = [...staticConfigFiles().keys()];
    return {
      errors: [],
      parsedCount: modules.size + configuration.filter((path) => path.endsWith(".json")).length,
      modCount: modules.size,
      layoutCount: configuration.filter((path) => /^layouts\/[^/]+\.json$/.test(path)).length,
    };
  } catch (error) {
    return {
      errors: [error instanceof Error ? error.message : String(error)],
      parsedCount: 0,
      modCount: 0,
      layoutCount: 0,
    };
  }
}
