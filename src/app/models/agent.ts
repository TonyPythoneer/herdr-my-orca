export type DiscoveredAgent = {
  key?: string;
  name?: string;
  installed?: boolean;
  run?: string[];
  tile?: string | null;
  color?: string | null;
  icon?: string | null;
  tint?: boolean;
  shell?: boolean;
  agent?: boolean;
};

export type AgentInventory = {
  at?: number;
  agents?: DiscoveredAgent[];
  [key: string]: unknown;
};
