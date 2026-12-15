import { appHome } from "herdr";
import { PRODUCT_ASSET__HARD_DRIVE_SVG } from "@/settings/definitions/product-assets";
import { presetFor } from "@/app/apis/providers/model-provider";
import type {
  ProviderCard,
  ProviderHealth,
  ProviderRecord,
} from "@/app/pages/agent-settings/agent-settings-types";

const HARD_DRIVE = PRODUCT_ASSET__HARD_DRIVE_SVG;

export const LINK_HINT =
  "A GitHub link gives the repo name and the owner's avatar; any other https link gives its site name and favicon. The icon is downloaded once.";

const iconSrc = (path: string): string => {
  const home = appHome();
  const p = String(path);
  return p.startsWith(`${home}/`) ? p.slice(home.length + 1) : p;
};

export const providerIcon = (path: string | null | undefined): { icon: string; tint?: boolean } =>
  path ? { icon: iconSrc(path) } : { icon: HARD_DRIVE, tint: true };

export function providerModels(
  health: ProviderHealth,
  record: ProviderRecord | undefined,
): unknown[] {
  return health.models?.length ? health.models : (record?.models ?? []);
}

export function presetOfferFor(card: ProviderCard) {
  const preset = presetFor(card.host?.value() ?? "");
  if (!preset || (card.name?.value().trim() !== "" && card.link?.value().trim() !== "")) {
    return null;
  }
  return preset;
}
