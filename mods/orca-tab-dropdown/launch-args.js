import { MODELS } from "./models.js";
import { withHerdrEnvArgv } from "./agent-flyout.js";

                                           
function buildLaunchArgv(target, model, herdrEnv) {
	const seed = MODELS[target.key ?? ""];
	const argv = seed && model && seed.flag ? [
		...target.run ?? [],
		seed.flag,
		model
	] : target.run;
	return herdrEnv ? withHerdrEnvArgv(argv ?? [], true) : argv;
}

export { buildLaunchArgv };
