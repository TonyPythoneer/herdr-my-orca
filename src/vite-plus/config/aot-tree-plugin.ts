export const AOT_TREE_PLACEHOLDER = "__ORCA_AOT_TREE_JSON__";

export type AotTreeData = {
  buildId: string;
  layout: unknown;
  callsites: Record<string, string>;
};

const CALLSITE = /"((?:[^"\\]|\\.)*)", "(src\/[^"\\]+#L\d+:C\d+)"/g;

export function collectAotCallsites(code: string): Record<string, string> {
  const callsites: Record<string, string> = {};
  for (const match of code.matchAll(CALLSITE)) {
    const name = match[1];
    const sourceId = match[2];
    if (name === undefined || sourceId === undefined) continue;
    if (Object.hasOwn(callsites, sourceId)) continue;
    callsites[sourceId] = name;
  }
  return callsites;
}

export function injectAotTree(code: string, tree: AotTreeData): string {
  const placeholder = `"${AOT_TREE_PLACEHOLDER}"`;
  const parts = code.split(placeholder);
  const count = parts.length - 1;
  if (count !== 1) throw new Error(`AOT tree placeholder must appear exactly once, found ${count}`);
  return parts.join(JSON.stringify(JSON.stringify(tree)));
}
