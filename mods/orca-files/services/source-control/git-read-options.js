const GIT_READ_OPTIONS = [
	"--no-optional-locks",
	"-c",
	"core.fsmonitor=false",
	"-c",
	"diff.autoRefreshIndex=false"
];

export { GIT_READ_OPTIONS };
