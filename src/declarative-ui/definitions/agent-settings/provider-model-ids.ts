import { AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX } from "../../../config/definitions/ui-ids/agent-settings-ids.js";

export const providerModelItemId = (providerId: string, modelId: string): string =>
  `${AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX}${encodeURIComponent(
    JSON.stringify([providerId, modelId]),
  )}`;

export const providerModelNames = (models: unknown[]): string[] => [
  ...new Set(models.filter((model): model is string => typeof model === "string")),
];
