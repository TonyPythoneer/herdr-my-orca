import { home, readTextFile } from "herdr";

                                                 
async function codexMcpOff() {
	try {
		return [...(await readTextFile(`${home()}/.codex/config.toml`)).matchAll(/^\[mcp_servers\.("[^"]+"|[\w-]+)\]\s*$/gm)].flatMap((m) => ["-c", `mcp_servers.${m[1]}.enabled=false`]);
	} catch {
		return [];
	}
}
const EXPANSIONS = { codexMcp: codexMcpOff };
async function resolveSelectedExpansions(options, values) {
	const expansions = {};
	for (const [id, option] of Object.entries(options)) for (const item of option.items ?? []) if (item.expand && (values[id] ?? []).includes(item.id)) expansions[item.expand] = await EXPANSIONS[item.expand]();
	return expansions;
}

export { EXPANSIONS, resolveSelectedExpansions };
