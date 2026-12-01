import { SPECS } from "./agent-launch-specs.js";

export type NewTabModelRow = { id: string; label: string };
export type NewTabModelSpec = {
  flag?: string;
  check?: "agy" | "omp";
  models?: NewTabModelRow[];
  launchOptions?: boolean;
};

export const NEW_TAB_MENU__MODEL_SPECS: Record<string, NewTabModelSpec> = {
  ...Object.fromEntries(Object.keys(SPECS).map((key) => [key, { launchOptions: true }])),
  gemini: {
    flag: "-m",
    models: [
      { id: "gemini-3-pro-preview", label: "Gemini 3 Pro Preview" },
      { id: "gemini-3-flash-preview", label: "Gemini 3 Flash Preview" },
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
    ],
  },
  grok: {
    flag: "-m",
    models: [
      { id: "grok-4.7", label: "Grok 4.7" },
      { id: "grok-4.6", label: "Grok 4.6" },
      { id: "grok-4.5", label: "Grok 4.5" },
    ],
  },
  antigravity: { flag: "--model", check: "agy" },
  omp: { flag: "--model", check: "omp" },
};
