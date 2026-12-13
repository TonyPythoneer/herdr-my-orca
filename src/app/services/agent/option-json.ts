export const errorMessage = (error: unknown): string =>
  String((error as { message?: unknown } | null)?.message ?? error);

export function formatJson(text: string): string {
  return JSON.stringify(JSON.parse(text), null, 2);
}

export function validateJsonText(text: string): { valid: true } | { valid: false; error: unknown } {
  try {
    JSON.parse(text);
    return { valid: true };
  } catch (error) {
    return { valid: false, error };
  }
}

export function describeJsonError(error: unknown, text: string): { message: string; line: number } {
  const message = errorMessage(error);
  const line = message.match(/\bline (\d+)\b/i);
  let number = line ? Number(line[1]) : 0;
  if (!number) {
    const position = message.match(/\bposition (\d+)\b/i);
    if (position) number = text.slice(0, Number(position[1])).split("\n").length;
  }
  return { message, line: number || 1 };
}

export function normalizeJson(text: string, defaultText: string): string {
  try {
    return formatJson(text);
  } catch {
    return defaultText;
  }
}
