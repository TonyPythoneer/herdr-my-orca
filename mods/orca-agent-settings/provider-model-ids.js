import { AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX } from "./agent-settings-ids.js";

                                                      
const providerModelItemId = (providerId, modelId) => `${AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX}${encodeURIComponent(JSON.stringify([providerId, modelId]))}`;
const providerModelNames = (models) => [...new Set(models.filter((model) => typeof model === "string"))];

export { providerModelItemId, providerModelNames };
