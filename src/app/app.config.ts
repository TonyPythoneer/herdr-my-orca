import type { Style } from "@/app/runtime/style-properties";

export type AppConfig = {
  ui: Record<
    string,
    {
      slots?: Record<string, Style>;
      variants?: Record<string, Record<string, Record<string, Style>>>;
      compoundVariants?: unknown[];
      defaultVariants?: Record<string, string>;
    }
  >;
};

export const appConfig: AppConfig = { ui: {} };
