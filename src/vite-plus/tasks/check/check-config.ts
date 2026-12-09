import { fileURLToPath } from "node:url";
import { validateConfig } from "@/vite-plus/tasks/check/check-config-core";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
export const result = validateConfig(root);

export function reportResult(
  validation: typeof result,
  { onError = console.error, onSuccess = console.log } = {},
): void {
  if (validation.errors.length) {
    for (const error of validation.errors) onError(error);
  } else {
    onSuccess(
      `Validated ${validation.parsedCount} generated JSON files, ${validation.modCount} mod manifests and ${validation.layoutCount} layouts.`,
    );
  }
}

export function updateExitCode(
  validation: typeof result,
  target: { exitCode?: number | string | null } = process,
): void {
  if (validation.errors.length) target.exitCode = 1;
}

reportResult(result);
updateExitCode(result);
