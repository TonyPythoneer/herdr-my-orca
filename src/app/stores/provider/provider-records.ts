import {
  parseProviderFile,
  serializeProviderFile,
  type ProviderConfigRecord,
} from "@/app/apis/providers/model-provider";
import { md5Hex } from "@/app/services/provider/md5";
import { readProvidersText, writeProvidersText } from "@/app/storage/disk/agent-settings";

export type ProviderRecordMap = Record<string, ProviderConfigRecord>;

type ProviderRecordStore = {
  loaded: boolean;
  hash: string;
  records: ProviderRecordMap;
};

let store: ProviderRecordStore = { loaded: false, hash: "", records: {} };

export function getProviderRecords(): ProviderRecordMap {
  return store.records;
}

export function providerRecordsLoaded(): boolean {
  return store.loaded;
}

export function commitProviderRecords(records: ProviderRecordMap, text: string): void {
  store = { loaded: true, hash: md5Hex(text), records };
}

export async function refreshProviderRecords(): Promise<ProviderRecordMap> {
  const text = await readProvidersText();
  const hash = md5Hex(text ?? "");
  if (store.loaded && hash === store.hash) return store.records;
  const parsed = parseProviderFile(text);
  const records = "error" in parsed ? {} : parsed.providers;
  store = { loaded: true, hash, records };
  return records;
}

export async function rememberProviderSelectedModel(
  providerId: string,
  agentKey: string,
  model: unknown,
): Promise<ProviderRecordMap> {
  const text = await readProvidersText();
  const parsed = parseProviderFile(text);
  if (!("providers" in parsed)) return store.records;
  const record = parsed.providers[providerId];
  if (!record) return store.records;
  const providers: ProviderRecordMap = {
    ...parsed.providers,
    [providerId]: {
      ...record,
      selectedModel: { ...(record.selectedModel ?? {}), [agentKey]: model },
    },
  };
  const nextText = serializeProviderFile(providers);
  try {
    await writeProvidersText(nextText, text);
  } catch {
    return store.records;
  }
  commitProviderRecords(providers, nextText);
  return providers;
}
