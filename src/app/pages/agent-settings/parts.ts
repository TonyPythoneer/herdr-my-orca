import { settings } from "herdr";

export const monoFont = (): string => String(settings()?.font_family ?? "JetBrains Mono");
