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
