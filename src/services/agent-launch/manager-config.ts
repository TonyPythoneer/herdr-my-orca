export function parseManager(text: string | null | undefined): {
  disabled: Set<string>;
  herdrEnv: boolean;
} {
  try {
    const saved = JSON.parse(text ?? "{}") as { disabled?: unknown; herdrEnv?: unknown };
    return {
      disabled: new Set(
        Array.isArray(saved.disabled)
          ? saved.disabled.filter((key): key is string => typeof key === "string")
          : [],
      ),
      herdrEnv: saved.herdrEnv !== false,
    };
  } catch {
    return { disabled: new Set(), herdrEnv: true };
  }
}
