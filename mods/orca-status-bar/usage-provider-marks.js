const PROVIDER_MARKS = {
	antigravity: {
		path: "antigravity.png",
		image: true
	},
	commandcode: { path: "command-code.svg" },
	"github-copilot": { path: "copilot.svg" },
	claude: { path: "claude.svg" },
	anthropic: { path: "claude.svg" },
	codex: { path: "codex.svg" },
	openai: { path: "codex.svg" },
	opencode: { path: "opencode.svg" },
	cursor: {
		path: "cursor.png",
		image: true
	},
	omp: {
		path: "omp.svg",
		image: true
	}
};
const PROVIDER_ORDER = [
	"antigravity",
	"claude",
	"anthropic",
	"codex",
	"openai",
	"opencode",
	"commandcode",
	"github-copilot",
	"cursor"
];

export { PROVIDER_MARKS, PROVIDER_ORDER };
