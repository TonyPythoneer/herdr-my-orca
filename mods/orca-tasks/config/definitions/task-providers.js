import { AGENT } from "./agent-catalog.js";

const TASK_PROVIDERS = [AGENT.claude, AGENT.codex];
const TASK_WINDOW_LABELS = {
	h5: "5h",
	wk: "weekly"
};
const TASK_PROVIDER_LABELS = {
	claude: "Claude",
	codex: "Codex"
};

export { TASK_PROVIDERS, TASK_PROVIDER_LABELS, TASK_WINDOW_LABELS };
