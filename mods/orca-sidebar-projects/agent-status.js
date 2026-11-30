const AGENT_STATUS = {
	blocked: "blocked",
	working: "working",
	done: "done",
	idle: "idle"
};
const AGENT_STATUS_ORDER = [
	AGENT_STATUS.blocked,
	AGENT_STATUS.working,
	AGENT_STATUS.done,
	AGENT_STATUS.idle
];
const AGENT_STATUS_RANK = {
	blocked: 4,
	done: 3,
	working: 2,
	idle: 1
};

export { AGENT_STATUS, AGENT_STATUS_ORDER, AGENT_STATUS_RANK };
