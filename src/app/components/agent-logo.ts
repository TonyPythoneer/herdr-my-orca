import { AGENTS_WITH_ORIGINAL_LOGO_COLORS } from "@/settings/definitions/agent-catalog";

export type AgentLogo = { path: string; tinted: boolean };

export type AgentLogoArgs = {
  app: string | null | undefined;
  programIcon: string | null | undefined;
  programTinted: boolean;
  catalog: Readonly<Partial<Record<string, string>>>;
};

export const resolveAgentLogo = (args: AgentLogoArgs): AgentLogo | null => {
  const app = args.app ?? "";
  const override = Object.hasOwn(args.catalog, app) ? args.catalog[app] : undefined;
  if (override === "mono")
    return args.programIcon ? { path: args.programIcon, tinted: true } : null;
  if (override)
    return {
      path: override,
      tinted: !(AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app) || !override.endsWith(".svg")),
    };
  if (!args.programIcon) return null;
  return { path: args.programIcon, tinted: args.programTinted };
};
