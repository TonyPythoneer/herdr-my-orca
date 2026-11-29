import { home, readTextFile } from "herdr";

                                                 
async function codexMcpOff() {
	try {
		return [...(await readTextFile(`${home()}/.codex/config.toml`)).matchAll(/^\[mcp_servers\.("[^"]+"|[\w-]+)\]\s*$/gm)].flatMap((m) => ["-c", `mcp_servers.${m[1]}.enabled=false`]);
	} catch {
		return [];
	}
}
const EXPANSIONS = { codexMcp: codexMcpOff };

export { EXPANSIONS };
