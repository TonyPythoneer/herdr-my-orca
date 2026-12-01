import { NEW_TAB_MENU__MODEL_SPECS } from "./models.js";
import { withHerdrEnvArgv } from "./agent-launch.js";

                                           
function buildLaunchArgv(target, model, herdrEnv) {
	const seed = NEW_TAB_MENU__MODEL_SPECS[target.key ?? ""];
	const argv = seed && model && seed.flag ? [
		...target.run ?? [],
		seed.flag,
		model
	] : target.run;
	return herdrEnv ? withHerdrEnvArgv(argv ?? [], true) : argv;
}

export { buildLaunchArgv };
