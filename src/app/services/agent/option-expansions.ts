import { home, readTextFile } from "herdr";

async function codexMcpOff(): Promise<string[]> {
  try {
    const toml = await readTextFile(`${home()}/.codex/config.toml`);
    return [...(toml as string).matchAll(/^\[mcp_servers\.("[^"]+"|[\w-]+)\]\s*$/gm)].flatMap(
      (m) => ["-c", `mcp_servers.${m[1]}.enabled=false`],
    );
  } catch {
    return [];
  }
}

export const EXPANSIONS: Record<string, () => Promise<string[]>> = { codexMcp: codexMcpOff };

type ExpandableOption = { items?: readonly { id: string; expand?: string }[] };

export async function resolveSelectedExpansions(
  options: Record<string, ExpandableOption>,
  values: Record<string, unknown>,
): Promise<Record<string, string[]>> {
  const expansions: Record<string, string[]> = {};
  for (const [id, option] of Object.entries(options)) {
    for (const item of option.items ?? []) {
      if (item.expand && ((values[id] as string[] | undefined) ?? []).includes(item.id))
        expansions[item.expand] = await EXPANSIONS[item.expand]();
    }
  }
  return expansions;
}
