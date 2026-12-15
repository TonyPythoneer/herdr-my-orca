export const HARNESS_KEYS = ["claude", "codex", "opencode", "pi"] as const;

const HARNESS_KEY_SET: ReadonlySet<string> = new Set(HARNESS_KEYS);

export function hasHarnessSpec(key: string): boolean {
  return HARNESS_KEY_SET.has(key);
}
