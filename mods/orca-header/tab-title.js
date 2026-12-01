const LEADING_AGENT_TITLE_DECORATION_RE = /^(?:[✳✦⏲◇✋▲⠀-⣿◐-◓]+|[.*]\s)\s*/;
function stripLeadingAgentTitleDecoration(title) {
	const stripped = String(title ?? "").replace(LEADING_AGENT_TITLE_DECORATION_RE, "").trimStart();
	return stripped.length > 0 ? stripped : title;
}

export { stripLeadingAgentTitleDecoration };
